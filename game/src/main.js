// main.js — Aurora Sheet match flow: ends, hammer, turn order, delivery,
// sweeping, end scoring and the match winner. Wires physics, AI, input,
// audio and rendering together.
import { SHEET, TEAMS, MATCH, PHYSICS, clamp, weightLabel } from './config.js';
import { makeStone, deliverStone, stepStones, anyMoving, removeOutOfPlay, countingStones } from './physics.js';
import { chooseAiShot } from './ai.js';
import { attachInput } from './input.js';
import { drawScene } from './render.js';
import { applyShotScene, brushTrail } from './shots.js';
import { ensureAudio, setSlideSound, clack, whoosh, chime } from './audio.js';

const canvas = document.getElementById('sheet');
const ctx = canvas.getContext('2d');

const state = {
  phase: 'title', // title | aim | slide | endScore | matchEnd
  stones: [], end: 1, hammer: 0, turn: 0,
  thrown: [0, 0], endScores: [[0, 0, 0, 0], [0, 0, 0, 0]],
  aimAngle: 0, aimTurn: 1, charging: false, chargeSpeed: PHYSICS.minSpeed,
  chargeDir: 1, lastSpeed: 336, activeId: -1, sweeping: false,
  sweepTrail: [], message: '', callout: '', banner: '',
  paused: false, showHelp: false, fastForward: false,
  mouse: { x: 900, y: SHEET.centerY }, wiggleSweepUntil: 0,
  holdSweep: false, aiTimer: 0, settleTimer: 0, shotMode: false,
};

function resetMatch() {
  state.end = 1;
  state.hammer = Math.random() < 0.5 ? 0 : 1;
  state.endScores = [[0, 0, 0, 0], [0, 0, 0, 0]];
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.thrown = [0, 0];
  state.banner = '';
  state.sweepTrail = [];
  // The team without the hammer throws first; hammer throws last.
  state.turn = 1 - state.hammer;
  state.phase = 'aim';
  state.aiTimer = 0.9;
  state.callout = 'END ' + state.end + ' · ' + TEAMS[state.hammer].name + ' HAS THE HAMMER';
  state.message = '';
}

function press() {
  ensureAudio();
  if (state.shotMode || state.paused) return;
  if (state.phase === 'title') { resetMatch(); return; }
  if (state.phase === 'matchEnd') { resetMatch(); return; }
  if (state.phase === 'aim' && state.turn === 0) {
    state.charging = true;
    state.chargeSpeed = PHYSICS.minSpeed;
    state.chargeDir = 1;
  } else if (state.phase === 'slide') {
    state.holdSweep = true;
  }
}

function release() {
  state.holdSweep = false;
  if (state.shotMode || state.paused) return;
  if (state.phase === 'aim' && state.turn === 0 && state.charging) {
    state.charging = false;
    throwStone(0, state.aimAngle, state.chargeSpeed, state.aimTurn, weightLabel(state.chargeSpeed));
  }
}

function throwStone(team, angle, speed, turn, label) {
  const stone = makeStone(team, SHEET.hackX, SHEET.centerY);
  state.stones.push(stone);
  deliverStone(stone, angle, speed, turn);
  state.activeId = stone.id;
  state.thrown[team]++;
  state.lastSpeed = speed;
  state.phase = 'slide';
  state.settleTimer = 0;
  state.message = label;
  state.callout = team === 0
    ? 'SWEEP: hold Space / mouse or wiggle to extend + straighten'
    : 'TEAL PLAYS ' + label;
  whoosh();
}

