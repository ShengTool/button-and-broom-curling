// render.js — top-down sheet, house, stones, broom marks and aim guide.
'use strict';

const PALETTES = {
  day: {
    surround: '#d9d5c9', ice: '#eef2f0', iceEdge: '#b9c4c2', pebble: 'rgba(120,140,145,0.16)',
    line: '#7d8b90', ringBlue: '#33566e', ringRed: '#b03a2e', ringWhite: '#f4f6f4',
    text: '#42525b', trail: 'rgba(90,115,125,0.35)', guide: 'rgba(176,58,46,0.75)',
  },
  night: {
    surround: '#20282d', ice: '#2c3a41', iceEdge: '#46565e', pebble: 'rgba(200,215,220,0.10)',
    line: '#8fa3ab', ringBlue: '#5b84a0', ringRed: '#c65a4a', ringWhite: '#d8ded8',
    text: '#c8d2d4', trail: 'rgba(190,210,215,0.4)', guide: 'rgba(220,140,110,0.85)',
  },
};

// Deterministic pebble speckle so the ice texture never flickers.
function pebbleField(ctx, pal) {
  let seed = 1234567;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  ctx.fillStyle = pal.pebble;
  for (let i = 0; i < 900; i++) {
    const x = SHEET.left + rnd() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rnd() * (SHEET.bottom - SHEET.top);
    ctx.fillRect(x, y, 2, 2);
  }
}

function drawSheet(ctx, pal) {
  ctx.fillStyle = pal.surround;
  ctx.fillRect(0, 0, 860, 720);
  // Boards and ice
  ctx.fillStyle = pal.iceEdge;
  ctx.fillRect(SHEET.left - 14, SHEET.top - 14,
    SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28);
  ctx.fillStyle = pal.ice;
  ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  pebbleField(ctx, pal);
  // Centre line
  ctx.strokeStyle = pal.line; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(SHEET.houseX, SHEET.top); ctx.lineTo(SHEET.houseX, SHEET.bottom); ctx.stroke();
  // House rings: 12ft blue, 8ft white, 4ft red, button
  const rings = [[SHEET.houseR, pal.ringBlue], [80, pal.ringWhite], [50, pal.ringRed], [17, pal.ringWhite]];
  for (const [r, color] of rings) {
    ctx.beginPath(); ctx.arc(SHEET.houseX, SHEET.houseY, r, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = pal.line; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(SHEET.houseX, SHEET.houseY, 4, 0, Math.PI * 2);
  ctx.fillStyle = pal.ringRed; ctx.fill();
  // Tee, hog and back lines
  ctx.lineWidth = 3; ctx.strokeStyle = pal.ringRed;
  line(ctx, SHEET.left, SHEET.teeY, SHEET.right, SHEET.teeY);
  ctx.strokeStyle = pal.ringBlue; ctx.lineWidth = 5;
  line(ctx, SHEET.left, SHEET.hogY, SHEET.right, SHEET.hogY);
  ctx.lineWidth = 3; ctx.strokeStyle = pal.line;
  line(ctx, SHEET.left, SHEET.backY, SHEET.right, SHEET.backY);
  // Hack
  ctx.fillStyle = '#3a444a';
  ctx.fillRect(SHEET.hackX - 26, SHEET.hackY + 16, 52, 8);
  ctx.fillRect(SHEET.hackX - 26, SHEET.hackY + 16, 8, 20);
  ctx.fillRect(SHEET.hackX + 18, SHEET.hackY + 16, 8, 20);
  // Labels
  ctx.fillStyle = pal.text; ctx.font = 'italic 15px Georgia, serif';
  ctx.fillText('house', SHEET.right + 22, SHEET.houseY + 5);
  ctx.fillText('hog line', SHEET.right + 22, SHEET.hogY + 5);
  ctx.fillText('hack', SHEET.right + 22, SHEET.hackY + 5);
  ctx.save();
  ctx.translate(SHEET.left - 34, 360); ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center'; ctx.font = '600 17px Georgia, serif';
  ctx.fillText('B U T T O N   &   B R O O M   C U R L I N G   C L U B', 0, 0);
  ctx.restore();
}
function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

// Broom marks left on the ice where sweeping happened.
function drawSweepTrail(ctx, pal, trail) {
  ctx.strokeStyle = pal.trail; ctx.lineWidth = 9; ctx.lineCap = 'round';
  for (let i = 1; i < trail.length; i++) {
    if (trail[i].gap) continue;
    ctx.beginPath(); ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
    ctx.lineTo(trail[i].x, trail[i].y); ctx.stroke();
  }
}

function drawStone(ctx, stone, highlight) {
  const team = TEAMS[stone.team], r = SHEET.stoneR;
  ctx.save(); ctx.translate(stone.x, stone.y);
  ctx.beginPath(); ctx.ellipse(3, 5, r, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(30,40,45,0.28)'; ctx.fill();          // soft shadow
  const grad = ctx.createRadialGradient(-5, -6, 3, 0, 0, r);
  grad.addColorStop(0, '#9aa4a8'); grad.addColorStop(0.65, '#5d686e'); grad.addColorStop(1, '#39434a');
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = grad; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.fillStyle = team.color; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.strokeStyle = team.dark; ctx.lineWidth = 2; ctx.stroke();
  // Handle, rotated by the stone's turn
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.handle;
  ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-3, -r * 0.62, 6, r * 0.62);
  ctx.beginPath(); ctx.arc(0, -r * 0.62, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (highlight) {
    ctx.beginPath(); ctx.arc(stone.x, stone.y, r + 6, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(240,230,200,0.9)'; ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]);
  }
}

function drawBroom(ctx, x, y, pal, sweeping) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(0.5);
  ctx.strokeStyle = '#7a5c38'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  line(ctx, 0, 0, 26, -64);
  ctx.fillStyle = sweeping ? '#c99a2c' : '#a8894f';
  ctx.fillRect(-17, -4, 34, 13);
  ctx.strokeStyle = 'rgba(90,70,40,0.55)'; ctx.lineWidth = 1.5;
  for (let i = -15; i <= 15; i += 5) line(ctx, i, 2, i, 10);
  ctx.restore();
}

function drawAimGuide(ctx, pal, angle, speed, spin) {
  const preview = previewLine(angle, speed, spin);
  ctx.fillStyle = pal.guide;
  for (const p of preview.points) {
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(preview.rest.x, preview.rest.y, SHEET.stoneR, 0, Math.PI * 2);
  ctx.strokeStyle = pal.guide; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.stroke();
  ctx.setLineDash([]);
}

function drawScene(ctx, state) {
  const pal = PALETTES[state.night ? 'night' : 'day'];
  drawSheet(ctx, pal);
  drawSweepTrail(ctx, pal, state.sweepTrail);
  if (state.phase === 'aim' && state.turn === 0)
    drawAimGuide(ctx, pal, state.aimAngle, speedForWeight(state.weight), state.spin);
  const result = countEnd(state.stones);
  for (const s of state.stones)
    if (s.live) drawStone(ctx, s, result.shot === s && state.phase !== 'aim');
  if (state.phase === 'aim') {
    const waiting = makeStone(state.turn, SHEET.hackX, SHEET.hackY);
    waiting.angle = state.spin * 0.4;
    drawStone(ctx, waiting, false);
  }
  const moving = state.stones.find(s => s.live && s.moving);
  if (moving && state.sweeping)
    drawBroom(ctx, moving.x + 30, moving.y + 2, pal, true);
  else if (moving)
    drawBroom(ctx, moving.x + 34, moving.y + 16, pal, false);
}
