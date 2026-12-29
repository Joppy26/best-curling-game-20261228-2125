// physics.js — sliding, curl, sweeping effect, collisions and out-of-play rules.
import { SHEET, PHYSICS, clamp, dist } from './config.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0,
    angle: 0, spin: 0, moving: false, delivered: false, touched: false,
    trail: [],
  };
}

export function deliverStone(stone, angle, speed, turn) {
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = turn;
  stone.moving = true;
  stone.delivered = true;
  stone.touched = false;
  stone.trail = [];
}

// One physics step for every stone. `sweeping` applies to the delivered stone
// of the team currently throwing; returns collision events for sound/particles.
export function stepStones(stones, dt, sweeping, activeId) {
  const events = [];
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const st of stones) {
      if (!st.moving) continue;
      const speed = Math.hypot(st.vx, st.vy);
      if (speed < PHYSICS.stopSpeed) { st.vx = 0; st.vy = 0; st.moving = false; continue; }
      const swept = sweeping && st.id === activeId;
      const drag = PHYSICS.friction * (swept ? PHYSICS.sweepFrictionMul : 1);
      // Curl grows as the stone slows: lateral push across the line of travel.
      const curlShare = clamp(1 - speed / 430, 0, 1);
      const curl = st.spin * PHYSICS.curlAccel * curlShare * (swept ? PHYSICS.sweepCurlMul : 1);
      const px = -st.vy / speed, py = st.vx / speed;
      st.vx += px * curl * h;
      st.vy += py * curl * h;
      const ns = Math.max(0, speed - drag * h);
      const scale = ns / speed;
      st.vx *= scale; st.vy *= scale;
      st.x += st.vx * h;
      st.y += st.vy * h;
      st.angle += st.spin * h * (0.6 + speed / 160);
    }
    for (let i = 0; i < stones.length; i++) {
      for (let j = i + 1; j < stones.length; j++) {
        const a = stones[i], b = stones[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const minD = SHEET.stoneR * 2;
        if (d === 0 || d >= minD) continue;
        const nx = dx / d, ny = dy / d;
        const overlap = (minD - d) / 2;
        a.x -= nx * overlap; a.y -= ny * overlap;
        b.x += nx * overlap; b.y += ny * overlap;
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel <= 0) continue;
        const impulse = rel * PHYSICS.restitution;
        a.vx -= impulse * nx; a.vy -= impulse * ny;
        b.vx += impulse * nx; b.vy += impulse * ny;
        a.moving = Math.hypot(a.vx, a.vy) >= PHYSICS.stopSpeed;
        b.moving = true;
        a.touched = true; b.touched = true;
        events.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: rel });
      }
    }
  }
  return events;
}

export function anyMoving(stones) { return stones.some((s) => s.moving); }

// Simplified house rules, stated in help: a stone fully past the back line or
// off the side is out; a delivered stone that stops short of the far hog line
// without touching another stone is a hogged stone and is removed.
export function removeOutOfPlay(stones) {
  const removed = [];
  for (let i = stones.length - 1; i >= 0; i--) {
    const st = stones[i];
    const pastBack = st.x - SHEET.stoneR > SHEET.backX;
    const offSide = st.y - SHEET.stoneR < SHEET.top || st.y + SHEET.stoneR > SHEET.bottom;
    const hogged = st.delivered && !st.touched && st.x + SHEET.stoneR < SHEET.hogFarX;
    if (pastBack || offSide || hogged) { removed.push(st); stones.splice(i, 1); }
  }
  return removed;
}

// Stones counting right now: sorted by distance to the button, only the
// leading team's stones inside the house and closer than the rival's best.
export function countingStones(stones) {
  const inHouse = stones
    .map((st) => ({ st, d: dist(st.x, st.y, SHEET.houseX, SHEET.houseY) }))
    .filter((e) => e.d <= SHEET.houseR + SHEET.stoneR)
    .sort((a, b) => a.d - b.d);
  if (!inHouse.length) return { team: -1, count: 0, stones: [] };
  const leader = inHouse[0].st.team;
  const rivalBest = inHouse.find((e) => e.st.team !== leader);
  const limit = rivalBest ? rivalBest.d : Infinity;
  const counting = inHouse.filter((e) => e.st.team === leader && e.d < limit);
  return { team: leader, count: counting.length, stones: counting.map((e) => e.st) };
}

// Ghost trajectory for the aim preview: same drag/curl model, no collisions.
export function previewPath(angle, speed, turn) {
  const points = [];
  let x = SHEET.hackX, y = SHEET.centerY;
  let vx = Math.cos(angle) * speed, vy = Math.sin(angle) * speed;
  const h = 1 / 60;
  for (let i = 0; i < 900; i++) {
    const sp = Math.hypot(vx, vy);
    if (sp < PHYSICS.stopSpeed) break;
    const curlShare = clamp(1 - sp / 430, 0, 1);
    const curl = turn * PHYSICS.curlAccel * curlShare;
    vx += (-vy / sp) * curl * h;
    vy += (vx / sp) * curl * h;
    const ns = Math.max(0, sp - PHYSICS.friction * h);
    vx *= ns / sp; vy *= ns / sp;
    x += vx * h; y += vy * h;
    if (i % 7 === 0) points.push({ x, y });
    if (x > SHEET.right + 30) break;
  }
  return { points, stop: { x, y } };
}
