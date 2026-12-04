/* TB SRB - save-feedback.js : saat menyimpan / mengisi data, tampilkan putaran loading di tengah layar,
   lalu ikon centang "Tersimpan". Penyimpanan ke server berjalan sinkron (layar membeku), jadi aksinya
   ditunda dua frame supaya putaran sempat tergambar dulu. */
(function (S) {
  'use strict';
  if (!S) return;
  const SAVE = /simpan|approve|konfirmasi|ya, uangnya|retur ke|catat retur|terima pembayaran|bayar|lunas|tutup kasir|buka kasir|batalkan|hapus|tambah barang|tambah akun|kirim/i;
  const SKIP = '[data-no-save-fx], .kasir-card, .choice-chip, .tabs button, [data-x]';
  let ov = null, timer = 0;
  const box = () => {
    if (ov) return ov;
    ov = document.createElement('div'); ov.className = 'save-fx'; ov.hidden = true; ov.setAttribute('role', 'status'); ov.setAttribute('aria-live', 'polite');
    ov.innerHTML = '<div class="save-fx-card"><span class="save-fx-spin" aria-hidden="true"></span><span class="save-fx-ok" aria-hidden="true"><svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><b class="save-fx-t">Menyimpan…</b></div>';
    document.body.appendChild(ov); return ov;
  };
  const show = () => { const o = box(); clearTimeout(timer); o.dataset.st = 'load'; o.querySelector('.save-fx-t').textContent = 'Menyimpan…'; o.hidden = false; };
  const done = ok => { const o = box(); clearTimeout(timer); if (!ok) { o.hidden = true; return; } o.dataset.st = 'ok'; o.querySelector('.save-fx-t').textContent = 'Tersimpan'; timer = setTimeout(() => { o.hidden = true; }, 1100); };
  const later = fn => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(fn, 0)));
  const run = act => { const before = S.saveCount || 0; show(); later(() => { try { act(); } finally { setTimeout(() => done((S.saveCount || 0) > before), 0); } }); };
  let replay = false;
  document.addEventListener('submit', e => {
    if (replay || !S.serverMode) return;
    const f = e.target, sb = e.submitter, label = (sb && sb.textContent) || '';
    if (f.id === 'login-form' || (sb && sb.matches(SKIP)) || (label && !SAVE.test(label) && !/simpan|tambah|catat|tutup|buka|bayar/i.test(f.id + ' ' + label))) return;
    e.preventDefault(); e.stopImmediatePropagation();
    run(() => { replay = true; try { f.requestSubmit(sb || undefined); } finally { replay = false; } });
  }, true);
  document.addEventListener('click', e => {
    if (replay || !S.serverMode) return;
    const b = e.target.closest('button'); if (!b || b.type === 'submit' || b.disabled || b.matches(SKIP)) return;
    const t = (b.textContent || b.getAttribute('aria-label') || '').trim();
    if (!SAVE.test(t) || /^kembali|batal$|^tutup$/i.test(t)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    run(() => { replay = true; try { b.click(); } finally { replay = false; } });
  }, true);
})(window.SRB);