function finishShot() {
  const removed = removeOutOfPlay(state.stones);
  state.sweeping = false;
  state.sweepTrail = [];
  setSlideSound(0, false);
  if (removed.length) state.callout = 'STONE OUT OF PLAY — REMOVED';
  const totalThrown = state.thrown[0] + state.thrown[1];
  if (totalThrown >= MATCH.stonesPerEnd * 2) { scoreEnd(); return; }
  state.turn = 1 - state.turn;
  state.phase = 'aim';
  state.aiTimer = 0.85;
  const count = countingStones(state.stones);
  state.callout = count.team < 0
    ? 'HOUSE EMPTY — DRAW TO THE BUTTON'
    : TEAMS[count.team].name + ' COUNTING ' + count.count;
}

function scoreEnd() {
  const count = countingStones(state.stones);
  state.phase = 'endScore';
  state.settleTimer = 0;
  if (count.team < 0) {
    state.banner = 'BLANK END';
    state.message = 'END ' + state.end + ' COMPLETE';
    state.callout = TEAMS[state.hammer].name + ' KEEPS THE HAMMER';
    chime(false);
  } else {
    state.endScores[count.team][state.end - 1] = count.count;
    state.banner = TEAMS[count.team].name + ' SCORES ' + count.count;
    state.message = 'END ' + state.end + ' COMPLETE';
    state.hammer = 1 - count.team;
    state.callout = 'HAMMER PASSES TO ' + TEAMS[state.hammer].name;
    chime(count.team === 0);
  }
}

function update(dt, now) {
  if (state.paused || state.shotMode) return;

  if (state.phase === 'aim') {
    if (state.turn === 0 && state.charging) {
      state.chargeSpeed += state.chargeDir * dt * 330;
      if (state.chargeSpeed >= PHYSICS.maxSpeed) { state.chargeSpeed = PHYSICS.maxSpeed; state.chargeDir = -1; }
      if (state.chargeSpeed <= PHYSICS.minSpeed) { state.chargeSpeed = PHYSICS.minSpeed; state.chargeDir = 1; }
    }
    if (state.turn === 1) {
      state.aiTimer -= dt;
      if (state.aiTimer <= 0) {
        const shot = chooseAiShot(state);
        state.aimTurn = shot.turn;
        throwStone(1, shot.angle, shot.speed, shot.turn, shot.kind);
      }
    }
  }

  if (state.phase === 'slide') {
    const active = state.stones.find((s) => s.id === state.activeId);
    const speed = active ? Math.hypot(active.vx, active.vy) : 0;
    const playerStone = active && active.team === 0;
    const aiSweeps = active && active.team === 1 && speed > 90 && speed < 300;
    state.sweeping = speed > 25 && (
      (playerStone && (state.holdSweep || now < state.wiggleSweepUntil)) || aiSweeps);
    const timeScale = state.fastForward || (active && active.team === 1) ? 1.55 : 1;
    const events = stepStones(state.stones, dt * timeScale, state.sweeping, state.activeId);
    for (const ev of events) if (ev.power > 26) clack(ev.power);
    if (state.sweeping && active) {
      state.sweepTrail = brushTrail(active.x, active.y, Math.atan2(active.vy, active.vx));
    } else if (!state.sweeping) {
      state.sweepTrail = [];
    }
    setSlideSound(speed, state.sweeping);
    if (!anyMoving(state.stones)) {
      state.settleTimer += dt;
      if (state.settleTimer > 0.55) finishShot();
    }
  }

  if (state.phase === 'endScore') {
    state.settleTimer += dt;
    if (state.settleTimer > 3.4) {
      if (state.end >= MATCH.ends) {
        state.phase = 'matchEnd';
        state.banner = '';
      } else {
        state.end++;
        startEnd();
      }
    }
  }
}

// Screenshot scenes render one fixed frame; normal play runs the loop.
const shotName = new URLSearchParams(location.search).get('shot');
if (shotName) {
  applyShotScene(state, shotName);
  drawScene(ctx, state, 1200);
} else {
  attachInput(canvas, state, {
    press, release,
    restart() { if (!state.shotMode) resetMatch(); },
  });
  let last = performance.now();
  function frame(now) {
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    update(dt, now);
    drawScene(ctx, state, now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
