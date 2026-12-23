/*
 * TB SRB - img.js
 * Foto produk dari folder foto-produk dengan cadangan gambar kosong. Foto asli bisa diunggah per barang di Katalog Barang
 * (disimpan di browser), atau isi kolom "foto" dengan path gambar, mis.
 * "foto-produk/kode-nama-barang.jpg". Jalur lama "FOTO-PRODUK/..." pada data tersimpan tetap terbaca.
 */
(function (w) {
  'use strict';
  const SRB = w.SRB;
  const photoRows = SRB.PHOTO_CATALOG || [];
  const photoMap = new Map(photoRows.map(r => [r.sku, r]));
  const norm = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
  SRB.photoSignature = p => ['sku', 'nama', 'kategori', 'merk', 'jenis', 'ukuran', 'motif', 'satuan'].map(k => norm(p[k])).join('|');
  const slug = s => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  SRB.photoRecord = p => { const r = photoMap.get(p.sku); return r && r.signature === SRB.photoSignature(p) ? r : null; };
  SRB.photoFilename = p => { const r = SRB.photoRecord(p); return r ? r.file : slug(p.sku) + '-' + slug(p.nama) + '.jpg'; };
  SRB.photoPath = p => 'foto-produk/' + SRB.photoFilename(p);
  // Folder dulu bernama FOTO-PRODUK; data lama masih menyimpan jalur itu. Server aset peka huruf besar-kecil.
  SRB.photoUrl = v => typeof v === 'string' ? v.replace(/^FOTO-PRODUK\//, 'foto-produk/') : v;
  SRB.photoFallback = () => 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><rect width="600" height="600" fill="#eef2f7"/><rect x="220" y="170" width="160" height="120" rx="16" fill="none" stroke="#93a1b5" stroke-width="12"/><circle cx="300" cy="230" r="34" fill="none" stroke="#93a1b5" stroke-width="12"/><text x="300" y="365" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" fill="#54647a">FOTO BELUM TERSEDIA</text></svg>');
  SRB.img = p => {
    if (p.foto) return SRB.photoUrl(p.foto);
    // Jangan memasangkan foto lama jika identitas barang bawaan telah berubah.
    if (photoMap.has(p.sku) && !SRB.photoRecord(p)) return SRB.photoFallback();
    return p.sku && p.nama ? SRB.photoPath(p) : SRB.photoFallback();
  };
  SRB.photoBadge = p => {
    const r = SRB.photoRecord(p);
    return !p.foto && r && r.status === 'referensi' ? '<small class="photo-reference" title="' + SRB.esc(r.note) + '">Foto referensi · cek varian</small>' : '';
  };
  // Menghindari gambar rusak bila berkas dipindah, dihapus, atau URL unggahan tidak tersedia.
  document.addEventListener('error', e => {
    const im = e.target;
    if (im && im.matches && im.matches('img[data-product-photo]') && !String(im.getAttribute('src') || '').startsWith('data:')) {
      im.src = SRB.photoFallback();
    }
  }, true);
  /* Perkecil foto unggahan (maks 360 px) agar muat di penyimpanan browser. */
  SRB.resizeImage = (file, max, quality) => new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onerror = rej;
    fr.onload = () => { const im = new Image(); im.onerror = rej; im.onload = () => { const r = Math.min(1, (max || 360) / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * r); c.height = Math.round(im.height * r); const cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height); cx.drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', quality || 0.8)); }; im.src = fr.result; };
    fr.readAsDataURL(file);
  });
})(window);
