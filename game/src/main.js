// main.js — match flow: ends, turns, deliveries, scoring, HUD.
'use strict';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');

const state = {
  stones: [], sweepTrail: [], end: 1, hammer: 0, turn: 0,
  thrown: [0, 0], endScores: [], totals: [0, 0],
  phase: 'aim', aimAngle: 0, weight: weightForSpeed(ICE.drawSpeed),
  spin: 1, charging: false, chargeDir: 1, sweepHeld: false, sweeping: false,
  mouse: { x: SHEET.houseX, y: SHEET.houseY }, night: false,
  message: '', aiTimer: 0, settleTimer: 0, deliveredStone: null, matchOver: false,
};

function setMessage(text) {
  state.message = text;
  document.getElementById('message').textContent = text;
}

function startEnd() {
  state.stones = []; state.sweepTrail = []; state.thrown = [0, 0];
  state.turn = 1 - state.hammer;              // hammer throws last
  state.phase = 'aim'; state.deliveredStone = null;
  state.weight = weightForSpeed(ICE.drawSpeed);
  setMessage(state.turn === 0 ? 'Your stone. Aim, hold to charge, release.'
                               : 'Rival opens the end…');
  if (state.turn === 1) state.aiTimer = 1.1;
  refreshHud();
}

function newMatch() {
  state.end = 1; state.hammer = 0; state.endScores = []; state.totals = [0, 0];
  state.matchOver = false;
  startEnd();
}

function deliver(team, angle, speed, spin) {
  const stone = makeStone(team, SHEET.hackX, SHEET.hackY);
  stone.vx = Math.sin(angle) * speed;
  stone.vy = -Math.cos(angle) * speed;
  stone.spin = spin; stone.moving = true; stone.delivered = true;
  state.stones.push(stone);
  state.thrown[team]++;
  state.deliveredStone = stone;
  state.phase = 'sliding';
  state.sweepTrail.push({ x: stone.x, y: stone.y, gap: true });
  playRelease();
  refreshHud();
}

function deliverPlayer() {
  deliver(0, state.aimAngle, speedForWeight(state.weight), state.spin);
  setMessage('Away it goes — hold to sweep!');
}

function afterStonesStop() {
  const thrown = state.deliveredStone;
  // Hog-line rule: a stone that stops short without touching anything is pulled.
  if (thrown && thrown.live && !thrown.touched && thrown.y - SHEET.stoneR > SHEET.hogY) {
    thrown.live = false;
    setMessage('Short of the hog line — stone pulled.');
  }
  state.sweeping = false;
  const totalThrown = state.thrown[0] + state.thrown[1];
  if (totalThrown >= SHEET.stonesPerEnd * 2) return finishEnd();
  state.turn = 1 - state.turn;
  state.phase = 'aim';
  state.weight = weightForSpeed(ICE.drawSpeed);
  const result = countEnd(state.stones);
  const standing = result.team === -1 ? 'House is empty.'
    : `${TEAMS[result.team].name} sitting ${result.points}.`;
  if (state.turn === 1) { state.aiTimer = 1.0; setMessage(standing + ' Rival to play…'); }
  else setMessage(standing + ' Your stone.');
  refreshHud();
}

function finishEnd() {
  const result = countEnd(state.stones);
  const row = [0, 0];
  if (result.team >= 0) { row[result.team] = result.points; state.totals[result.team] += result.points; }
  state.endScores.push(row);
  state.hammer = nextHammer(state.hammer, result);
  const summary = result.team === -1 ? `End ${state.end} blanked.`
    : `${TEAMS[result.team].name} score ${result.points} in end ${state.end}.`;
  if (state.end >= SHEET.endsInMatch) {
    state.phase = 'over'; state.matchOver = true;
    const winner = matchWinner(state.totals);
    setMessage(summary + (winner === -1 ? ' Match tied — honours even.'
      : ` ${TEAMS[winner].name} take the match ${state.totals[0]}–${state.totals[1]}.`));
  } else {
    state.end++; state.phase = 'between'; state.settleTimer = 2.6;
    setMessage(summary + ` Hammer to ${TEAMS[state.hammer].name}.`);
  }
  refreshHud();
}

