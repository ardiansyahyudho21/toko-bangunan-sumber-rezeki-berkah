/* TB SRB - produk-back.js : untuk owner, Daftar Barang adalah bagian dari menu Barang & Stok.
   Tombol panah kembali ditaruh di kiri kotak pencarian. */
(function (S) {
  'use strict';
  if (!S.ok || !S.isOwner()) return;
  const search = document.querySelector('#q') && document.querySelector('#q').closest('.search'); if (!search) return;
  const a = document.createElement('a');
  a.className = 'search-back kasir-up'; a.href = 'stok.html'; a.setAttribute('aria-label', 'Kembali ke Barang & Stok'); a.title = 'Kembali ke Barang & Stok';
  a.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
  const wrap = document.createElement('div'); wrap.className = 'search-with-back';
  search.before(wrap); wrap.append(a, search);
  document.title = 'Daftar Barang · TB SRB';
})(window.SRB);
