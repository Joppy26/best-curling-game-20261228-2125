// config.js — sheet geometry, teams, weights and match constants for Aurora Sheet.
export const W = 1280;
export const H = 720;

export const SHEET = {
  left: 46, right: 1234, top: 104, bottom: 606,
  centerY: 355,
  hackX: 138,
  hogNearX: 330,
  hogFarX: 752,
  backX: 1172,
  houseX: 1006,
  houseY: 355,
  houseR: 152,
  ringR: [152, 102, 52],
  buttonR: 17,
  stoneR: 18,
};

export const TEAMS = [
  { id: 0, name: 'AMBER', short: 'YOU', stone: '#f5a623', dark: '#9a5b00', light: '#ffd27a', glow: 'rgba(245,166,35,0.55)' },
  { id: 1, name: 'TEAL', short: 'AI', stone: '#12b5a5', dark: '#04655c', light: '#7fe8dc', glow: 'rgba(18,181,165,0.55)' },
];

export const MATCH = { ends: 4, stonesPerEnd: 6 };

export const PHYSICS = {
  friction: 58,          // px/s^2 of ice drag on a sliding stone
  sweepFrictionMul: 0.62, // sweeping cuts drag, so the stone runs farther
  sweepCurlMul: 0.35,     // sweeping also straightens the curl
  curlAccel: 16,          // peak lateral curl acceleration at low speed
  stopSpeed: 7,
  restitution: 0.94,
  minSpeed: 175,
  maxSpeed: 575,
};

// Weight bands shown on the meter: the shot a given delivery speed plays.
export const WEIGHTS = [
  { upTo: 262, label: 'GUARD WEIGHT' },
  { upTo: 356, label: 'DRAW WEIGHT' },
  { upTo: 448, label: 'HIT + ROLL' },
  { upTo: 9999, label: 'TAKE-OUT WEIGHT' },
];

export function weightLabel(speed) {
  for (const band of WEIGHTS) if (speed <= band.upTo) return band.label;
  return 'TAKE-OUT WEIGHT';
}

export function speedForDistance(distance) {
  return Math.sqrt(2 * PHYSICS.friction * Math.max(0, distance));
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
