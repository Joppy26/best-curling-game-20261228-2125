// shots.js — deterministic screenshot scenes (?shot=cover|aim|sweep|score).
// Every stone position is fixed by hand: no randomness, so the same query
// always renders the same frame. Each scene is a real mid-match state the
// normal renderer draws, HUD included.
import { SHEET } from './config.js';
import { makeStone } from './physics.js';

function stone(team, x, y, angle) {
  const st = makeStone(team, x, y);
  st.angle = angle || 0;
  st.delivered = true;
  st.touched = true;
  return st;
}

function base(state, end, hammer, score, thrown, turn) {
  state.end = end;
  state.hammer = hammer;
  state.score = score;
  state.endScores = score.map((row) => row.slice());
  state.thrown = thrown;
  state.turn = turn;
  state.message = '';
  state.banner = '';
}

export function applyShotScene(state, name) {
  state.shotMode = true;
  if (name === 'cover') {
    // End 3, hammer with Amber: a crowded house, Amber's last-but-one stone
    // sliding in under the brushes toward shot position.
    base(state, 3, 0, [[2, 0, 0, 0], [0, 1, 0, 0]], [4, 4], 0);
    state.phase = 'slide';
    state.stones = [
      stone(1, SHEET.houseX + 6, SHEET.centerY - 34, 0.7),    // Teal shot stone
      stone(0, SHEET.houseX - 44, SHEET.centerY + 30, 2.1),   // Amber counting second
      stone(1, SHEET.houseX + 74, SHEET.centerY + 52, 1.2),
      stone(0, SHEET.houseX - 96, SHEET.centerY - 66, 0.2),
      stone(1, SHEET.houseX - 168, SHEET.centerY + 8, 2.8),   // Teal guard
      stone(0, SHEET.houseX - 210, SHEET.centerY - 118, 1.6),
      stone(1, SHEET.houseX + 118, SHEET.centerY - 84, 0.4),
    ];
    const sliding = stone(0, 716, SHEET.centerY + 58, 0.9);
    sliding.vx = 238; sliding.vy = -26; sliding.moving = true; sliding.spin = -1;
    state.stones.push(sliding);
    state.activeId = sliding.id;
    state.sweeping = true;
    state.lastSpeed = 326;
    state.sweepTrail = brushTrail(sliding.x, sliding.y, -0.11);
    state.message = 'SWEEP! HARD!';
    state.callout = 'AMBER DRAWING FOR SHOT — END 3, HAMMER IN HAND';
  } else if (name === 'aim') {
    // End 2 aiming: guard up, Amber to play, draw weight on the meter.
    base(state, 2, 1, [[2, 0, 0, 0], [0, 0, 0, 0]], [2, 2], 0);
    state.phase = 'aim';
    state.stones = [
      stone(1, SHEET.houseX - 12, SHEET.centerY + 18, 1.1),
      stone(0, SHEET.houseX + 58, SHEET.centerY - 44, 2.4),
      stone(1, SHEET.houseX - 188, SHEET.centerY - 6, 0.5),
      stone(0, SHEET.houseX - 128, SHEET.centerY + 92, 1.9),
    ];
    state.aimAngle = Math.atan2(-64, 860);
    state.aimTurn = 1;
    state.chargeSpeed = 332;
    state.charging = true;
    state.message = 'DRAW AROUND THE GUARD';
    state.callout = 'AIM WITH MOUSE · Q/E CURL · HOLD SPACE FOR WEIGHT';
  } else if (name === 'sweep') {
    // End 4 take-out on its way, brushes down, Teal counting two.
    base(state, 4, 0, [[2, 0, 1, 0], [0, 2, 0, 0]], [5, 5], 0);
    state.phase = 'slide';
    state.stones = [
      stone(1, SHEET.houseX - 8, SHEET.centerY - 10, 0.3),
      stone(1, SHEET.houseX + 46, SHEET.centerY + 40, 1.8),
      stone(0, SHEET.houseX - 84, SHEET.centerY + 74, 2.9),
      stone(0, SHEET.houseX + 102, SHEET.centerY - 58, 0.9),
    ];
    const sliding = stone(0, 806, SHEET.centerY - 44, 1.4);
    sliding.vx = 392; sliding.vy = 18; sliding.moving = true; sliding.spin = 1;
    state.stones.push(sliding);
    state.activeId = sliding.id;
    state.sweeping = true;
    state.lastSpeed = 512;
    state.sweepTrail = brushTrail(sliding.x, sliding.y, 0.05);
    state.message = 'TAKE-OUT WEIGHT — SWEEP!';
    state.callout = 'LAST STONE OF THE END · HAMMER SHOT';
  } else if (name === 'score') {
    // End 3 just scored: Amber counts two, scoreboard lit, hammer passes.
    base(state, 3, 1, [[2, 0, 2, 0], [0, 1, 0, 0]], [6, 6], 1);
    state.phase = 'endScore';
    state.stones = [
      stone(0, SHEET.houseX - 16, SHEET.centerY - 8, 0.6),
      stone(0, SHEET.houseX + 40, SHEET.centerY + 34, 2.2),
      stone(1, SHEET.houseX + 88, SHEET.centerY - 52, 1.3),
      stone(1, SHEET.houseX - 120, SHEET.centerY + 66, 0.1),
      stone(0, SHEET.houseX - 196, SHEET.centerY - 20, 1.7),
      stone(1, SHEET.houseX + 126, SHEET.centerY + 78, 2.6),
    ];
    state.banner = 'AMBER SCORES 2';
    state.message = 'END 3 COMPLETE';
    state.callout = 'HAMMER PASSES TO TEAL FOR END 4';
  }
  return state;
}

// Fixed brush-stroke marks fanning ahead of a sliding stone.
export function brushTrail(x, y, heading) {
  const marks = [];
  for (let i = 0; i < 30; i++) {
    const back = i * 8;
    const sway = Math.sin(i * 1.35) * 17;
    marks.push({
      x: x + 52 - back * Math.cos(heading) - Math.sin(heading) * sway,
      y: y - back * Math.sin(heading) + Math.cos(heading) * sway,
      a: 0.92 - i * 0.028,
      w: 46 - i * 0.7,
    });
  }
  return marks;
}
