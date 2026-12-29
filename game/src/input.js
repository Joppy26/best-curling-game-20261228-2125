// input.js — mouse aim, hold-to-charge weight, curl keys/buttons, sweeping
// (hold or wiggle), pause/help/restart. Talks to the game through callbacks.
import { SHEET, clamp } from './config.js';
import { ensureAudio } from './audio.js';

export function attachInput(canvas, state, actions) {
  let lastMouse = null;
  let wiggle = 0;

  function toGame(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * canvas.width,
      y: ((ev.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('pointermove', (ev) => {
    const p = toGame(ev);
    state.mouse = p;
    if (state.phase === 'aim' && state.turn === 0) {
      const angle = Math.atan2(p.y - SHEET.centerY, Math.max(60, p.x - SHEET.hackX));
      state.aimAngle = clamp(angle, -0.30, 0.30);
    }
    if (lastMouse) {
      wiggle += Math.abs(p.x - lastMouse.x) + Math.abs(p.y - lastMouse.y);
      if (wiggle > 90) { state.wiggleSweepUntil = performance.now() + 420; wiggle = 0; }
    }
    lastMouse = p;
  });

  canvas.addEventListener('pointerdown', (ev) => {
    ensureAudio();
    const p = toGame(ev);
    state.mouse = p;
    // Curl buttons in the bottom bar.
    if (p.y > 630 && p.y < 672 && p.x > 700 && p.x < 1010) {
      state.aimTurn = p.x < 856 ? -1 : 1;
      return;
    }
    actions.press();
  });

  window.addEventListener('pointerup', () => actions.release());

  window.addEventListener('keydown', (ev) => {
    if (ev.repeat) return;
    ensureAudio();
    const key = ev.key.toLowerCase();
    if (key === 'q' || key === 'a') state.aimTurn = -1;
    else if (key === 'e' || key === 'd') state.aimTurn = 1;
    else if (key === ' ') { ev.preventDefault(); actions.press(); }
    else if (key === 'p') state.paused = !state.paused;
    else if (key === 'h') state.showHelp = !state.showHelp;
    else if (key === 'f') state.fastForward = !state.fastForward;
    else if (key === 'r') actions.restart();
    else if (key === 'arrowleft') state.aimAngle = clamp(state.aimAngle - 0.008, -0.30, 0.30);
    else if (key === 'arrowright') state.aimAngle = clamp(state.aimAngle + 0.008, -0.30, 0.30);
  });

  window.addEventListener('keyup', (ev) => {
    if (ev.key === ' ') { ev.preventDefault(); actions.release(); }
  });
}