function refreshHud() {
  const head = ['<th></th>'];
  for (let e = 1; e <= SHEET.endsInMatch; e++) head.push(`<th>${e}</th>`);
  head.push('<th>Total</th>');
  const rows = TEAMS.map(team => {
    const cells = [`<td class="team"><span class="dot ${team.id ? 'yellow' : 'red'}"></span>${team.name}${state.hammer === team.id ? ' 🔨' : ''}</td>`];
    for (let e = 0; e < SHEET.endsInMatch; e++)
      cells.push(`<td>${state.endScores[e] ? state.endScores[e][team.id] : '·'}</td>`);
    cells.push(`<td><b>${state.totals[team.id]}</b></td>`);
    return `<tr>${cells.join('')}</tr>`;
  });
  document.getElementById('scoreboard').innerHTML =
    `<table><tr>${head.join('')}</tr>${rows.join('')}</table>`;
  document.getElementById('turn-line').textContent = state.matchOver ? 'Match complete'
    : state.phase === 'between' ? `End ${state.end} of ${SHEET.endsInMatch} — next end soon`
    : `End ${state.end} of ${SHEET.endsInMatch} — ${state.turn === 0 ? 'your' : 'rival'} stone`;
  const pips = TEAMS.map(team => {
    const left = SHEET.stonesPerEnd - state.thrown[team.id];
    let html = `${team.name} `;
    for (let i = 0; i < SHEET.stonesPerEnd; i++)
      html += `<span class="pip" style="background:${i < left ? team.color : 'transparent'}"></span>`;
    return html;
  });
  document.getElementById('stones-left').innerHTML = pips.join('&nbsp;&nbsp;');
  document.getElementById('power-mark').style.left =
    weightForSpeed(ICE.drawSpeed) + '%';
}

function update(dt) {
  if (state.charging && state.phase === 'aim') {
    state.weight += state.chargeDir * dt * 85;
    if (state.weight >= 100) { state.weight = 100; state.chargeDir = -1; }
    if (state.weight <= 0) { state.weight = 0; state.chargeDir = 1; }
  }
  document.getElementById('power-fill').style.width = state.weight + '%';
  document.getElementById('power-val').textContent =
    state.phase === 'aim' && state.turn === 0 ? Math.round(state.weight) + '%' : '';

  if (state.phase === 'aim' && state.turn === 1 && !state.matchOver) {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) {
      const shot = planAiShot(state);
      setMessage(shot.call);
      deliver(1, shot.angle, shot.speed, shot.spin);
    }
  }
  if (state.phase === 'sliding') {
    const moving = state.stones.find(s => s.live && s.moving);
    state.sweeping = !!(moving && ((moving.team === 0 && state.sweepHeld) ||
                                   aiWantsSweep(state, moving)));
    const sweepTeam = state.sweeping && moving ? moving.team : -1;
    if (state.sweeping && moving)
      state.sweepTrail.push({ x: moving.x, y: moving.y - 10 });
    stepStones(state.stones, dt, sweepTeam, playStoneClick);
    if (!anyStoneMoving(state.stones)) {
      state.settleTimer += dt;
      if (state.settleTimer > 0.55) { state.settleTimer = 0; afterStonesStop(); }
    } else state.settleTimer = 0;
  }
  if (state.phase === 'between') {
    state.settleTimer -= dt;
    if (state.settleTimer <= 0) startEnd();
  }
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;
  if (!state.frozen) update(dt);
  drawScene(ctx, state);
  requestAnimationFrame(frame);
}

