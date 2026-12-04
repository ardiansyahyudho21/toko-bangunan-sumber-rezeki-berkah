/* TB SRB - swipe-back.js : geser layar ke samping untuk kembali ke halaman awal fitur
   (sama dengan menekan tombol "← Kembali" yang sedang terlihat). */
(function () {
  'use strict';
  const SEL = '#stock-back, .ops-back, .kasir-back:not(.kasir-up), .kasir-up';
  const visible = el => el && el.offsetParent !== null && getComputedStyle(el).display !== 'none';
  const scrollsX = el => { for (let n = el; n && n !== document.body; n = n.parentElement) { if (n.scrollWidth > n.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true; } return false; };
  let x0 = 0, y0 = 0, t0 = 0, ok = false;
  document.addEventListener('touchstart', e => {
    if (e.touches.length !== 1 || document.querySelector('dialog[open], .mobile-menu-overlay:not([hidden])')) { ok = false; return; }
    const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now();
    ok = !e.target.closest('input, textarea, select, [contenteditable]') && !scrollsX(e.target);
  }, { passive: true });
  document.addEventListener('touchend', e => {
    if (!ok) return; ok = false;
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    if (Math.abs(dx) < 90 || Math.abs(dy) > 60 || Date.now() - t0 > 700) return;
    const back = [...document.querySelectorAll(SEL)].find(visible);
    if (back) back.click();
  }, { passive: true });
})();
