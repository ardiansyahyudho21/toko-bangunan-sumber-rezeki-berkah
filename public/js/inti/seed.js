/*
 * TB SRB - seed.js
 * Membuat DATA FIKTIF (sementara) saat website pertama kali dibuka:
 *  - katalog barang (cat, thinner, kuas, granit, keramik, roofing, kabel, ...)
 *  - riwayat penjualan ±21 bulan terakhir (supaya laporan harian s/d tahunan terisi)
 *  - riwayat stok masuk (barang masuk) & koreksi
 * Data dibuat dengan pola acak yang tetap (seed), harga mengikuti kisaran pasar.
 * Untuk memakai data asli: ganti lewat menu Katalog Barang / Stok Masuk,
 * atau pakai "Reset ke data contoh" / "Hapus riwayat" / "Mulai dari nol" di Pengaturan.
 */
(function (w) {
  'use strict';
  const SRB = w.SRB;

  // Generator angka acak yang hasilnya selalu sama (mulberry32)
  function rng(seed) { let s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const rd = (x, step) => Math.round(x / step) * step;

  /* Aturan per kategori: bobot keseringan dibeli (cw), jumlah beli per nota (qty), ukuran lot restock (lot), prefix SKU, lokasi rak, supplier */
  const KAT = {
    'Cat':             { cw: 11, qty: [1, 3],  lot: [12, 30],  pre: 'CAT', rak: 'Blok A - Rak Cat',        sup: 'CV Mitra Warna Cirebon' },
    'Thinner':         { cw: 6,  qty: [1, 3],  lot: [12, 30],  pre: 'THN', rak: 'Blok A - Rak Thinner',    sup: 'CV Mitra Warna Cirebon' },
    'Kuas':            { cw: 7,  qty: [1, 4],  lot: [20, 60],  pre: 'KUS', rak: 'Blok A - Rak Kuas',       sup: 'CV Mitra Warna Cirebon' },
    'Granit':          { cw: 3,  qty: [2, 18], lot: [20, 60],  pre: 'GRN', rak: 'Blok B - Rak Granit',     sup: 'PT Surya Keramik Nusantara' },
    'Keramik':         { cw: 5,  qty: [3, 24], lot: [30, 100], pre: 'KRM', rak: 'Blok B - Rak Keramik',    sup: 'PT Surya Keramik Nusantara' },
    'Roofing':         { cw: 3,  qty: [4, 30], lot: [60, 200], pre: 'RFG', rak: 'Blok C - Roofing',        sup: 'PT Baja Makmur Cirebon' },
    'Kabel':           { cw: 8,  qty: [1, 3],  lot: [8, 20],   pre: 'KBL', rak: 'Blok D - Rak Kabel',      sup: 'PT Elektrindo Jaya Abadi' },
    'Lampu':           { cw: 9,  qty: [1, 6],  lot: [40, 120], pre: 'LMP', rak: 'Blok D - Rak Lampu',      sup: 'PT Elektrindo Jaya Abadi' },
    'Stepnosing':      { cw: 1.5, qty: [1, 6], lot: [12, 36],  pre: 'STP', rak: 'Blok B - Rak Stepnosing', sup: 'PT Surya Keramik Nusantara' },
    'Lem':             { cw: 6,  qty: [1, 3],  lot: [12, 36],  pre: 'LEM', rak: 'Blok A - Rak Lem',        sup: 'CV Mitra Warna Cirebon' },
    'Amplas':          { cw: 8,  qty: [3, 15], lot: [100, 300], pre: 'AMP', rak: 'Blok A - Rak Amplas',    sup: 'CV Mitra Warna Cirebon' },
    'Steker & Saklar': { cw: 9,  qty: [1, 6],  lot: [30, 80],  pre: 'STK', rak: 'Blok D - Rak Saklar',     sup: 'PT Elektrindo Jaya Abadi' },
    'Kloset':          { cw: 1.2, qty: [1, 1], lot: [3, 8],    pre: 'KLO', rak: 'Blok E - Sanitair',       sup: 'CV Sanitari Prima' },
    'Semen & Besi':    { cw: 10, qty: [2, 20], lot: [100, 300], pre: 'SMN', rak: 'Blok F - Material',      sup: 'PT Baja Makmur Cirebon' },
    'Pipa & Kran':     { cw: 6,  qty: [1, 8],  lot: [20, 60],  pre: 'PIP', rak: 'Blok E - Pipa & Kran',    sup: 'CV Sanitari Prima' }
  };

  function buildCatalog() {
    const P = [], cnt = {};
    // o: {jenis, ukuran, motif, satuan, jual, margin, isi, luas, ket, w (bobot), qty, lot}
    const add = (kategori, nama, merk, o) => {
      const k = KAT[kategori]; cnt[kategori] = (cnt[kategori] || 0) + 1;
      const jual = rd(o.jual, o.jual < 20000 ? 500 : 1000), margin = o.margin || 0.18;
      const lot = o.lot || k.lot, hb = rd(jual / (1 + margin), jual < 20000 ? 250 : 500);
      P.push({ id: 'P' + String(P.length + 1).padStart(3, '0'), sku: k.pre + '-' + String(cnt[kategori]).padStart(3, '0'), nama, kategori, merk: merk || '-', jenis: o.jenis || '', ukuran: o.ukuran || '', motif: o.motif || '', satuan: o.satuan, isi_dus: o.isi || 0, luas_dus: o.luas || 0, ket: o.ket || '', harga_beli: hb, harga_jual: jual, stok: 0, min: 0, rak: k.rak, foto: '', aktif: true, _w: o.w || 1, _qty: o.qty || k.qty, _lot: lot });
    };

    /* ---- CAT: jenis -> merk -> ukuran ---- */
    const merkCat = [['Avian', 1.0, 1.0], ['Nippon Paint', 1.12, 0.85], ['Propan', 0.92, 0.7], ['Warna Agung', 0.72, 0.9]];
    const jenisCat = [
      { j: 'Interior', nm: 'Cat Tembok Interior', w: 1, sz: [['5 kg', 150000, 'galon'], ['25 kg', 680000, 'pail']], ket: 'Cat tembok dalam ruangan, warna putih. Bisa dicampur warna (tinting) sesuai kebutuhan.' },
      { j: 'Exterior', nm: 'Cat Tembok Exterior', w: 0.7, sz: [['5 kg', 235000, 'galon'], ['25 kg', 1040000, 'pail']], ket: 'Cat tembok luar ruangan, tahan cuaca dan jamur. Warna putih.' },
      { j: 'Waterproof', nm: 'Cat Waterproof', w: 0.45, sz: [['4 kg', 210000, 'kaleng'], ['20 kg', 930000, 'pail']], ket: 'Pelapis anti bocor untuk dak beton, kamar mandi, dan dinding rembes.' },
      { j: 'Solvent Base', nm: 'Cat Solvent Base (Cat Minyak)', w: 0.5, sz: [['1 kg', 62000, 'kaleng'], ['4 kg', 225000, 'kaleng']], ket: 'Cat berbasis minyak untuk kayu dan besi, hasil mengkilap (glossy).' }
    ];
    jenisCat.forEach(j => merkCat.forEach(([m, mult, mw]) => j.sz.forEach(([uk, hrg, sat], i) => add('Cat', j.nm + ' ' + m + ' ' + uk, m, { jenis: j.j, ukuran: uk, motif: 'Putih', satuan: sat, jual: hrg * mult, w: j.w * mw * (i ? 0.35 : 1), ket: j.ket, lot: i ? [5, 12] : [12, 30] }))));

    /* ---- THINNER: jenis (PU, HG, A) -> liter ---- */
    [['A', 'Thinner A (Biasa)', 22000, 100000, 'Pengencer cat minyak/besi dan pembersih kuas, penggunaan umum.', 1],
     ['PU', 'Thinner PU', 38000, 175000, 'Pengencer untuk cat PU, pernis, dan pelitur kayu.', 0.6],
     ['HG', 'Thinner HG', 45000, 205000, 'Pengencer untuk cat duco/HG, kualitas lebih jernih dan cepat kering.', 0.5]]
      .forEach(([j, nm, h1, h5, ket, w]) => [['1 Liter', h1, 'kaleng', 1], ['5 Liter', h5, 'kaleng', 0.3]].forEach(([uk, h, sat, sw]) => add('Thinner', nm + ' ' + uk, '-', { jenis: j, ukuran: uk, satuan: sat, jual: h, w: w * sw, ket })));

    /* ---- KUAS: roll / biasa -> merk -> inci ---- */
    [['Kenmaster', 1.0, 1], ['Eagle', 0.8, 0.7]].forEach(([m, mult, mw]) => {
      [['1"', 4000, 0.8], ['1½"', 6000, 0.9], ['2"', 9000, 1], ['3"', 14000, 0.8], ['4"', 19000, 0.5]].forEach(([uk, h, sw]) => add('Kuas', 'Kuas Cat Biasa ' + m + ' ' + uk, m, { jenis: 'Biasa', ukuran: uk, satuan: 'pcs', jual: h * mult, w: mw * sw, ket: 'Kuas cat bulu halus, gagang kayu.' }));
      [['4"', 14000, 1], ['7"', 24000, 0.8], ['9"', 32000, 0.6]].forEach(([uk, h, sw]) => add('Kuas', 'Kuas Roll Cat ' + m + ' ' + uk, m, { jenis: 'Roll', ukuran: uk, satuan: 'pcs', jual: h * mult, w: mw * sw, ket: 'Roll cat tembok lengkap dengan gagang.' }));
    });

    /* ---- GRANIT: ukuran -> merk + motif (isi per dus) ---- */
    const GR = [['Roman', '60x60', 'Carrara White', 205000, 1], ['Roman', '60x60', 'Dark Grey', 195000, 0.8], ['Roman', '60x60', 'Cream Sand', 190000, 0.7], ['Indogress', '60x60', 'Marmer Statuario', 215000, 0.9], ['Indogress', '60x60', 'Motif Kayu Walnut', 225000, 0.5], ['Indogress', '60x60', 'Abu Polos Doff', 185000, 0.8], ['Arwana', '80x80', 'Statuario Gold', 410000, 0.5], ['Arwana', '80x80', 'Carrara Grey', 395000, 0.5], ['Arwana', '80x80', 'Cream Marfil', 380000, 0.4], ['Roman', '80x80', 'Black Galaxy', 430000, 0.3]];
    GR.forEach(([m, uk, mo, h, w]) => { const isi = uk === '60x60' ? 4 : 3, luas = uk === '60x60' ? 1.44 : 1.92; add('Granit', 'Granit ' + uk + ' ' + m + ' ' + mo, m, { jenis: 'Granit Tile', ukuran: uk + ' cm', motif: mo, satuan: 'dus', isi, luas, jual: h, w, margin: 0.16, ket: 'Granit polished/doff. 1 dus isi ' + isi + ' lembar (±' + String(luas).replace('.', ',') + ' m²).' }); });

    /* ---- KERAMIK ---- */
    const KR = [['Mulia', '40x40', 'Abu Batu Alam', 62000, 1, 6, 0.96, 'Lantai'], ['Mulia', '40x40', 'Cream Polos', 58000, 0.9, 6, 0.96, 'Lantai'], ['Platinum', '40x40', 'Motif Kayu Coklat', 72000, 0.7, 6, 0.96, 'Lantai'], ['Platinum', '40x40', 'Abu Granit Doff', 68000, 0.8, 6, 0.96, 'Lantai'], ['Arwana', '30x30', 'Kamar Mandi Anti Slip Krem', 54000, 0.8, 11, 0.99, 'Kamar Mandi'], ['Arwana', '30x30', 'Kamar Mandi Anti Slip Abu', 54000, 0.7, 11, 0.99, 'Kamar Mandi'], ['Roman', '25x40', 'Dinding Putih Glossy', 78000, 0.9, 10, 1, 'Dinding'], ['Roman', '25x40', 'Dinding Motif Bata Ekspos', 84000, 0.5, 10, 1, 'Dinding'], ['Mulia', '20x25', 'Dinding Dapur Putih', 52000, 0.5, 20, 1, 'Dinding'], ['Platinum', '50x50', 'Putih Polos Mengkilap', 98000, 0.6, 4, 1, 'Lantai']];
    KR.forEach(([m, uk, mo, h, w, isi, luas, jn]) => add('Keramik', 'Keramik ' + jn + ' ' + uk + ' ' + m + ' ' + mo, m, { jenis: jn, ukuran: uk + ' cm', motif: mo, satuan: 'dus', isi, luas, jual: h, w, margin: 0.17, ket: 'Keramik ' + jn.toLowerCase() + '. 1 dus isi ' + isi + ' lembar (±' + String(luas).replace('.', ',') + ' m²).' }));

    /* ---- ROOFING (atap spandek): merk -> ukuran ---- */
    [['Multi Roof', 50000, 1], ['Sakura Roof', 55000, 0.8], ['Kencana Roof', 46000, 0.6]].forEach(([m, pm, mw]) => [2, 3, 4, 6].forEach(pj => { if (pj === 6 && m === 'Kencana Roof') return; add('Roofing', 'Atap Spandek Zincalume 0,30 mm ' + m + ' ' + pj + ' m', m, { jenis: 'Spandek 0,30 mm', ukuran: pj + ' m', satuan: 'lembar', jual: pm * pj, w: mw * (pj === 3 ? 1 : pj === 4 ? 0.8 : pj === 2 ? 0.5 : 0.3), margin: 0.14, ket: 'Atap spandek zincalume tebal 0,30 mm, panjang ' + pj + ' meter, lebar efektif ±76 cm.' }); }));

    /* ---- KABEL: merk -> meter ---- */
    [['Eterna', 1.0, 1], ['Supreme', 0.97, 0.8], ['Kabelindo', 0.9, 0.55]].forEach(([m, mult, mw]) => {
      [['NYM 2x1,5 mm²', '50 m', 360000, 1], ['NYM 2x1,5 mm²', '100 m', 700000, 0.4], ['NYM 2x2,5 mm²', '50 m', 560000, 0.8], ['NYA 1,5 mm² (Tunggal)', '100 m', 330000, 0.7], ['NYA 2,5 mm² (Tunggal)', '100 m', 520000, 0.5]]
        .forEach(([jn, mt, h, sw]) => add('Kabel', 'Kabel ' + jn.split(' ')[0] + ' ' + jn.split(' ')[1] + ' ' + m + ' ' + mt, m, { jenis: jn, ukuran: mt + ' / roll', satuan: 'roll', jual: h * mult, w: mw * sw, margin: 0.12, qty: [1, 2], ket: 'Kabel listrik ' + jn + ', panjang ' + mt + ' per roll. Standar SNI.' }));
    });
    [['NYM 2x1,5 mm²', 8000, 1], ['NYM 2x2,5 mm²', 12500, 0.8], ['NYA 1,5 mm² (Tunggal)', 3600, 0.7]].forEach(([jn, h, sw]) => add('Kabel', 'Kabel ' + jn.split(' ')[0] + ' ' + jn.split(' ')[1] + ' Eterna (Eceran per Meter)', 'Eterna', { jenis: jn, ukuran: '1 m (eceran)', satuan: 'meter', jual: h, w: sw * 1.4, margin: 0.2, qty: [5, 40], lot: [150, 400], ket: 'Dijual eceran per meter, dipotong dari roll.' }));

    /* ---- LAMPU: merk -> watt ---- */
    [['Philips', [[5, 32000], [9, 45000], [13, 70000], [18, 98000]], 1], ['Hannochs', [[5, 21000], [9, 30000], [12, 44000], [15, 56000]], 0.9], ['Panasonic', [[5, 28000], [9, 40000], [13, 62000]], 0.6]]
      .forEach(([m, ws, mw]) => ws.forEach(([wt, h], i) => add('Lampu', 'Lampu LED Bulb ' + m + ' ' + wt + ' Watt', m, { jenis: 'LED Bulb (Putih)', ukuran: wt + ' Watt', satuan: 'pcs', jual: h, w: mw * (wt === 9 || wt === 12 ? 1 : wt === 5 ? 0.9 : 0.5), margin: 0.22, ket: 'Lampu LED hemat energi, cahaya putih 6500K, dudukan E27.' })));
    add('Lampu', 'Lampu LED Tube T8 Philips 18 Watt 120 cm', 'Philips', { jenis: 'LED Tube T8', ukuran: '18 Watt', satuan: 'pcs', jual: 52000, w: 0.6, margin: 0.2, ket: 'Lampu neon LED panjang 120 cm untuk fitting TL T8.' });
    add('Lampu', 'Lampu Downlight LED Hannochs 7 Watt', 'Hannochs', { jenis: 'Downlight LED', ukuran: '7 Watt', satuan: 'pcs', jual: 48000, w: 0.4, margin: 0.22, ket: 'Downlight tanam plafon, cahaya putih.' });

    /* ---- STEPNOSING: ukuran -> motif (isi per dus) ---- */
    [['30x60', 6, 'Dark Grey', 245000, 1], ['30x60', 6, 'Cream Sand', 240000, 0.8], ['30x60', 6, 'Carrara White', 255000, 0.7], ['30x60', 6, 'Motif Kayu Walnut', 265000, 0.4], ['30x120', 3, 'Dark Grey', 270000, 0.5], ['30x120', 3, 'Carrara White', 285000, 0.4], ['30x120', 3, 'Cream Sand', 265000, 0.3]]
      .forEach(([uk, isi, mo, h, w]) => add('Stepnosing', 'Stepnosing Granit ' + uk + ' ' + mo, 'Roman', { jenis: 'Stepnosing', ukuran: uk + ' cm', motif: mo, satuan: 'dus', isi, jual: h, w, margin: 0.17, ket: 'Stepnosing (list ujung anak tangga) bermotif ' + mo + '. 1 dus isi ' + isi + ' pcs.' }));

    /* ---- LEM KOREA & lem lain ---- */
    [['300 gr', 24000, 1], ['650 gr', 45000, 0.9], ['1 kg', 65000, 0.6]].forEach(([uk, h, w]) => add('Lem', 'Lem Korea Kaleng ' + uk, 'Lem Korea', { jenis: 'Lem Korea (Contact Cement)', ukuran: uk, satuan: 'kaleng', jual: h, w, margin: 0.22, ket: 'Lem serbaguna untuk kayu, karet, kulit, dan HPL. Direkatkan setelah setengah kering.' }));
    [['Lem Kayu Fox 300 gr', '300 gr', 'Fox', 'Lem Kayu (Putih)', 19000, 0.8, 'tube'], ['Lem Kayu Fox 1 kg', '1 kg', 'Fox', 'Lem Kayu (Putih)', 52000, 0.5, 'botol']].forEach(([nm, uk, m, jn, h, w, sat]) => add('Lem', nm, m, { jenis: jn, ukuran: uk, satuan: sat, jual: h, w, margin: 0.2, ket: 'Lem kayu putih siap pakai.' }));

    /* ---- AMPLAS: bulat/lembar -> nomor -> isi ---- */
    [80, 120, 150, 240, 400].forEach(n => add('Amplas', 'Amplas Lembar Matador No. ' + n, 'Matador', { jenis: 'Lembar', ukuran: 'No. ' + n, satuan: 'lembar', jual: n >= 240 ? 3500 : 3000, w: n === 120 || n === 150 ? 1 : 0.7, margin: 0.25, qty: [3, 20], ket: 'Amplas kertas tahan air, ukuran 23 x 28 cm, nomor ' + n + (n <= 120 ? ' (kasar)' : n <= 240 ? ' (sedang)' : ' (halus)') + '.' }));
    [80, 120, 240, 400].forEach(n => add('Amplas', 'Amplas Meteran (Roll) Matador No. ' + n, 'Matador', { jenis: 'Meteran', ukuran: 'No. ' + n, satuan: 'meter', jual: n >= 240 ? 16000 : 14000, w: 0.5, margin: 0.25, qty: [1, 5], lot: [30, 100], ket: 'Amplas kain dijual per meter (lebar 91 cm), nomor ' + n + '.' }));
    [80, 120, 240].forEach(n => add('Amplas', 'Amplas Bulat 5" Dongsin No. ' + n + ' (isi 5 pcs)', 'Dongsin', { jenis: 'Bulat (Disc)', ukuran: 'No. ' + n + ' · 5 inci', satuan: 'pak', isi: 5, jual: 28000, w: 0.4, margin: 0.22, qty: [1, 3], lot: [10, 30], ket: 'Amplas bulat 5 inci untuk mesin poles, 1 pak isi 5 pcs.' }));

    /* ---- STEKER, STOP KONTAK, SAKLAR: merk Broco / Panasonic ---- */
    [['Broco', 1.0, 1], ['Panasonic', 1.35, 0.55]].forEach(([m, mult, mw]) => [['Saklar Tunggal', 'Saklar', 13500, 1], ['Saklar Ganda', 'Saklar', 21000, 0.7], ['Saklar Tukar (Tangga)', 'Saklar', 20000, 0.4], ['Stop Kontak 1 Lubang', 'Stop Kontak', 14000, 0.9], ['Stop Kontak 2 Lubang (Arde)', 'Stop Kontak', 24000, 0.8], ['Steker Colok 2 Kaki', 'Steker', 8000, 0.8]]
      .forEach(([nm, jn, h, w]) => add('Steker & Saklar', nm + ' ' + m, m, { jenis: jn, ukuran: '', satuan: 'pcs', jual: h * mult, w: mw * w, margin: 0.25, ket: jn + ' ' + m + ', pemasangan tanam/inbow, warna putih.' })));

    /* ---- KLOSET: duduk (Toto) / jongkok (Volk, Toto) -> warna ---- */
    [['Kloset Duduk Toto Monoblok CW421 Putih', 'Toto', 'Duduk', 'Putih', 2350000, 0.8, 'Kloset duduk monoblok dengan dual flush hemat air.'], ['Kloset Duduk Toto Monoblok CW421 Cream', 'Toto', 'Duduk', 'Cream', 2450000, 0.3, 'Kloset duduk monoblok warna cream, dual flush.'], ['Kloset Duduk Toto Two-Piece Putih', 'Toto', 'Duduk', 'Putih', 1650000, 1, 'Kloset duduk dua bagian (tangki terpisah).'], ['Kloset Jongkok Toto Putih', 'Toto', 'Jongkok', 'Putih', 385000, 0.8, 'Kloset jongkok leher angsa, glasir halus.'], ['Kloset Jongkok Toto Cream', 'Toto', 'Jongkok', 'Cream', 410000, 0.3, 'Kloset jongkok warna cream.'], ['Kloset Jongkok Volk Putih', 'Volk', 'Jongkok', 'Putih', 175000, 1.5, 'Kloset jongkok ekonomis, cocok untuk rumah tinggal.'], ['Kloset Jongkok Volk Cream', 'Volk', 'Jongkok', 'Cream', 185000, 0.6, 'Kloset jongkok ekonomis warna cream.']]
      .forEach(([nm, m, jn, wr, h, w, ket]) => add('Kloset', nm, m, { jenis: jn, ukuran: '', motif: wr, satuan: 'unit', jual: h, w, margin: 0.14, ket }));

    /* ---- TAMBAHAN: semen, besi, paku, pipa PVC, kran ---- */
    [['Semen Tiga Roda 50 kg', 'Tiga Roda', 69000, 1, 'sak'], ['Semen Gresik 50 kg', 'Gresik', 66000, 0.9, 'sak'], ['Semen Putih TR 5 kg', 'Tiga Roda', 24000, 0.3, 'sak']].forEach(([nm, m, h, w, sat]) => add('Semen & Besi', nm, m, { jenis: 'Semen', ukuran: nm.match(/\d+ kg/)[0], satuan: sat, jual: h, w, margin: 0.1, ket: 'Semen portland untuk pondasi, plester, dan acian.' }));
    [['Besi Beton Polos 8 mm SNI (12 m)', '8 mm', 58000, 0.8], ['Besi Beton Ulir 10 mm SNI (12 m)', '10 mm', 86000, 0.7]].forEach(([nm, uk, h, w]) => add('Semen & Besi', nm, 'Krakatau', { jenis: 'Besi Beton', ukuran: uk, satuan: 'batang', jual: h, w, margin: 0.1, qty: [5, 30], ket: 'Besi beton standar SNI panjang 12 meter.' }));
    add('Semen & Besi', 'Paku Biasa 5 cm (per kg)', '-', { jenis: 'Paku', ukuran: '5 cm', satuan: 'kg', jual: 22000, w: 0.6, margin: 0.2, qty: [1, 5], ket: 'Paku kayu 5 cm dijual per kilogram.' });
    [['Pipa PVC AW 1/2" Rucika 4 m', '1/2"', 25000, 0.8], ['Pipa PVC AW 3/4" Rucika 4 m', '3/4"', 38000, 1], ['Pipa PVC AW 3" Rucika 4 m', '3"', 135000, 0.6], ['Pipa PVC AW 4" Rucika 4 m', '4"', 215000, 0.5]].forEach(([nm, uk, h, w]) => add('Pipa & Kran', nm, 'Rucika', { jenis: 'Pipa PVC AW', ukuran: uk + ' · 4 m', satuan: 'batang', jual: h, w, margin: 0.14, ket: 'Pipa PVC tipe AW untuk air bersih/air kotor, panjang 4 meter.' }));
    [['Kran Air Tembok 1/2" Onda', 28000, 1], ['Kran Taman 1/2" Onda', 45000, 0.6]].forEach(([nm, h, w]) => add('Pipa & Kran', nm, 'Onda', { jenis: 'Kran', ukuran: '1/2"', satuan: 'pcs', jual: h, w, margin: 0.25, qty: [1, 3], ket: 'Kran air bahan kuningan/chrome.' }));
    return P;
  }

  const SUPPLIERS = ['CV Mitra Warna Cirebon', 'PT Surya Keramik Nusantara', 'PT Baja Makmur Cirebon', 'PT Elektrindo Jaya Abadi', 'CV Sanitari Prima'];
  const PELANGGAN = ['Pak Slamet', 'Bu Rina', 'Mandor Hadi', 'CV Cirebon Jaya Konstruksi', 'Pak Dedi', 'Bu Nunung', 'Toko Maju Jaya', 'Pak Haji Karim', 'Mandor Eman', 'Bu Yati'];
  const WILAYAH = ['Plered', 'Weru', 'Sumber', 'Kedawung', 'Harjamukti', 'Kejaksan', 'Talun', 'Klangenan', 'Arjawinangun', 'Pabuaran'];

  function simulate(P, rnd, now) {
    const tx = [], masuk = [], koreksi = [];
    const SM = [1, 0.95, 1, 1.05, 1, 0.95, 1, 1.05, 1.05, 1.1, 1.1, 1.15]; // musiman per bulan
    // stok awal & minimum
    P.forEach(p => { const lot = p._lot; p.min = Math.max(2, Math.round(lot[0] * 0.4)); p.stok = Math.round(lot[0] + rnd() * (lot[1] - lot[0]) * 1.5); });
    // bobot pemilihan barang: bobot kategori x bobot barang (dinormalisasi per kategori)
    const sumW = {}; P.forEach(p => { sumW[p.kategori] = (sumW[p.kategori] || 0) + p._w; });
    const cum = []; let tot = 0; P.forEach(p => { tot += KAT[p.kategori].cw * p._w / sumW[p.kategori]; cum.push(tot); });
    const pick = () => { const r = rnd() * tot; let lo = 0, hi = cum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < r) lo = m + 1; else hi = m; } return P[lo]; };
    const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const todayStart = SRB.startOfDay(now), DAYS = 640, start = SRB.addDays(todayStart, -DAYS);
    // Beberapa barang laris sengaja tidak direstok 3 minggu terakhir, supaya peringatan "stok menipis/habis" muncul secara alami
    const telat = new Set(P.map((p, i) => [i, KAT[p.kategori].cw * p._w / sumW[p.kategori]]).sort((a, b) => b[1] - a[1]).slice(0, 9).map(x => P[x[0]].id));
    const sj = (t, i) => { const x = new Date(t); return 'SJ-' + String(x.getFullYear()).slice(2) + SRB.p2(x.getMonth() + 1) + SRB.p2(x.getDate()) + '-' + String(i).padStart(2, '0'); };
    let masukSeq = 0;
    for (let day = start; day <= todayStart; day = SRB.addDays(day, 1)) {
      const dt = new Date(day), dow = dt.getDay(), isToday = day === todayStart;
      const trend = 1 + ((day - start) / (DAYS * 864e5)) * 0.25;
      let n = Math.round((6 + rnd() * 5) * (dow === 0 ? 0.5 : dow === 6 ? 1.15 : 1) * SM[dt.getMonth()] * trend);
      const times = [];
      for (let i = 0; i < n; i++) { const t = day + (7.5 + rnd() * 9.5) * 36e5; if (!isToday || t < now - 6e4) times.push(Math.round(t)); }
      times.sort((a, b) => a - b);
      let seq = 0;
      for (const t of times) {
        const nl = rnd() < 0.45 ? 1 : rnd() < 0.55 ? 2 : rnd() < 0.7 ? 3 : 4, items = [], used = new Set();
        for (let i = 0; i < nl; i++) {
          const p = pick(); if (used.has(p.id) || p.stok <= 0) continue; used.add(p.id);
          let q = ri(p._qty[0], p._qty[1]); q = Math.min(q, p.stok); if (q <= 0) continue;
          p.stok -= q; items.push([p.id, q, p.harga_jual, p.harga_beli]);
        }
        if (!items.length) continue;
        const sub = items.reduce((a, l) => a + l[1] * l[2], 0);
        const diskon = sub > 300000 && rnd() < 0.08 ? Math.floor(sub * (0.02 + rnd() * 0.03) / 1000) * 1000 : 0;
        const kirim = sub > 500000 && rnd() < 0.25, ongkir = kirim ? [25000, 50000, 100000][ri(0, 2)] : 0;
        const total = sub - diskon + ongkir, r = rnd();
        const metode = total > 3000000 ? (r < 0.6 ? 'B' : r < 0.8 ? 'T' : 'Q') : (r < 0.62 ? 'T' : r < 0.82 ? 'B' : 'Q');
        let bayar = total, ref = '';
        if (metode === 'T') { const st = [1000, 5000, 10000, 50000, 100000][ri(0, 4)]; bayar = Math.ceil(total / st) * st; } else ref = (metode === 'B' ? 'TRF-' : 'QR-') + ri(1000, 9999);
        seq++;
        const dd = new Date(t);
        tx.push({ no: 'SRB-' + String(dd.getFullYear()).slice(2) + SRB.p2(dd.getMonth() + 1) + SRB.p2(dd.getDate()) + '-' + String(seq).padStart(4, '0'), t, kasir: rnd() < 0.85 ? 'kasir' : 'admin', pelanggan: rnd() < 0.72 ? 'Umum' : PELANGGAN[ri(0, PELANGGAN.length - 1)], metode, bayar, ref, diskon, ongkir, alamat: kirim ? 'Kec. ' + WILAYAH[ri(0, WILAYAH.length - 1)] + ', Cirebon' : '', total, items });
      }
      // Restock manual keesokan paginya (sebelum toko buka) untuk barang yang menipis
      if (!isToday) {
        let k = 0;
        P.forEach(p => { if (p.stok <= p.min && !(telat.has(p.id) && day > SRB.addDays(todayStart, -21))) { const q = Math.round(p._lot[0] + rnd() * (p._lot[1] - p._lot[0]) * 1.5), t = SRB.addDays(day, 1) + (6.5 + rnd() * 0.3) * 36e5; p.stok += q; masuk.push({ id: 'M' + (++masukSeq).toString(36), t: Math.round(t), pid: p.id, qty: q, hb: p.harga_beli, supplier: KAT[p.kategori].sup, sj: sj(t, ++k), cat: '', by: 'admin' }); } });
      }
    }
    // Satu contoh koreksi stok (opname): barang pecah
    const pecah = P.find(p => p.kategori === 'Keramik' && p.stok > 6);
    if (pecah) { pecah.stok -= 3; koreksi.push({ id: 'K1', t: SRB.addDays(todayStart, -2) + 16 * 36e5, pid: pecah.id, delta: -3, alasan: 'Pecah saat bongkar muat', by: 'admin' }); }
    return { tx, masuk, koreksi };
  }

  SRB.defaultSettings = () => ({
    toko: { nama: 'TB Sumber Rezeki Berkah', subjudul: 'Material Bangunan dan Kelistrikan', alamat: 'Jl. Tuparev No. 128, Cirebon, Jawa Barat', telp: '0231-555-0128', gudang: 'Gudang Utama - Cirebon' },
    nota: { ukuran: '80', footer: 'Terima kasih sudah berbelanja di TB Sumber Rezeki Berkah. Barang yang sudah dibeli tidak dapat dikembalikan.', autoCetak: false },
    ongkir: [{ label: 'Ambil sendiri (tanpa ongkir)', tarif: 0 }, { label: 'Radius 0 – 5 km', tarif: 25000 }, { label: 'Radius 5 – 10 km', tarif: 50000 }, { label: 'Radius 10 – 20 km', tarif: 100000 }, { label: 'Radius > 20 km (isi manual)', tarif: 0 }],
    bank: { nama: 'BCA', rek: '1234567890', an: 'TB Sumber Rezeki Berkah' }
  });
  SRB.defaultUsers = () => [
    { username: 'admin', nama: 'JAMBRONG', role: 'owner', hash: SRB.hash('admin123') },
    { username: 'kepala', nama: 'Kepala Toko', role: 'kepala', hash: SRB.hash('kepala123') },
    { username: 'kasir', nama: 'Kasir Pagi (TB-01)', role: 'kasir', hash: SRB.hash('kasir123') }
  ];

  /* Dipanggil otomatis saat data belum ada. mode 'bersih' = benar-benar kosong (tanpa barang & riwayat); selain itu = data contoh fiktif. */
  SRB.seed = function (mode) {
    if (mode === 'bersih') return { v: 3, demo: false, products: [], suppliers: [], tx: [], masuk: [], koreksi: [], shift: [], users: SRB.defaultUsers(), settings: SRB.defaultSettings() };
    const rnd = rng(20260101), P = buildCatalog(), now = Date.now();
    let tx = [], masuk = [], koreksi = [];
    if (mode === 'kosong') P.forEach(p => { p.stok = 0; p.min = Math.max(2, Math.round(p._lot[0] * 0.4)); });
    else ({ tx, masuk, koreksi } = simulate(P, rnd, now));
    { const m = SRB.makeSkus(P, []); P.forEach(p => { p.sku = m.get(p); }); }   // kode barang format baru: CTATI-5 dst.
    P.forEach(p => { delete p._w; delete p._qty; delete p._lot; });
    return { v: 1, demo: true, products: P, suppliers: SUPPLIERS.slice(), tx, masuk, koreksi, users: SRB.defaultUsers(), settings: SRB.defaultSettings() };
  };
})(window);
