/* TB SRB - produk-back.js : untuk owner, Daftar Barang adalah bagian dari menu Barang & Stok. */
(function (S) {
  'use strict';
  if (!S.ok || !S.isOwner()) return;
  const main = document.getElementById('page-content'); if (!main) return;
  const a = document.createElement('a'); a.className = 'btn kasir-back kasir-up'; a.href = 'stok.html'; a.textContent = '← Barang & Stok';
  main.prepend(a);
  document.title = 'Daftar Barang · TB SRB';
})(window.SRB);
