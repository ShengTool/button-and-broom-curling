// input.js — mouse aim, hold-to-charge weight, sweeping, keyboard play.
'use strict';

function bindInput(canvas, state, hooks) {
  const pos = (ev) => {
    const rect = canvas.getBoundingClientRect();
    return { x: (ev.clientX - rect.left) * canvas.width / rect.width,
             y: (ev.clientY - rect.top) * canvas.height / rect.height };
  };
  canvas.addEventListener('mousemove', (ev) => {
    const p = pos(ev);
    state.mouse = p;
    if (state.phase === 'aim' && state.turn === 0) {
      const dx = p.x - SHEET.hackX, dy = SHEET.hackY - p.y;
      if (dy > 30) state.aimAngle = Math.max(-0.32, Math.min(0.32, Math.atan2(dx, dy)));
    }
  });
  const press = () => {
    ensureAudio();
    if (state.phase === 'aim' && state.turn === 0) { state.charging = true; state.chargeDir = 1; }
    else if (state.phase === 'sliding') state.sweepHeld = true;
  };
  const release = () => {
    if (state.charging && state.phase === 'aim' && state.turn === 0) hooks.deliverPlayer();
    state.charging = false; state.sweepHeld = false;
  };
  canvas.addEventListener('mousedown', press);
  window.addEventListener('mouseup', release);
  window.addEventListener('keydown', (ev) => {
    if (ev.code === 'Space') { ev.preventDefault(); if (!ev.repeat) press(); }
    if (ev.code === 'ArrowLeft') state.aimAngle = Math.max(-0.32, state.aimAngle - 0.008);
    if (ev.code === 'ArrowRight') state.aimAngle = Math.min(0.32, state.aimAngle + 0.008);
    if (ev.code === 'KeyT') hooks.toggleSpin();
  });
  window.addEventListener('keyup', (ev) => {
    if (ev.code === 'Space') release();
  });
  canvas.addEventListener('touchstart', (ev) => { ev.preventDefault(); press(); }, { passive: false });
  canvas.addEventListener('touchend', (ev) => { ev.preventDefault(); release(); }, { passive: false });
}
