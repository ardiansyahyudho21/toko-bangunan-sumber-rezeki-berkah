/* TB SRB - btn-icons.js : tombol yang masih polos (tanpa ikon) diberi ikon sesuai tulisannya,
   supaya fungsinya cepat dikenali. Tab filter dan tombol halaman (‹ ›) tidak diubah. */
(function (S) {
  'use strict';
  if (!S || !S.icon) return;
  const back = '<svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>';
  const RULES = [
    [/kembali|^←/i, 'back'],
    [/whatsapp/i, 'wa'],
    [/retur/i, 'undo'],
    [/keranjang/i, 'cart'],
    [/kosongkan/i, 'x'],
    [/tampilkan lebih|lebih banyak/i, 'more'],
    [/stok masuk|sell in/i, 'plus'],
    [/detail|kwitansi/i, 'file'],
    [/reset|mulai dari nol/i, 'refresh'],
    [/belanja|restok/i, 'list'],
    [/cocokkan stok|stok fisik/i, 'clipboard'],
    [/unduh|excel|csv|cadangan/i, 'download'],
    [/import|impor|unggah/i, 'upload'],
    [/template/i, 'file'],
    [/cetak|print/i, 'printer'],
    [/simpan/i, 'save'],
    [/tambah/i, 'plus'],
    [/batalkan|batal|hapus/i, 'x'],
    [/kirim/i, 'send'],
    [/foto/i, 'image'],
    [/ubah|edit/i, 'edit'],
    [/cari/i, 'search'],
    [/tutup kasir/i, 'lock'],
    [/buka kasir/i, 'power'],
    [/bayar|pelunasan|cicil/i, 'wallet'],
    [/konfirmasi|lunas|setujui|terima/i, 'check'],
    [/salin/i, 'clipboard'],
    [/password|sandi/i, 'lock'],
    [/keluar/i, 'logout'],
    [/riwayat|nota/i, 'file'],
    [/muat ulang|perbarui|segarkan/i, 'refresh'],
    [/laporan|grafik/i, 'chart'],
    [/pengaturan|atur/i, 'sliders']
  ];
  const SKIP = '.theme-pick button, [data-theme-choice], .tabs button, .view-tabs button, .choice-chip, .kasir-card, .return-pick-i, .mobile-bottom-nav *, .pager button, [data-no-icon]';
  const decorate = b => {
    if (b.matches(SKIP) || b.querySelector('svg, img')) return;
    const txt = b.textContent.trim(); if (!txt || txt.length < 3 || /^[‹›«»<>+\-−]$/.test(txt)) return;
    const r = RULES.find(([re]) => re.test(txt)); if (!r) return;
    if (r[1] === 'back') { if (b.closest('.modal-f')) { b.insertAdjacentHTML('afterbegin', back); return; } const lbl = txt.replace(/^←\s*/, ''); b.innerHTML = back; b.classList.add('back-ic'); b.setAttribute('aria-label', lbl); b.title = lbl; return; }
    if (r[1] === 'undo') { b.insertAdjacentHTML('afterbegin', '<svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg>'); return; }
    if (r[1] === 'more') { b.insertAdjacentHTML('afterbegin', '<svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'); return; }
    if (r[1] === 'wa') { b.insertAdjacentHTML('afterbegin', '<img src="assets/whatsapp.png" alt="" width="20" height="20" class="wa-ic">'); return; }
    b.insertAdjacentHTML('afterbegin', S.icon(r[1], 16));
  };
  const run = root => (root.querySelectorAll ? root : document).querySelectorAll('button.btn, a.btn, label.btn').forEach(decorate);
  let queued = false;
  const schedule = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; run(document); }); };
  const start = () => { run(document); new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, characterData: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(window.SRB);
