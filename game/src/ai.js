// ai.js — the Teal skip. Reads the house each turn and calls one of three
// shots: take out an exposed counting stone, guard its own shot stone, or
// draw to the button (around a guard when the centre is covered).
import { SHEET, clamp, dist, speedForDistance } from './config.js';
import { countingStones } from './physics.js';

function jitter(amount) { return (Math.random() * 2 - 1) * amount; }

// Aim angle that lets curl bring the stone onto (tx, ty): offset the line
// against the turn, more for a slow draw than for a firm take-out.
function aimAt(tx, ty, turn, curlAllowance) {
  const dx = tx - SHEET.hackX;
  const dy = (ty - turn * curlAllowance) - SHEET.centerY;
  return Math.atan2(dy, dx);
}

function guardBlocking(stones, team) {
  return stones.some((st) =>
    st.team !== team &&
    st.x > SHEET.hogFarX && st.x < SHEET.houseX - 90 &&
    Math.abs(st.y - SHEET.centerY) < 58);
}

export function chooseAiShot(state) {
  const stones = state.stones;
  const me = 1;
  const count = countingStones(stones);
  const myThrown = state.thrown[me];
  const lastStone = myThrown === 5;
  const turn = Math.random() < 0.5 ? 1 : -1;

  // Take-out: rival is counting and its shot stone is not buried behind cover.
  if (count.team === 0 && count.stones.length) {
    const target = count.stones[0];
    const cover = stones.some((st) =>
      st.team === 0 && st !== target &&
      st.x < target.x - 26 && Math.abs(st.y - target.y) < 34 && st.x > SHEET.hogFarX);
    if (!cover || lastStone) {
      const d = dist(SHEET.hackX, SHEET.centerY, target.x, target.y);
      return {
        kind: 'TAKE-OUT', turn,
        angle: aimAt(target.x, target.y, turn, 14) + jitter(0.006),
        speed: clamp(speedForDistance(d) + 150 + jitter(16), 430, 565),
      };
    }
  }

  // Guard: we are counting with stones still to come - protect the shot stone.
  if (count.team === me && count.stones.length && !lastStone && Math.random() < 0.72) {
    const shot = count.stones[0];
    const gx = SHEET.houseX - 205;
    const gy = clamp(shot.y, SHEET.centerY - 70, SHEET.centerY + 70);
    const d = dist(SHEET.hackX, SHEET.centerY, gx, gy);
    return {
      kind: 'GUARD', turn,
      angle: aimAt(gx, gy, turn, 42) + jitter(0.008),
      speed: speedForDistance(d) + jitter(9),
    };
  }

  // Draw: to the button, or to a wing of the house when the centre is guarded.
  const wing = guardBlocking(stones, me) ? (Math.random() < 0.5 ? -88 : 88) : jitter(26);
  const tx = SHEET.houseX + jitter(18);
  const ty = SHEET.centerY + wing;
  const d = dist(SHEET.hackX, SHEET.centerY, tx, ty);
  return {
    kind: wing && Math.abs(wing) > 60 ? 'DRAW AROUND' : 'DRAW', turn,
    angle: aimAt(tx, ty, turn, 58) + jitter(0.0075),
    speed: speedForDistance(d) + jitter(10),
  };
}
