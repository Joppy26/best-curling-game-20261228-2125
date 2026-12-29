// render.js — draws the whole scene top-down: aurora sky border, ice sheet,
// house rings, stones with handles, brush trail, sweepers, HUD scoreboard,
// weight meter and overlays. Pure canvas, no images.
import { W, H, SHEET, TEAMS, MATCH, PHYSICS, weightLabel, clamp } from './config.js';
import { countingStones, previewPath } from './physics.js';

const FONT = '"Trebuchet MS", "Segoe UI", Arial, sans-serif';

// Deterministic pseudo-random from an integer seed (ice scratches, stars).
function seeded(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function drawScene(ctx, state, now) {
  drawBackdrop(ctx, now);
  drawSheet(ctx);
  drawHouse(ctx);
  if (state.phase === 'aim' && state.turn === 0 && !state.paused) drawAimPreview(ctx, state);
  drawBrushTrail(ctx, state);
  for (const st of state.stones) drawStone(ctx, st, state);
  if (state.sweeping && state.phase === 'slide') drawSweepers(ctx, state, now);
  if (state.phase === 'aim') drawHackStone(ctx, state);
  drawHud(ctx, state);
  drawBottomBar(ctx, state);
  if (state.banner) drawBanner(ctx, state.banner);
  if (state.phase === 'title') drawTitle(ctx);
  if (state.phase === 'matchEnd') drawMatchEnd(ctx, state);
  if (state.showHelp) drawHelp(ctx);
  if (state.paused && state.phase !== 'title') drawPaused(ctx);
}

function drawBackdrop(ctx, now) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#06182b');
  sky.addColorStop(0.55, '#0a2438');
  sky.addColorStop(1, '#07131f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // Aurora ribbons across the top and bottom edges.
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const y = 14 + band * 16 + Math.sin(x / 190 + band * 1.7 + now / 4200) * 12;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = ['rgba(64,255,190,0.34)', 'rgba(80,200,255,0.24)', 'rgba(170,110,255,0.18)'][band];
    ctx.lineWidth = 13 - band * 3;
    ctx.stroke();
  }
  for (let i = 0; i < 90; i++) {
    const x = seeded(i * 3 + 1) * W;
    const y = seeded(i * 3 + 2) * H;
    if (y > SHEET.top - 14 && y < SHEET.bottom + 14 && x > SHEET.left - 14 && x < SHEET.right + 14) continue;
    ctx.fillStyle = 'rgba(255,255,255,' + (0.25 + seeded(i) * 0.6).toFixed(2) + ')';
    ctx.fillRect(x, y, 2, 2);
  }
}

function drawSheet(ctx) {
  const { left, right, top, bottom, centerY } = SHEET;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 8;
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, '#dceef7');
  ice.addColorStop(0.5, '#cfe6f2');
  ice.addColorStop(1, '#e6f3f9');
  ctx.fillStyle = ice;
  roundRect(ctx, left, top, right - left, bottom - top, 18);
  ctx.fill();
  ctx.restore();
  ctx.save();
  roundRect(ctx, left, top, right - left, bottom - top, 18);
  ctx.clip();
  // Pebble speckle and skate scratches, fixed by seed so the ice is stable.
  for (let i = 0; i < 700; i++) {
    const x = left + seeded(i * 5 + 11) * (right - left);
    const y = top + seeded(i * 5 + 12) * (bottom - top);
    ctx.fillStyle = seeded(i) > 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(140,180,205,0.28)';
    ctx.fillRect(x, y, 2.4, 2.4);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 46; i++) {
    const x = left + seeded(i * 7 + 21) * (right - left - 160);
    const y = top + 18 + seeded(i * 7 + 22) * (bottom - top - 36);
    const len = 60 + seeded(i * 7 + 23) * 150;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len / 2, y + (seeded(i) - 0.5) * 26, x + len, y + (seeded(i + 9) - 0.5) * 18);
    ctx.stroke();
  }
  // Lines: centre, hog lines (red), tee and back lines.
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(70,120,160,0.65)';
  line(ctx, left, centerY, right, centerY);
  ctx.strokeStyle = '#d23b3b';
  ctx.lineWidth = 7;
  line(ctx, SHEET.hogNearX, top, SHEET.hogNearX, bottom);
  line(ctx, SHEET.hogFarX, top, SHEET.hogFarX, bottom);
  ctx.strokeStyle = 'rgba(40,90,140,0.8)';
  ctx.lineWidth = 4;
  line(ctx, SHEET.houseX, top, SHEET.houseX, bottom);
  line(ctx, SHEET.backX, top, SHEET.backX, bottom);
  ctx.fillStyle = 'rgba(40,80,120,0.85)';
  ctx.font = 'bold 15px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', SHEET.hogFarX, top + 22);
  ctx.fillText('BACK LINE', SHEET.backX, top + 22);
  ctx.fillText('TEE LINE', SHEET.houseX, bottom - 12);
  // The hack: two footholds the delivery slides from.
  ctx.fillStyle = '#33566e';
  roundRect(ctx, SHEET.hackX - 34, centerY - 30, 16, 24, 5); ctx.fill();
  roundRect(ctx, SHEET.hackX - 34, centerY + 6, 16, 24, 5); ctx.fill();
  ctx.fillStyle = 'rgba(40,80,120,0.85)';
  ctx.fillText('HACK', SHEET.hackX - 26, centerY + 62);
  ctx.restore();
  ctx.strokeStyle = 'rgba(120,190,225,0.9)';
  ctx.lineWidth = 3;
  roundRect(ctx, left, top, right - left, bottom - top, 18);
  ctx.stroke();
}

