// physics.js — sliding, curl, sweeping and stone-on-stone collisions.
// Units are pixels and seconds. Friction is a steady deceleration, so a
// draw to the button needs v = sqrt(2 * a * distance); the weight meter
// is calibrated from the same numbers the ice actually uses.
'use strict';

const ICE = {
  friction: 58,          // px/s^2 deceleration on unswept ice
  sweptFriction: 38,     // while the brooms are working
  curl: 13,              // sideways px/s^2 at low speed, full turn
  restitution: 0.94,     // granite on granite is lively
  stopSpeed: 4,          // below this a stone is at rest
  drawSpeed: 232,        // hack to button, unswept
  minSpeed: 130, maxSpeed: 400,
};

function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, angle: 0, live: true,
           moving: false, touched: false, delivered: false };
}
function stoneSpeed(s) { return Math.hypot(s.vx, s.vy); }

// Advance every live stone by dt. sweepTeam >= 0 means that side is
// sweeping its own moving stone right now.
function stepStones(stones, dt, sweepTeam, onCollide) {
  for (const s of stones) {
    if (!s.live || !s.moving) continue;
    const speed = stoneSpeed(s);
    if (speed <= ICE.stopSpeed) { s.vx = s.vy = 0; s.moving = false; continue; }
    const swept = sweepTeam === s.team;
    const decel = swept ? ICE.sweptFriction : ICE.friction;
    // Curl grows as the stone slows and is calmed by sweeping.
    const curlAmt = s.spin * ICE.curl * Math.max(0, 1 - speed / 300) * (swept ? 0.35 : 1);
    const ux = s.vx / speed, uy = s.vy / speed;
    s.vx += (-ux * decel + -uy * curlAmt) * dt;
    s.vy += (-uy * decel + ux * curlAmt) * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 1.6;
    if (stoneSpeed(s) <= ICE.stopSpeed) { s.vx = s.vy = 0; s.moving = false; }
  }
  collideStones(stones, onCollide);
  for (const s of stones) {
    if (!s.live) continue;
    const outSide = s.x < SHEET.left - 4 || s.x > SHEET.right + 4;
    const outBack = s.y < SHEET.backY - SHEET.stoneR;
    if (outSide || outBack) { s.live = false; s.moving = false; s.vx = s.vy = 0; }
  }
}

// Equal-mass elastic collisions with a touch of energy loss.
function collideStones(stones, onCollide) {
  const r = SHEET.stoneR, minDist = r * 2;
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (!a.live || !b.live) continue;
      let dx = b.x - a.x, dy = b.y - a.y;
      let dist = Math.hypot(dx, dy);
      if (dist === 0) { dx = 0.01; dy = 0; dist = 0.01; }
      if (dist >= minDist) continue;
      const nx = dx / dist, ny = dy / dist, overlap = (minDist - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel > 0) {
        const impulse = rel * (1 + ICE.restitution) / 2;
        a.vx -= impulse * nx; a.vy -= impulse * ny;
        b.vx += impulse * nx; b.vy += impulse * ny;
        a.moving = stoneSpeed(a) > ICE.stopSpeed;
        b.moving = stoneSpeed(b) > ICE.stopSpeed;
        a.touched = b.touched = true;
        if (onCollide) onCollide(Math.min(1, rel / 220));
      }
    }
  }
}

function anyStoneMoving(stones) {
  return stones.some(s => s.live && s.moving);
}

// Simulate a delivery for the aim guide: same friction and curl,
// no collisions, returns dotted-line points.
function previewLine(angle, speed, spin) {
  const ghost = makeStone(0, SHEET.hackX, SHEET.hackY);
  ghost.vx = Math.sin(angle) * speed;
  ghost.vy = -Math.cos(angle) * speed;
  ghost.spin = spin; ghost.moving = true;
  const points = [];
  for (let t = 0; t < 7 && ghost.moving; t += 1 / 30) {
    stepStones([ghost], 1 / 30, -1, null);
    if (Math.round(t * 30) % 4 === 0) points.push({ x: ghost.x, y: ghost.y });
    if (ghost.y < SHEET.backY) break;
  }
  return { points, rest: { x: ghost.x, y: ghost.y } };
}

// Weight meter 0..100 -> delivery speed, draw weight marked on the meter.
function speedForWeight(weight) {
  return ICE.minSpeed + (ICE.maxSpeed - ICE.minSpeed) * (weight / 100);
}
function weightForSpeed(speed) {
  return 100 * (speed - ICE.minSpeed) / (ICE.maxSpeed - ICE.minSpeed);
}
