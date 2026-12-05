/* Tombol kembali ditempel di samping judul bagian yang sedang tampil. */
(() => {
  const vis = e => !!(e && (e.offsetWidth || e.offsetHeight));
  const marks = new Map();
  const dock = () => {
    document.querySelectorAll('.btn.back-ic').forEach(b => {
      if (b.id === 'mobile-back' || b.id === 'pay-back' || b.closest('.modal-f')) return;
      let m = marks.get(b);
      if (!m) { m = document.createComment('back'); b.before(m); marks.set(b, m); }
      let n = m.nextSibling, h = null;
      for (; n; n = n.nextSibling) {
        if (n === b || n.nodeType !== 1 || !vis(n)) continue;
        h = [...n.querySelectorAll('.card-h h2, h2, .kasir-q, h3')].find(vis);
        if (h) break;
      }
      if (h) {
        if (b.parentElement !== h.parentElement || b.nextElementSibling !== h) {
          h.parentElement.classList.add('has-back'); h.before(b);
        }
      } else if (b.previousSibling !== m) m.after(b);
    });
  };
  let q = 0;
  const later = () => { if (!q) q = requestAnimationFrame(() => { q = 0; dock(); }); };
  addEventListener('hashchange', later); addEventListener('click', () => setTimeout(later, 30), true);
  addEventListener('DOMContentLoaded', later); addEventListener('load', later);
  new MutationObserver(later).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'data-ops', 'data-mode'], childList: true });
})();