function drawHouse(ctx) {
  const { houseX: x, houseY: y } = SHEET;
  const rings = [
    [SHEET.ringR[0], '#2b6cb8'],
    [SHEET.ringR[1], '#f4f9fc'],
    [SHEET.ringR[2], '#d23b3b'],
    [SHEET.buttonR, '#f4f9fc'],
  ];
  for (const [r, color] of rings) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,80,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#123a5c';
  ctx.fill();
}

export function drawStone(ctx, st, state) {
  const team = TEAMS[st.team];
  const r = SHEET.stoneR;
  const counting = state && countingStones(state.stones).stones.includes(st);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(st.x + 4, st.y + 6, r, r * 0.86, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(30,60,90,0.32)';
  ctx.fill();
  if (counting) {
    ctx.beginPath();
    ctx.arc(st.x, st.y, r + 6, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffe14d';
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const body = ctx.createRadialGradient(st.x - 6, st.y - 7, 3, st.x, st.y, r);
  body.addColorStop(0, '#9fb4c2');
  body.addColorStop(0.55, '#64798a');
  body.addColorStop(1, '#3c4f5f');
  ctx.beginPath();
  ctx.arc(st.x, st.y, r, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(15,35,55,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Coloured handle, rotating with the stone's spin.
  ctx.translate(st.x, st.y);
  ctx.rotate(st.angle);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
  ctx.fillStyle = team.stone;
  ctx.fill();
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = team.dark;
  roundRect(ctx, -r * 0.55, -4.5, r * 1.1, 9, 4.5);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = team.light;
  ctx.fill();
  ctx.restore();
}

function drawHackStone(ctx, state) {
  const st = { team: state.turn, x: SHEET.hackX, y: SHEET.centerY, angle: state.aimTurn * 0.5 };
  drawStone(ctx, st, null);
}

function drawAimPreview(ctx, state) {
  const speed = state.charging ? state.chargeSpeed : 336;
  const { points, stop } = previewPath(state.aimAngle, speed, state.aimTurn);
  ctx.save();
  points.forEach((p, i) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5.4, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? '#ffe14d' : '#14507e';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  });
  // Predicted stopping ring: where this weight comes to rest untouched.
  ctx.beginPath();
  ctx.arc(stop.x, stop.y, SHEET.stoneR, 0, Math.PI * 2);
  ctx.strokeStyle = TEAMS[0].stone;
  ctx.lineWidth = 4;
  ctx.setLineDash([7, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#123a5c';
  ctx.font = 'bold 16px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('STOPS HERE', stop.x, stop.y + SHEET.stoneR + 24);
  ctx.restore();
}

function drawBrushTrail(ctx, state) {
  if (!state.sweepTrail || !state.sweepTrail.length) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (const mark of state.sweepTrail) {
    // Polished-ice streak: bright core with a blue edge, wide enough to
    // read as a swept path even at thumbnail size.
    ctx.beginPath();
    ctx.moveTo(mark.x - mark.w / 2, mark.y);
    ctx.lineTo(mark.x + mark.w / 2, mark.y);
    ctx.strokeStyle = 'rgba(70,150,205,' + clamp(mark.a, 0, 0.95).toFixed(2) + ')';
    ctx.lineWidth = 13;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mark.x - mark.w / 2, mark.y);
    ctx.lineTo(mark.x + mark.w / 2, mark.y);
    ctx.strokeStyle = 'rgba(255,255,255,' + clamp(mark.a, 0, 0.95).toFixed(2) + ')';
    ctx.lineWidth = 7;
    ctx.stroke();
  }
  ctx.restore();
}

function drawSweepers(ctx, state, now) {
  const st = state.stones.find((s) => s.id === state.activeId);
  if (!st) return;
  const team = TEAMS[st.team];
  for (const side of [-1, 1]) {
    const sway = Math.sin(now / 55 + side * 2.2) * 16;
    // Broom head scrubbing the ice directly ahead of the stone.
    const bx = st.x + 46;
    const by = st.y + sway * 0.55 + side * 7;
    // Sweeper skating alongside, ahead of the stone, leaning on the broom.
    const fx = st.x + 78, fy = st.y + side * 58;
    ctx.strokeStyle = '#5a4632';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fx - 12, fy - side * 12);
    ctx.lineTo(bx + 6, by);
    ctx.stroke();
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.sin(now / 55 + side * 2.2) * 0.3);
    ctx.fillStyle = team.stone;
    roundRect(ctx, -30, -8, 60, 16, 7);
    ctx.fill();
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let b = -24; b <= 24; b += 8) ctx.fillRect(b, 6, 4, 7);
    ctx.restore();
    // Body: team jacket ring, head, trailing skate leg.
    ctx.strokeStyle = '#22384c';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(fx + 4, fy + side * 6);
    ctx.lineTo(fx - 30, fy + side * 26);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(fx, fy, 19, 0, Math.PI * 2);
    ctx.fillStyle = team.stone;
    ctx.fill();
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(fx, fy, 10.5, 0, Math.PI * 2);
    ctx.fillStyle = '#f2c79b';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(fx - 2, fy - 3, 10.5, Math.PI * 0.9, Math.PI * 1.9);
    ctx.fillStyle = team.dark;
    ctx.fill();
  }
  ctx.fillStyle = '#ffe14d';
  ctx.font = '900 30px ' + FONT;
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(10,30,50,0.85)';
  ctx.lineWidth = 6;
  const label = 'SWEEP!';
  ctx.strokeText(label, st.x + 40, st.y - 72);
  ctx.fillText(label, st.x + 40, st.y - 72);
}

function drawHud(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,22,38,0.92)';
  roundRect(ctx, 18, 12, W - 36, 78, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(110,220,200,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textBaseline = 'middle';

  ctx.textAlign = 'left';
  ctx.fillStyle = '#eaf7ff';
  ctx.font = '900 30px ' + FONT;
  ctx.fillText('AURORA SHEET', 36, 38);
  ctx.font = 'bold 16px ' + FONT;
  ctx.fillStyle = '#9fd8e8';
  ctx.fillText('NIGHT CURLING', 37, 66);

  // End + hammer, centre-left, big enough to read at thumbnail size.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe14d';
  ctx.font = '900 34px ' + FONT;
  ctx.fillText('END ' + state.end + '/' + MATCH.ends, 430, 38);
  const hammerTeam = TEAMS[state.hammer];
  ctx.font = '900 19px ' + FONT;
  ctx.fillStyle = hammerTeam.stone;
  ctx.fillText('🔨 HAMMER: ' + hammerTeam.name, 430, 68);

  drawScoreboard(ctx, state);
  drawStonePips(ctx, state);
  ctx.restore();
}

function drawScoreboard(ctx, state) {
  const x0 = 538, y0 = 20;
  const colW = 44, rowH = 27, colX = x0 + 122;
  ctx.font = 'bold 15px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fd8e8';
  for (let e = 0; e < MATCH.ends; e++) ctx.fillText(String(e + 1), colX + e * colW, y0 + 8);
  ctx.fillText('TOTAL', colX + MATCH.ends * colW + 22, y0 + 8);
  TEAMS.forEach((team, t) => {
    const y = y0 + 30 + t * rowH;
    ctx.beginPath();
    ctx.arc(x0 + 14, y, 10, 0, Math.PI * 2);
    ctx.fillStyle = team.stone;
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.font = '900 19px ' + FONT;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(team.name, x0 + 30, y);
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px ' + FONT;
    for (let e = 0; e < MATCH.ends; e++) {
      const v = state.endScores[t][e];
      const played = e < state.end - 1 ||
        (e === state.end - 1 && (state.phase === 'endScore' || state.phase === 'matchEnd')) ||
        state.phase === 'matchEnd';
      ctx.fillStyle = e === state.end - 1 ? '#ffe14d' : '#eaf7ff';
      ctx.fillText(played ? String(v) : '·', colX + e * colW, y);
    }
    const total = state.endScores[t].reduce((a, b) => a + b, 0);
    ctx.fillStyle = team.stone;
    ctx.font = '900 27px ' + FONT;
    ctx.fillText(String(total), colX + MATCH.ends * colW + 22, y);
  });
}

function drawStonePips(ctx, state) {
  const x0 = 1032;
  ctx.textAlign = 'left';
  ctx.font = 'bold 14px ' + FONT;
  ctx.fillStyle = '#9fd8e8';
  ctx.fillText('STONES LEFT', x0, 26);
  TEAMS.forEach((team, t) => {
    const left = MATCH.stonesPerEnd - state.thrown[t];
    for (let i = 0; i < MATCH.stonesPerEnd; i++) {
      ctx.beginPath();
      ctx.arc(x0 + 14 + i * 30, 52 + t * 30, 11, 0, Math.PI * 2);
      if (i < left) {
        ctx.fillStyle = team.stone;
        ctx.fill();
        ctx.strokeStyle = team.dark;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(180,215,235,0.4)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  });
  // Turn indicator arrow beside the pips.
  const ty = 52 + state.turn * 30;
  ctx.fillStyle = '#ffe14d';
  ctx.beginPath();
  ctx.moveTo(x0 + 196, ty - 9);
  ctx.lineTo(x0 + 212, ty);
  ctx.lineTo(x0 + 196, ty + 9);
  ctx.closePath();
  ctx.fill();
}

function drawBottomBar(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,22,38,0.92)';
  roundRect(ctx, 18, 620, W - 36, 86, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(110,220,200,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textBaseline = 'middle';

  const turnTeam = TEAMS[state.turn];
  ctx.textAlign = 'left';
  ctx.font = '900 24px ' + FONT;
  ctx.fillStyle = turnTeam.stone;
  const who = state.phase === 'aim'
    ? (state.turn === 0 ? 'YOUR SHOT — AMBER' : 'TEAL TO PLAY')
    : state.phase === 'slide' ? turnTeam.name + ' STONE SLIDING' : state.message || '';
  ctx.fillText(who, 36, 646);
  ctx.font = 'bold 17px ' + FONT;
  ctx.fillStyle = '#cfeaf5';
  ctx.fillText(state.callout || 'Mouse aim · Q/E curl · hold Space weight · sweep while it slides', 36, 680);

  drawCurlButtons(ctx, state);
  drawWeightMeter(ctx, state);
  ctx.restore();
}

function drawCurlButtons(ctx, state) {
  const labels = [['◀ IN-TURN (Q)', -1], ['OUT-TURN (E) ▶', 1]];
  labels.forEach(([label, turn], i) => {
    const x = 700 + i * 158, y = 634, w = 148, h = 34;
    const active = state.aimTurn === turn;
    ctx.fillStyle = active ? '#ffe14d' : 'rgba(30,70,100,0.9)';
    roundRect(ctx, x, y, w, h, 9);
    ctx.fill();
    ctx.fillStyle = active ? '#123a5c' : '#cfeaf5';
    ctx.font = '900 16px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  });
  ctx.font = 'bold 14px ' + FONT;
  ctx.fillStyle = '#9fd8e8';
  ctx.fillText('curl ' + (state.aimTurn < 0 ? '◀ bends left' : 'bends right ▶'), 858, 688);
}

function drawWeightMeter(ctx, state) {
  const x = 1032, y = 648, w = 208, h = 22;
  const speed = state.charging ? state.chargeSpeed : state.lastSpeed || 336;
  const share = clamp((speed - PHYSICS.minSpeed) / (PHYSICS.maxSpeed - PHYSICS.minSpeed), 0, 1);
  ctx.fillStyle = 'rgba(20,50,75,0.95)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#35c48d');
  grad.addColorStop(0.55, '#ffe14d');
  grad.addColorStop(1, '#e2483d');
  ctx.fillStyle = grad;
  if (share > 0.01) { roundRect(ctx, x + 2, y + 2, (w - 4) * share, h - 4, 6); ctx.fill(); }
  // Band ticks: guard | draw | hit | take-out.
  ctx.strokeStyle = 'rgba(6,22,38,0.8)';
  ctx.lineWidth = 2;
  for (const edge of [262, 356, 448]) {
    const tx = x + ((edge - PHYSICS.minSpeed) / (PHYSICS.maxSpeed - PHYSICS.minSpeed)) * w;
    line(ctx, tx, y + 2, tx, y + h - 2);
  }
  ctx.textAlign = 'center';
  ctx.font = '900 17px ' + FONT;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(weightLabel(speed), x + w / 2, y + h + 20);
  ctx.font = 'bold 13px ' + FONT;
  ctx.fillStyle = '#9fd8e8';
  ctx.fillText('WEIGHT', x + w / 2, y - 13);
}

function drawBanner(ctx, text) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,22,38,0.88)';
  roundRect(ctx, 250, 150, 560, 96, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffe14d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffe14d';
  ctx.font = '900 52px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 530, 200);
  ctx.restore();
}

function drawTitle(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,16,28,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eaf7ff';
  ctx.font = '900 84px ' + FONT;
  ctx.fillText('AURORA SHEET', W / 2, 238);
  ctx.font = '900 34px ' + FONT;
  ctx.fillStyle = '#7fe8dc';
  ctx.fillText('NIGHT CURLING — AMBER vs TEAL', W / 2, 296);
  ctx.font = 'bold 24px ' + FONT;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('4 ends · 6 stones each · hammer to the team that did not score', W / 2, 356);
  ctx.fillText('Mouse aim · Q/E curl · hold + release Space for weight', W / 2, 398);
  ctx.fillText('Sweep with Space or mouse while your stone slides', W / 2, 438);
  ctx.font = '900 30px ' + FONT;
  ctx.fillStyle = '#ffe14d';
  ctx.fillText('CLICK OR PRESS SPACE TO PLAY', W / 2, 522);
  ctx.restore();
}

function drawMatchEnd(ctx, state) {
  const totals = state.endScores.map((row) => row.reduce((a, b) => a + b, 0));
  const winner = totals[0] === totals[1] ? -1 : totals[0] > totals[1] ? 0 : 1;
  ctx.save();
  ctx.fillStyle = 'rgba(4,16,28,0.78)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = '900 72px ' + FONT;
  ctx.fillStyle = winner < 0 ? '#ffffff' : TEAMS[winner].stone;
  ctx.fillText(winner < 0 ? 'MATCH DRAWN' : TEAMS[winner].name + ' WINS!', W / 2, 268);
  ctx.font = '900 44px ' + FONT;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('AMBER ' + totals[0] + ' — ' + totals[1] + ' TEAL', W / 2, 342);
  ctx.font = 'bold 24px ' + FONT;
  ctx.fillStyle = '#cfeaf5';
  ctx.fillText('Press R or click to play another match', W / 2, 424);
  ctx.restore();
}

function drawHelp(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,16,28,0.88)';
  roundRect(ctx, 300, 128, 680, 440, 18);
  ctx.fill();
  ctx.strokeStyle = '#7fe8dc';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffe14d';
  ctx.font = '900 32px ' + FONT;
  ctx.fillText('HOW TO PLAY', 340, 178);
  const rows = [
    'Aim: mouse. The dotted line bends with your curl;',
    'the dashed ring is where that weight stops.',
    'Curl: Q / A in-turn, E / D out-turn (or buttons).',
    'Weight: hold Space or mouse, release to deliver.',
    'Sweep: hold Space / mouse or wiggle the mouse',
    'while the stone slides - it runs farther, straighter.',
    'Scoring: only one team scores each end; every stone',
    'closer than the rival best counts. Hammer (last',
    'stone) passes to the team that did not score; a',
    'blank end keeps the hammer.',
    'Out of play: past the back line, off the side, or',
    'stopping short of the far hog line untouched.',
    'F fast-forward · P pause · R restart · H close help',
  ];
  ctx.font = 'bold 21px ' + FONT;
  ctx.fillStyle = '#eaf7ff';
  rows.forEach((row, i) => ctx.fillText(row, 340, 222 + i * 27));
  ctx.restore();
}

function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,16,28,0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 56px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED — P TO RESUME', W / 2, H / 2);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}
