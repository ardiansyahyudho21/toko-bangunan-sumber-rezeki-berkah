/* Web motion inspired by Apple HIG: immediate feedback, brief transitions, interruptible. */
(function (w, d) {
  'use strict';
  const S = w.SRB, media = w.matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Set(), byElement = new WeakMap();
  const easing = 'cubic-bezier(.22,1,.36,1)';
  function animate(el, frames, duration) {
    if (!el || typeof el.animate !== 'function' || media.matches) return;
    const previous = byElement.get(el);
    if (previous) { previous.cancel(); active.delete(previous); }
    const motion = el.animate(frames, { duration, easing, fill: 'none' });
    byElement.set(el, motion); active.add(motion);
    const clean = () => { active.delete(motion); if (byElement.get(el) === motion) byElement.delete(el); };
    motion.onfinish = clean; motion.oncancel = clean;
  }
  S.motionStage = (from, to) => {
    if (from === to || !w.matchMedia('(max-width:1100px)').matches) return;
    const steps = ['barang', 'keranjang', 'bayar'];
    if (!steps.includes(from) || !steps.includes(to)) return;
    const forward = steps.indexOf(to) > steps.indexOf(from), x = forward ? 22 : -18;
    const panel = to === 'barang' ? d.getElementById('catalog-panel') : d.querySelector('.cart');
    animate(panel, [{ opacity: .45, transform: 'translateX(' + x + 'px) scale(.995)' }, { opacity: 1, transform: 'translateX(0) scale(1)' }], forward ? 320 : 270);
  };
  let pressed = null, start = null;
  function release() { if (pressed) pressed.removeAttribute('data-motion-pressed'); pressed = null; start = null; }
  d.addEventListener('pointerdown', e => {
    release(); if (media.matches || e.button > 0) return;
    const el = e.target.closest && e.target.closest('button,.btn,.chip,summary');
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    pressed = el; start = { x: e.clientX, y: e.clientY }; el.setAttribute('data-motion-pressed', '');
  }, { passive: true });
  d.addEventListener('pointermove', e => { if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) release(); }, { passive: true });
  ['pointerup', 'pointercancel', 'dragstart'].forEach(name => d.addEventListener(name, release, { passive: true }));
  d.addEventListener('keydown', e => {
    if (media.matches || ![' ', 'Enter'].includes(e.key) || e.repeat) return;
    const el = e.target.closest && e.target.closest('button');
    if (el && !el.disabled) { release(); pressed = el; el.setAttribute('data-motion-pressed', ''); }
  });
  d.addEventListener('keyup', release); w.addEventListener('blur', release);
  d.addEventListener('visibilitychange', () => { if (d.hidden) release(); });
  d.addEventListener('toggle', e => {
    if (e.target.tagName !== 'DETAILS' || !e.target.open) return;
    const body = e.target.querySelector('.more-b,#customer-section');
    animate(body, [{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'translateY(0)' }], 200);
  }, true);
  const preferenceChanged = () => { if (!media.matches) return; release(); for (const motion of [...active]) motion.cancel(); active.clear(); };
  if (media.addEventListener) media.addEventListener('change', preferenceChanged);
  else if (media.addListener) media.addListener(preferenceChanged);
})(window, document);