// Staged scenes (?scene=cover|aim|sweep|score) pose real game states for
// screenshots and demos; normal play never touches them.
function stageScene(name) {
  const put = (team, x, y, angle) => {
    const s = makeStone(team, x, y); s.angle = angle || 0; s.delivered = true;
    state.stones.push(s); state.thrown[team]++; return s;
  };
  state.endScores = [[2, 0], [0, 1]]; state.totals = [2, 1]; state.end = 3; state.hammer = 0;
  if (name === 'aim') {
    put(1, 408, 150, 0.6); put(0, 462, 196, -0.4); put(1, 430, 262, 0.2);
    state.turn = 0; state.phase = 'aim'; state.aimAngle = -0.075;
    state.weight = weightForSpeed(ICE.drawSpeed) - 3;
    setMessage('Rival sitting one. Draw around the guard?');
  } else if (name === 'score') {
    put(0, 424, 160, 0.5); put(0, 452, 184, -0.7); put(1, 398, 206, 0.3);
    put(0, 470, 140, 1.1); put(1, 430, 262, 0); put(1, 366, 150, -0.5);
    state.thrown = [6, 6]; state.phase = 'between'; state.settleTimer = 999;
    state.endScores.push([2, 0]); state.totals = [4, 1]; state.hammer = 1;
    state.end = 4; // finishEnd() advances the end before the between pause
    setMessage('You score 2 in end 3. Hammer goes to the rival.');
  } else if (name === 'sweep') { // night ice: rival draw curling in late
    state.night = true;
    document.body.classList.add('night');
    document.getElementById('theme-btn').textContent = 'Day ice';
    state.endScores = [[0, 2]]; state.totals = [0, 2]; state.end = 2; state.hammer = 0;
    put(0, 430, 166, -0.4); put(1, 472, 210, 0.8); put(0, 398, 238, 0.1);
    const sliding = put(1, 462, 330, -0.6);
    sliding.vx = -14; sliding.vy = -88; sliding.spin = -1; sliding.moving = true;
    state.deliveredStone = sliding; state.turn = 1; state.phase = 'sliding';
    for (let i = 0; i < 20; i++)
      state.sweepTrail.push({ x: 486 - i * 0.9, y: 500 - i * 8.2 });
    setMessage('Night ice. The rival draw is curling late — watch the line.');
  } else { // cover: a stone sliding in, brooms working
    put(0, 418, 158, 0.7); put(1, 458, 190, -0.5); put(0, 392, 214, 0.2);
    put(1, 430, 268, 0.9); put(0, 478, 150, -1.0);
    const sliding = put(0, 444, 402, 0.3);
    sliding.vx = -5; sliding.vy = -104; sliding.spin = 1; sliding.moving = true;
    state.deliveredStone = sliding; state.turn = 0; state.phase = 'sliding';
    state.sweepHeld = true;
    for (let i = 0; i < 24; i++)
      state.sweepTrail.push({ x: 450 - i * 0.3, y: 596 - i * 7.8 });
    setMessage('Sweep! Sweep! Bring it home to the button.');
    state.frozen = false;
  }
  refreshHud();
}

bindInput(canvas, state, {
  deliverPlayer,
  toggleSpin() {
    state.spin = -state.spin;
    document.getElementById('spin-btn').textContent =
      state.spin > 0 ? 'Turn: in-turn ↻' : 'Turn: out-turn ↺';
  },
});
document.getElementById('spin-btn').addEventListener('click', () => {
  state.spin = -state.spin;
  document.getElementById('spin-btn').textContent =
    state.spin > 0 ? 'Turn: in-turn ↻' : 'Turn: out-turn ↺';
});
document.getElementById('theme-btn').addEventListener('click', (ev) => {
  state.night = !state.night;
  document.body.classList.toggle('night', state.night);
  ev.target.textContent = state.night ? 'Day ice' : 'Night ice';
});
document.getElementById('new-btn').addEventListener('click', newMatch);

const scene = new URLSearchParams(location.search).get('scene');
if (scene) stageScene(scene); else newMatch();
requestAnimationFrame(frame);
