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
  /* Kode barang boleh berubah (tombol Perbarui Kode), jadi foto juga dikenali dari nama dan kategorinya. */
  const kata = s => slug(String(s || '').replace(/(\d)[.,](\d)/g, '$1_$2').replace(/(\d)\s*(kg|gr|m|cm|mm|liter|watt)\b/gi, '$1 $2')).split('-').filter(Boolean).sort().join('-');
  const perNama = new Map(), ganda = new Set();
  photoRows.forEach(r => { const k = norm(r.kategori) + '|' + kata(r.nama); if (perNama.has(k)) ganda.add(k); perNama.set(k, r); });
/* Nama yang ditambah keterangan ("Avian Avitex 5 kg") tetap cocok selama semua kata pada nama foto ada,
     angkanya sama persis, dan hanya ada satu foto yang paling sesuai. */
  const isi = s => kata(s).split('-').filter(Boolean), angka = a => a.filter(x => /\d/.test(x)).join('-');
  const katalog = photoRows.map(r => ({ r, k: norm(r.kategori), w: isi(r.nama) })), ingat = new Map();
  /* Merek dan ukuran harus tetap sama: barang yang diganti merek atau ukurannya tidak memakai foto lama. */
  const sama = (p, r) => { const g = r.signature.split('|'), m = norm(p.merk), a = g[3]; return (!m || !a || m === a || m.includes(a) || a.includes(m)) && (!p.ukuran || !g[5] || angka(isi(p.ukuran)) === angka(isi(g[5]))); };
  SRB.photoByName = p => { const r = cariNama(p); return r && sama(p, r) ? r : null; };
  const cariNama = p => {
    const k = norm(p.kategori) + '|' + kata(p.nama); if (ingat.has(k)) return ingat.get(k);
    let hasil = ganda.has(k) ? null : perNama.get(k) || null;
    if (!hasil && !ganda.has(k)) {
      const w = isi(p.nama), punya = new Set(w), n = angka(w);
      const calon = katalog.filter(c => c.k === norm(p.kategori) && angka(c.w) === n && c.w.every(x => punya.has(x))).sort((a, b) => b.w.length - a.w.length);
      if (calon.length && (calon.length === 1 || calon[0].w.length > calon[1].w.length)) hasil = calon[0].r;
    }
    ingat.set(k, hasil); return hasil;
  };
  SRB.photoFilename = p => { const r = SRB.photoRecord(p); return r ? r.file : slug(p.sku) + '-' + slug(p.nama) + '.jpg'; };
  SRB.photoPath = p => 'foto-produk/' + SRB.photoFilename(p);
  // Folder dulu bernama FOTO-PRODUK; data lama masih menyimpan jalur itu. Server aset peka huruf besar-kecil.
  SRB.photoUrl = v => typeof v === 'string' ? v.replace(/^FOTO-PRODUK\//, 'foto-produk/') : v;
  SRB.photoFallback = () => 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><rect width="600" height="600" fill="#eef2f7"/><rect x="220" y="170" width="160" height="120" rx="16" fill="none" stroke="#93a1b5" stroke-width="12"/><circle cx="300" cy="230" r="34" fill="none" stroke="#93a1b5" stroke-width="12"/><text x="300" y="365" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" fill="#54647a">FOTO BELUM TERSEDIA</text></svg>');
  SRB.img = p => {
    if (p.foto) return SRB.photoUrl(p.foto);
    const n = SRB.photoRecord(p) || SRB.photoByName(p); if (n) return 'foto-produk/' + n.file;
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
    const src = String(im && im.getAttribute && im.getAttribute('src') || '');
    if (im && im.matches && im.matches('img') && !src.startsWith('data:') && (im.matches('[data-product-photo]') || /foto-produk\//i.test(src))) {
      // Alamat lama atau salah ketik: cari berkas dengan nama barang yang sama sebelum memakai gambar kosong.
      const f = decodeURIComponent(src.split('?')[0].replace(/^.*\//, '')).toLowerCase(), r = im.srbCari ? null : photoRows.filter(x => f.endsWith('-' + slug(x.nama) + '.jpg') && x.file !== f).sort((a, b) => b.nama.length - a.nama.length)[0];
      im.srbCari = true; im.src = r ? 'foto-produk/' + r.file : SRB.photoFallback();
    }
  }, true);
  /* Foto disiapkan dahulu di ingatan supaya daftar yang berganti tidak menampilkan kotak kosong. */
  const foto = new Map();   // alamat -> { im, siap, janji }
  const muat = (src, pelan) => {
    let f = foto.get(src); if (f) return f;
    f = { im: new Image(), siap: false }; foto.set(src, f);
    f.janji = new Promise(ok => { f.im.onload = f.im.onerror = () => { f.siap = true; ok(); }; });
    if (pelan) f.im.fetchPriority = 'low';
    f.im.src = src; return f;
  };
  const siap = src => src.startsWith('data:') || !!(foto.get(src) || {}).siap;
  SRB.foto = {
    /* Atribut <img>: yang sudah siap langsung tergambar, yang belum memakai alas biru tipis sampai fotonya datang. */
    attr: (p, awal) => { const s = SRB.img(p); return 'src="' + SRB.esc(s) + '" ' + (siap(s) ? 'decoding="sync"' : 'data-muat' + (awal ? '' : ' loading="lazy"')); },
    /* null bila semua sudah siap; selain itu janji yang selesai saat siap atau batas waktunya habis. */
    tunggu: (ps, batas) => { const b = ps.map(SRB.img).filter(s => !siap(s)); return b.length ? Promise.race([Promise.all(b.map(s => muat(s).janji)), new Promise(r => setTimeout(r, batas))]) : null; },
    /* Sisanya dimuat diam-diam, empat sekaligus. Dilewati bila mode hemat data menyala. */
    hangat: ps => {
      if ((navigator.connection || {}).saveData) return;
      const antre = [...new Set(ps.map(SRB.img))].filter(s => !s.startsWith('data:') && !foto.has(s));
      const lanjut = () => { const s = antre.shift(); if (s) muat(s, true).janji.then(lanjut); };
      for (let i = 0; i < 4; i++) lanjut();
    }
  };
  ['load', 'error'].forEach(n => document.addEventListener(n, e => { const t = e.target; if (t && t.hasAttribute && t.hasAttribute('data-muat')) t.removeAttribute('data-muat'); }, true));
  /* Perkecil foto unggahan (maks 360 px) agar muat di penyimpanan browser. */
  SRB.resizeImage = (file, max, quality) => new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onerror = rej;
    fr.onload = () => { const im = new Image(); im.onerror = rej; im.onload = () => { const r = Math.min(1, (max || 360) / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * r); c.height = Math.round(im.height * r); const cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height); cx.drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', quality || 0.8)); }; im.src = fr.result; };
    fr.readAsDataURL(file);
  });
})(window);
