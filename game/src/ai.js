// ai.js — the rival skip: guards, draws, freezes and takeouts.
'use strict';

// Choose a delivery for the rival. Returns {angle, speed, spin, call}.
// angle is measured from straight up the sheet, positive to the right.
function planAiShot(state) {
  const stones = state.stones;
  const result = countEnd(stones);
  const myStonesLeft = state.thrown[1] < SHEET.stonesPerEnd;
  const lastStone = state.thrown[0] + state.thrown[1] === SHEET.stonesPerEnd * 2 - 1;
  const skill = 0.55 + state.end * 0.09;         // sharpens over the match
  const err = (spread) => (Math.random() * 2 - 1) * spread * (1.25 - skill);

  const aimAt = (tx, ty, speed, call) => {
    const dx = tx - SHEET.hackX, dy = SHEET.hackY - ty;
    const spin = dx >= 0 ? -1 : 1;               // turn into the target
    // Compensate for curl: aim a little wide of the target line.
    const angle = Math.atan2(dx, dy) - spin * 0.028;
    return { angle: angle + err(0.012), speed: speed + err(14), spin, call };
  };

  const shotStone = result.shot;
  const iAmShot = result.team === 1;

  // Takeout: opponent sits shot in the house and we have weight to remove it.
  if (shotStone && !iAmShot && result.points >= 1 &&
      (lastStone || result.points >= 2 || Math.random() < 0.55)) {
    return aimAt(shotStone.x, shotStone.y, 345, 'Takeout called — heavy weight.');
  }
  // Guard: we are shot, protect it with a stone short of the house.
  if (iAmShot && !lastStone && Math.random() < 0.6) {
    const gx = SHEET.houseX + (shotStone.x - SHEET.houseX) * 0.55;
    return aimAt(gx, SHEET.houseY + SHEET.houseR + 58, 196, 'Guard goes up in front.');
  }
  // Freeze or draw to the button, biased to the open side.
  const openSide = stones.filter(s => s.live && s.x < SHEET.houseX).length >
                   stones.filter(s => s.live && s.x >= SHEET.houseX).length ? 1 : -1;
  const tx = SHEET.houseX + openSide * (18 + Math.random() * 34);
  const ty = SHEET.houseY + (Math.random() * 44 - 12);
  const dist = Math.hypot(tx - SHEET.hackX, SHEET.hackY - ty);
  const drawSpeed = Math.sqrt(2 * ICE.friction * dist) * 1.01;
  return aimAt(tx, ty, drawSpeed,
    myStonesLeft && lastStone ? 'Last stone — draw for the point.' : 'Draw to the house.');
}

// The rival sweeps its own stone when it looks light.
function aiWantsSweep(state, stone) {
  if (!stone || stone.team !== 1 || !stone.moving) return false;
  const distLeft = Math.hypot(SHEET.houseX - stone.x, SHEET.houseY - stone.y);
  const reach = stoneSpeed(stone) * stoneSpeed(stone) / (2 * ICE.friction);
  return stone.y > SHEET.houseY && reach < distLeft * 1.05;
}
