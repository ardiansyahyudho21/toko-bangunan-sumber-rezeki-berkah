/* TB SRB - export.js : isi file Excel untuk tiap halaman (butuh js/xlsx.js).
   Prinsip: yang diunduh = yang tampil di layar (sesuai filter), tanpa terpotong halaman.
   Harga beli / untung hanya disertakan untuk owner. Akun & password tidak pernah ikut. */
(function (w) {
  'use strict';
  const SRB = w.SRB, X = SRB.xlsx, R2 = SRB.round2;
  const METODE = { T: 'Tunai', B: 'Transfer Bank', Q: 'QRIS', BON: 'BON Pelanggan' };
  const JENIS = { masuk: 'Masuk', keluar: 'Keluar (terjual)', koreksi: 'Koreksi', batal: 'Batal masuk', batal_nota: 'Pembalik nota batal' };
  const stamp = () => SRB.dayKey(Date.now());
  const owner = () => SRB.isOwner();
  const pname = id => { const p = SRB.P(id); return p ? p.nama : String(id); };
  const stokLabel = p => p.aktif === false ? 'Nonaktif' : p.stok <= 0 ? 'Habis' : p.stok <= p.min ? 'Menipis' : 'Aman';
  const gross = x => x.items.reduce((a, l) => a + Math.round(l[1] * l[2]), 0);   // subtotal barang sebelum diskon
  const subtitle = extra => {
    const u = (SRB.session() || {}).username;
    return SRB.settings().toko.nama + ' · dibuat ' + SRB.fmtDT(Date.now()) + (u ? ' oleh ' + u : '') + (extra ? ' · ' + extra : '');
  };
  const notaStatus = x => x.batal ? 'BATAL' : SRB.counted(x) ? 'Sah' : 'MENUNGGU BAYAR';
  const NOTE_BATAL = 'TOTAL hanya menghitung nota yang diakui sebagai penjualan: nota batal dan transfer/QRIS menunggu bayar tidak dihitung. BON diakui saat dibuat, meskipun belum lunas.';

  /* ---------- Sheet-sheet ---------- */
  function sheetProduk(list, o) {
    o = o || {}; const ow = o.owner !== false && owner();
    const cols = [{ h: 'Kode', w: 11 }, { h: 'Nama Barang', w: 38 }, { h: 'Kategori', w: 16 }, { h: 'Merk', w: 14 }, { h: 'Jenis', w: 14 }, { h: 'Ukuran', w: 14 }, { h: 'Motif / Warna', w: 16 }, { h: 'Satuan', w: 9 }, { h: 'Isi per Dus', w: 10, t: 'i' }];
    if (ow) cols.push({ h: 'Harga Beli', w: 15, t: 'rp' });
    cols.push({ h: 'Harga Jual', w: 15, t: 'rp' }, { h: 'Stok', w: 10, t: 'q' }, { h: 'Stok Minimum', w: 10, t: 'q' }, { h: 'Status Stok', w: 11 }, { h: 'Rak Gudang', w: 11 });
    if (ow) cols.push({ h: 'Nilai Stok (harga beli)', w: 17, t: 'rp', sum: true });
    cols.push({ h: 'Keterangan', w: 40 });
    const rows = list.map(p => {
      const r = [p.sku, p.nama, p.kategori, p.merk && p.merk !== '-' ? p.merk : '', p.jenis, p.ukuran, p.motif, p.satuan, p.isi_dus || null];
      if (ow) r.push(p.harga_beli);
      r.push(p.harga_jual, p.stok, p.min, stokLabel(p), p.rak);
      if (ow) r.push({ f: '{Harga Beli}*{Stok}', v: R2(p.harga_beli * p.stok) });
      r.push(p.ket || ''); return r;
    });
    return { name: o.name || 'Barang', title: o.title || 'Katalog Barang', subtitle: subtitle(o.label), cols, rows, freezeCols: 2 };
  }

  /* Lembar kerja Stok Opname: satu baris per barang (barang bercat: satu baris per warna), kolom Hitung fisik dikosongkan untuk diisi di gudang. */
  function sheetOpname(entries, o) {
    o = o || {};
    const cols = [{ h: 'Kode', w: 11 }, { h: 'Nama Barang', w: 42 }, { h: 'Satuan', w: 9 }, { h: 'Warna', w: 24 }, { h: 'Kode Warna', w: 12 }, { h: 'Stok di Web', w: 13, t: 'q' }, { h: 'Hitung Fisik', w: 13, t: 'q' }, { h: 'Selisih', w: 11, t: 'q' }, { h: 'Rak Gudang', w: 16 }];
    const rows = entries.map(e => { const p = e.p, pt = e.w ? SRB.warnaParts(e.w) : { nama: '', kode: '' };
      return [p.sku, p.nama, p.satuan, pt.nama, pt.kode, e.w ? SRB.stokW(p, e.w) : p.stok, null, { f: 'IF({Hitung Fisik}="","",{Hitung Fisik}-{Stok di Web})' }, p.rak || '']; });
    return { name: o.name || 'Opname', title: o.title || 'Lembar Stok Opname', subtitle: subtitle(o.label), cols, rows, freezeCols: 2,
      notes: ['Isi kolom Hitung Fisik dengan hasil hitung di gudang, lalu masukkan hasilnya di menu Stok Opname. Satuan sesuai kolom Satuan (satuan dasar barang).'] };
  }

  function sheetNota(list, o) {
    const ow = owner();
    const cols = [{ h: 'No. Nota', w: 17 }, { h: 'Waktu', w: 17, t: 'dt' }, { h: 'Pelanggan', w: 22 }, { h: 'Kasir', w: 11 }, { h: 'Pembayaran', w: 15 }, { h: 'Referensi Bayar', w: 18 },
      { h: 'Jenis Barang', w: 9, t: 'i' }, { h: 'Subtotal Barang', w: 16, t: 'rp', sum: true }, { h: 'Diskon', w: 12, t: 'rp', sum: true }, { h: 'Ongkir', w: 12, t: 'rp', sum: true }, { h: 'Total', w: 16, t: 'rp', sum: true }, { h: 'Uang Diterima', w: 16, t: 'rp' }];
    if (ow) cols.push({ h: 'Harga Beli (Modal Barang)', w: 15, t: 'rp', sum: true }, { h: 'Untung Kotor', w: 15, t: 'rp', sum: true });
    cols.push({ h: 'Status', w: 10 }, { h: 'Keterangan Batal', w: 42 }, { h: 'Status BON', w: 16 }, { h: 'Sisa BON', w: 16, t: 'rp' }, { h: 'Jatuh Tempo BON', w: 17 }, { h: 'Jumlah Cicilan BON', w: 12 });
    const flags = [];
    const rows = list.map(x => {
      const sub = gross(x), hpp = R2(SRB.txHpp(x));
      const r = [x.no, x.t, x.pelanggan, x.kasir, METODE[x.metode] || x.metode, x.ref || '', x.items.length, sub, x.diskon || 0, x.ongkir || 0, x.total, x.bayar];
      if (ow) r.push(hpp, { f: '{Subtotal Barang}-{Diskon}-{Harga Beli (Modal Barang)}', v: R2(sub - (x.diskon || 0) - hpp) });
      r.push(notaStatus(x), x.batal ? x.batal.alasan + ' (oleh ' + x.batal.by + ', ' + SRB.fmtDT(x.batal.t) + ')' : '');
      r.push(x.metode === 'BON' ? SRB.bonStatus(x) : '', x.metode === 'BON' ? SRB.bonBalance(x) : 0, x.metode === 'BON' ? SRB.fmtDate(x.bon.due) : '', x.metode === 'BON' ? x.bon.payments.length : '');
      flags.push(x.batal ? 'void' : ''); return r;
    });
    return { name: 'Nota', title: 'Riwayat Nota', subtitle: subtitle(o && o.label), cols, rows, flags, sumWhere: { col: 'Status', val: 'Sah' }, notes: [NOTE_BATAL], freezeCols: 1 };
  }

  function sheetDetail(list, o) {
    const ow = owner();
    const cols = [{ h: 'No. Nota', w: 17 }, { h: 'Waktu', w: 17, t: 'dt' }, { h: 'Status', w: 10 }, { h: 'Kode', w: 11 }, { h: 'Barang', w: 38 }, { h: 'Kategori', w: 16 }, { h: 'Satuan', w: 9 },
      { h: 'Jumlah', w: 10, t: 'q' }, { h: 'Harga Satuan', w: 15, t: 'rp' }, { h: 'Subtotal', w: 16, t: 'rp', sum: true }];
    if (ow) cols.push({ h: 'Harga Beli', w: 15, t: 'rp' }, { h: 'Untung Baris', w: 15, t: 'rp', sum: true });
    const rows = [], flags = [];
    list.forEach(x => x.items.forEach(l => {
      const p = SRB.P(l[0]), sub = Math.round(l[1] * l[2]);
      const r = [x.no, x.t, notaStatus(x), l[6] || (p ? p.sku : l[0]), l[4] || (p ? p.nama : String(l[0])), l[7] || (p ? p.kategori : ''), l[5] || (p ? p.satuan : ''), l[1], l[2], { f: 'ROUND({Jumlah}*{Harga Satuan},0)', v: sub }];
      if (ow) r.push(l[3], { f: '{Subtotal}-{Jumlah}*{Harga Beli}', v: R2(sub - l[1] * l[3]) });
      rows.push(r); flags.push(x.batal ? 'void' : '');
    }));
    return { name: 'Detail Barang', title: 'Detail Barang per Nota', subtitle: subtitle(o && o.label), cols, rows, flags, sumWhere: { col: 'Status', val: 'Sah' },
      notes: [NOTE_BATAL, 'Untung Baris dihitung sebelum diskon nota; untung setelah diskon ada di sheet Nota.'], freezeCols: 1 };
  }

  function sheetMasuk(list, o) {
    const cols = [{ h: 'Waktu', w: 17, t: 'dt' }, { h: 'Kode', w: 11 }, { h: 'Barang', w: 38 }, { h: 'Kategori', w: 16 }, { h: 'Satuan', w: 9 }, { h: 'Jumlah Masuk', w: 12, t: 'q' }, { h: 'Harga Beli', w: 15, t: 'rp' },
      { h: 'Nilai Masuk', w: 16, t: 'rp', sum: true }, { h: 'Supplier', w: 22 }, { h: 'No. Surat Jalan', w: 16 }, { h: 'Catatan', w: 28 }, { h: 'Dicatat Oleh', w: 12 }, { h: 'Status', w: 12 }, { h: 'Keterangan Batal', w: 42 }];
    const flags = [];
    const rows = list.map(m => {
      const p = SRB.P(m.pid);
      flags.push(m.batal ? 'void' : '');
      return [m.t, p ? p.sku : m.pid, p ? p.nama : String(m.pid), p ? p.kategori : '', p ? p.satuan : '', m.qty, m.hb, { f: 'ROUND({Jumlah Masuk}*{Harga Beli},0)', v: Math.round(m.qty * m.hb) }, m.supplier, m.sj, m.cat, m.by,
        m.batal ? 'DIBATALKAN' : 'Sah', m.batal ? m.batal.alasan + ' (oleh ' + m.batal.by + ', ' + SRB.fmtDT(m.batal.t) + ')' : ''];
    });
    return { name: 'Stok Masuk', title: 'Catatan Stok Masuk', subtitle: subtitle(o && o.label), cols, rows, flags, sumWhere: { col: 'Status', val: 'Sah' }, notes: ['Catatan DIBATALKAN ditandai merah dan tidak dihitung pada baris TOTAL.'], freezeCols: 1 };
  }

  function sheetKoreksi(list, o) {
    const cols = [{ h: 'Waktu', w: 17, t: 'dt' }, { h: 'Kode', w: 11 }, { h: 'Barang', w: 38 }, { h: 'Satuan', w: 9 }, { h: 'Selisih', w: 10, t: 'q' }, { h: 'Alasan', w: 40 }, { h: 'Dicatat Oleh', w: 12 }];
    const rows = list.map(k => { const p = SRB.P(k.pid); return [k.t, p ? p.sku : k.pid, p ? p.nama : String(k.pid), p ? p.satuan : '', k.delta, k.alasan, k.by]; });
    return { name: 'Koreksi Stok', title: 'Koreksi / Opname Stok', subtitle: subtitle(o && o.label), cols, rows, freezeCols: 1 };
  }

  function sheetMutasi(events, o) {
    const cols = [{ h: 'Waktu', w: 17, t: 'dt' }, { h: 'Jenis', w: 15 }, { h: 'Kode', w: 11 }, { h: 'Barang', w: 38 }, { h: 'Satuan', w: 9 }, { h: 'Jumlah (+/−)', w: 12, t: 'q' }, { h: 'Stok Sesudah', w: 12, t: 'q' }, { h: 'Ref.', w: 18 }, { h: 'Keterangan', w: 36 }, { h: 'Dicatat Oleh', w: 12 }];
    const rows = events.map(e => { const p = SRB.P(e.pid); return [e.t, JENIS[e.jenis] || e.jenis, p ? p.sku : e.pid, p ? p.nama : String(e.pid), p ? p.satuan : '', e.qty, e.after, e.ref, e.ket, e.by]; });
    return { name: 'Mutasi Stok', title: 'Mutasi Stok (Masuk & Keluar)', subtitle: subtitle(o && o.label), cols, rows, freezeCols: 1,
      notes: ['Jumlah positif = stok bertambah, negatif = stok berkurang. Satuan tiap barang berbeda, jadi jumlah antar barang tidak dijumlahkan.'] };
  }

  function sheetRekap(list, o) {
    const cols = [{ h: 'Kode', w: 11 }, { h: 'Barang', w: 38 }, { h: 'Kategori', w: 16 }, { h: 'Satuan', w: 9 }, { h: 'Stok Awal', w: 11, t: 'q' }, { h: 'Masuk', w: 11, t: 'q' }, { h: 'Terjual', w: 11, t: 'q' }, { h: 'Koreksi', w: 11, t: 'q' }, { h: 'Stok Akhir', w: 11, t: 'q' }];
    const rows = list.map(r => [r.p.sku, r.p.nama, r.p.kategori, r.p.satuan, R2(r.awal), R2(r.masuk), R2(r.keluar), R2(r.koreksi), { f: '{Stok Awal}+{Masuk}-{Terjual}+{Koreksi}', v: R2(r.p.stok) }]);
    return { name: 'Rekap Stok', title: 'Rekap Stok Masuk vs Terjual per Barang', subtitle: subtitle(o && o.label), cols, rows, freezeCols: 2 };
  }

  function sheetRestok(items, o) {
    const cols = [{ h: 'Kode', w: 11 }, { h: 'Barang', w: 38 }, { h: 'Satuan', w: 9 }, { h: 'Rak Gudang', w: 11 }, { h: 'Stok', w: 10, t: 'q' }, { h: 'Minimum', w: 10, t: 'q' }, { h: 'Terjual 30 Hari', w: 12, t: 'q' },
      { h: 'Jumlah Beli', w: 12, t: 'q' }, { h: 'Harga Beli', w: 15, t: 'rp' }, { h: 'Perkiraan Biaya', w: 17, t: 'rp', sum: true }];
    const rows = items.map(x => [x.p.sku, x.p.nama, x.p.satuan, x.p.rak, x.p.stok, x.p.min, R2(x.s30), x.qty, x.p.harga_beli, { f: 'ROUND({Jumlah Beli}*{Harga Beli},0)', v: Math.round(x.qty * x.p.harga_beli) }]);
    return { name: 'Daftar Belanja', title: 'Daftar Belanja Restok', subtitle: subtitle(o && o.label), cols, rows,
      notes: ['Perkiraan biaya memakai harga beli terakhir; harga supplier bisa berbeda.'] };
  }

  function sheetPenjualan(buckets, o) {
    const cols = [{ h: 'Periode', w: 34 }, { h: 'Jumlah Nota', w: 11, t: 'i', sum: true }, { h: 'Jenis Barang Terjual', w: 14, t: 'i', sum: true }, { h: 'Penjualan', w: 17, t: 'rp', sum: true }, { h: 'Untung Kotor', w: 17, t: 'rp', sum: true },
      { h: 'Rata-rata per Nota', w: 17, t: 'rp' }, { h: 'Margin Laba', w: 13, t: 'p' }];
    const rows = buckets.map(b => [b.sub, b.n, b.baris, Math.round(b.omzet), Math.round(b.laba),
      { f: 'IF({Jumlah Nota}=0,0,{Penjualan}/{Jumlah Nota})', v: b.n ? b.omzet / b.n : 0 }, { f: 'IF({Penjualan}=0,0,{Untung Kotor}/{Penjualan})', v: b.omzet ? b.laba / b.omzet : 0 }]);
    return { name: 'Penjualan', title: 'Laporan Penjualan ' + o.periode, subtitle: subtitle(o.label), cols, rows, notes: ['Penjualan = nilai barang setelah diskon, tanpa ongkir. Nota batal tidak dihitung.'] };
  }

  function sheetKategori(cs, o) {
    const cols = [{ h: 'Peringkat', w: 10, t: 'i' }, { h: 'Kategori', w: 22 }, { h: 'Jumlah Nota', w: 12, t: 'i' }, { h: 'Jenis Barang Terjual', w: 14, t: 'i' }, { h: 'Penjualan', w: 17, t: 'rp', sum: true }, { h: 'Porsi Penjualan', w: 14, t: 'p' }];
    const tot = cs.reduce((a, c) => a + c.omzet, 0);
    const rows = cs.map((c, i) => [i + 1, c.kategori, c.nota, c.baris, Math.round(c.omzet), { f: 'IF(SUM({{Penjualan}})=0,0,{Penjualan}/SUM({{Penjualan}}))', v: tot ? Math.round(c.omzet) / Math.round(tot) : 0 }]);
    return { name: 'Kategori', title: 'Kategori Barang: Sering vs Jarang Dibeli', subtitle: subtitle(o.label), cols, rows, notes: ['Diurutkan dari yang paling sering dibeli (jumlah nota yang memuat kategori tersebut).'] };
  }

  function sheetTerlaris(ps, o) {
    const cols = [{ h: 'Peringkat', w: 10, t: 'i' }, { h: 'Kode', w: 11 }, { h: 'Barang', w: 38 }, { h: 'Kategori', w: 16 }, { h: 'Satuan', w: 9 }, { h: 'Jumlah Nota', w: 12, t: 'i' }, { h: 'Jumlah Terjual', w: 13, t: 'q' }, { h: 'Penjualan', w: 17, t: 'rp', sum: true }, { h: 'Stok Sekarang', w: 12, t: 'q' }];
    const rows = ps.map((s, i) => [i + 1, s.p.sku, s.p.nama, s.p.kategori, s.p.satuan, s.nota, R2(s.qty), Math.round(s.omzet), s.p.stok]);
    return { name: 'Barang', title: 'Peringkat Barang (Paling Laku → Paling Sepi)', subtitle: subtitle(o.label), cols, rows, freezeCols: 3 };
  }

  /* ---------- Unduh ---------- */
  /* ---------- Laporan keuangan (owner): untung rugi, uang masuk dan keluar, pembelian, retur, jurnal, neraca saldo ---------- */
  function sheetsKeuangan(k, o) {
    const rpCols = [{ h: 'Keterangan', w: 52 }, { h: 'Jumlah', w: 18, t: 'rp' }], sub = subtitle(o.label);
    const lr = [['Penjualan barang', k.penjualan], ['Retur penjualan (dikurangkan)', -k.retur], ['Penjualan bersih', k.penjualanBersih], ['Harga beli barang terjual (dikurangkan)', -k.hpp], ['Untung kotor', k.labaKotor],
      ['Pendapatan ongkir', k.ongkir], ['Biaya operasional / uang toko keluar (dikurangkan)', -k.biaya]];
    if (k.selisih) lr.push(['Selisih stok dari koreksi (dikurangkan)', -k.selisih]);
    lr.push([k.labaBersih >= 0 ? 'Untung bersih' : 'Rugi bersih', k.labaBersih]);
    const m = k.kas.masuk;
    const ak = [['Penjualan tunai', m.tunai], ['Penjualan transfer', m.transfer], ['Penjualan QRIS', m.qris], ['Cicilan BON diterima', m.cicilan], ['Deposit dari owner', m.lain], ['Pinjaman dikembalikan', m.pinjamanKembali || 0], ['Total uang masuk', k.kas.kasMasuk],
      ['Pengembalian dana retur', -k.kas.refund], ['Biaya toko', -k.kas.biaya], ['Diambil owner untuk pribadi', -(k.kas.prive || 0)], ['Pinjaman diberikan', -(k.kas.pinjaman || 0)], ['Total uang keluar', -k.kas.kasKeluar], ['Uang bertambah / (berkurang)', k.kas.bersih]];
    const beli = SRB.pembelianDetail(o.from, o.to), ret = SRB.returDetail(o.from, o.to);
    const jr = []; k.jurnal.forEach(j => j.lines.forEach((l, i) => jr.push([j.t, i ? '' : j.ket, l[0], SRB.AKUN[l[0]][0], l[1] || null, l[2] || null])));
    return [
      { name: 'Untung Rugi', title: 'Untung Rugi', subtitle: sub, cols: rpCols, rows: lr, notes: ['Penjualan BON diakui saat nota dibuat. Ambil pribadi dan pinjaman tidak mengurangi untung. Selisih stok dinilai dengan harga beli saat ini (perkiraan).'] },
      { name: 'Uang Masuk-Keluar', title: 'Uang Masuk-Keluar', subtitle: sub, cols: rpCols, rows: ak, notes: ['Pembayaran ke supplier belum dicatat sistem, sehingga belum masuk uang masuk dan keluar.'] },
      { name: 'Pembelian', title: 'Rincian Pembelian (Barang Masuk)', subtitle: sub,
        cols: [{ h: 'Tanggal', w: 12, t: 'd' }, { h: 'Barang', w: 38 }, { h: 'Supplier', w: 22 }, { h: 'No. Surat Jalan', w: 16 }, { h: 'Jumlah', w: 10, t: 'q' }, { h: 'Satuan', w: 9 }, { h: 'Harga Beli', w: 15, t: 'rp' }, { h: 'Nilai', w: 17, t: 'rp', sum: true }],
        rows: beli.map(b => [b.t, b.nama, b.supplier || '', b.sj || '', b.qty, b.satuan, b.hb, b.nilai]) },
      { name: 'Retur', title: 'Rincian Retur Penjualan', subtitle: sub,
        cols: [{ h: 'Waktu', w: 17, t: 'dt' }, { h: 'No. Nota', w: 20 }, { h: 'Pelanggan', w: 22 }, { h: 'Barang', w: 44 }, { h: 'Alasan', w: 28 }, { h: 'Dana Kembali', w: 16, t: 'rp', sum: true }, { h: 'Modal ke Stok', w: 16, t: 'rp', sum: true }, { h: 'Modal Rusak', w: 16, t: 'rp', sum: true }],
        rows: ret.map(r => [r.t, r.no, r.pelanggan, r.barang.map(b => b.nama + ' x' + b.qty + (b.kondisi === 'good' ? '' : ' (rusak)')).join('; '), r.alasan, r.amount, r.baik, r.rusak]) },
      { name: 'Jurnal Umum', title: 'Jurnal Umum (ringkasan per hari)', subtitle: sub,
        cols: [{ h: 'Tanggal', w: 12, t: 'd' }, { h: 'Keterangan', w: 46 }, { h: 'Kode', w: 9 }, { h: 'Akun', w: 36 }, { h: 'Debit', w: 17, t: 'rp', sum: true }, { h: 'Kredit', w: 17, t: 'rp', sum: true }], rows: jr },
      { name: 'Neraca Saldo', title: 'Neraca Saldo (mutasi periode)', subtitle: sub,
        cols: [{ h: 'Kode', w: 9 }, { h: 'Akun', w: 40 }, { h: 'Debit', w: 17, t: 'rp', sum: true }, { h: 'Kredit', w: 17, t: 'rp', sum: true }], rows: k.mutasi.map(x => [x.akun, SRB.AKUN[x.akun][0], x.debit || null, x.kredit || null]) }
    ];
  }
  async function download(filename, sheets) {
    const m = SRB.muat; if (m) m.tampil('Menyiapkan Excel…', 700); else SRB.toast('Menyiapkan file Excel…');
    await new Promise(r => setTimeout(r, m ? 450 : 40));   // beri waktu putaran tampil sebelum proses berat
    try { await X.save(filename, sheets); if (m) m.selesai(true, 'Excel siap'); SRB.toast('Excel diunduh: ' + filename, 'ok'); }
    catch (e) { if (m) m.selesai(false); console.error(e); SRB.toast('Gagal membuat file Excel: ' + (e && e.message || e), 'err'); }
  }
  const empty = (n, what) => { if (!n) { SRB.toast('Tidak ada ' + what + ' untuk diunduh', 'err'); return true; } return false; };

  function sheetBon(list, o) {
    const cols = [{ h: 'No. Nota', w: 18, a: 'center' }, { h: 'Pelanggan', w: 24 }, { h: 'No. HP', w: 16, a: 'center' }, { h: 'Jatuh Tempo', w: 14, t: 'd' }, { h: 'Total', w: 17, t: 'rp', sum: true }, { h: 'Dibayar', w: 17, t: 'rp', sum: true }, { h: 'Sisa', w: 17, t: 'rp', sum: true }, { h: 'Jumlah Pembayaran', w: 14, t: 'i', a: 'center' }, { h: 'Status', w: 16, a: 'center' }];
    const rows = list.map(x => [x.no, x.pelanggan, x.bon.telepon || '', x.bon.due, x.total, SRB.bonPaid(x), SRB.bonBalance(x), x.bon.payments.length, SRB.bonStatus(x)]);
    return { name: 'Daftar BON', title: 'Daftar BON Pelanggan', subtitle: subtitle(o && o.label), cols, rows };
  }
  function sheetKas(list) {
    const cols = [{ h: 'ID', w: 14, a: 'center' }, { h: 'Waktu', w: 18, t: 'dt' }, { h: 'Petugas', w: 14, a: 'center' }, { h: 'Kategori', w: 22 }, { h: 'Jenis', w: 12 }, { h: 'Metode', w: 14, a: 'center' }, { h: 'Nominal', w: 17, t: 'rp' }, { h: 'Keterangan', w: 36 }, { h: 'Referensi', w: 22 }];
    const rows = list.map(c => [String(c.id), c.t, c.by, SRB.cashLabel(c), c.type === 'in' ? 'Masuk' : c.type === 'out' ? 'Keluar' : c.type, SRB.metodeLabel(c.method), c.amount, c.note || '', c.ref || '']);
    return { name: 'Uang Toko', title: 'Riwayat Uang Toko', subtitle: subtitle(), cols, rows };
  }
  function sheetJejak(audit) {
    const cols = [{ h: 'Waktu', w: 18, t: 'dt' }, { h: 'Petugas', w: 14, a: 'center' }, { h: 'Tindakan', w: 24 }, { h: 'Referensi', w: 22 }, { h: 'Sebelum', w: 44 }, { h: 'Sesudah', w: 44 }];
    const rows = audit.flatMap(a => a.changes.map(c => [a.t, a.by, c.jenis, c.ref == null ? '' : String(c.ref), JSON.stringify(c.before || {}), JSON.stringify(c.after || {})]));
    return { name: 'Riwayat Perubahan', title: 'Riwayat Perubahan', subtitle: subtitle(), cols, rows };
  }

  SRB.excel = {
    sheets: { opname: sheetOpname, produk: sheetProduk, nota: sheetNota, detail: sheetDetail, masuk: sheetMasuk, koreksi: sheetKoreksi, mutasi: sheetMutasi, rekap: sheetRekap, restok: sheetRestok, penjualan: sheetPenjualan, kategori: sheetKategori, terlaris: sheetTerlaris },
    download,

    bon(list, o) { return download('daftar-bon-tb-srb-' + stamp() + '.xlsx', [sheetBon(list, o)]); },
    kas(list) { return download('riwayat-uang-toko-tb-srb-' + stamp() + '.xlsx', [sheetKas(list)]); },
    jejak(audit) { return download('riwayat-perubahan-tb-srb-' + stamp() + '.xlsx', [sheetJejak(audit)]); },
    produk(list, o) { return download('katalog-barang-tb-srb-' + stamp() + '.xlsx', [sheetProduk(list, o)]); },
    nota(list, o) { return download('riwayat-nota-tb-srb-' + stamp() + '.xlsx', [sheetNota(list, o), sheetDetail(list, o)]); },
    /* groups: [{ kategori, entries:[{p, w}] }] -> satu sheet per kategori */
    opname(groups, o) { groups = groups.filter(g => g.entries.length); if (empty(groups.length, 'barang')) return; const used = new Set();
      const sheets = groups.map(g => { let nm = String(g.kategori || 'Lainnya').replace(/[\\/?*[\]:]/g, ' ').slice(0, 31), n = 2; while (used.has(nm.toLowerCase())) nm = nm.slice(0, 28) + ' ' + n++; used.add(nm.toLowerCase());
        return sheetOpname(g.entries, { name: nm, title: 'Lembar Stok Opname · ' + (g.kategori || 'Lainnya'), label: o && o.label }); });
      return download('lembar-stok-opname-tb-srb-' + stamp() + '.xlsx', sheets); },
    mutasi(events, o) { return download('mutasi-stok-tb-srb-' + stamp() + '.xlsx', [sheetMutasi(events, o)]); },
    rekap(list, o) { return download('rekap-stok-tb-srb-' + stamp() + '.xlsx', [sheetRekap(list, o)]); },
    restok(items, o) { if (empty(items.length, 'barang')) return; return download('daftar-belanja-tb-srb-' + stamp() + '.xlsx', [sheetRestok(items, o)]); },
    laporan(o) {
      const sheets = [sheetPenjualan(o.buckets, o), sheetKategori(SRB.categoryStats(o.from, o.to), { label: o.katLabel }), sheetTerlaris(SRB.productStats(o.from, o.to), { label: o.katLabel })];
      return download('laporan-penjualan-' + o.periode.toLowerCase() + '-tb-srb-' + stamp() + '.xlsx', sheets);
    },

    keuangan(k, o) { if (!owner()) { SRB.toast('Hanya owner yang boleh mengunduh laporan keuangan', 'err'); return; } return download('laporan-keuangan-tb-srb-' + stamp() + '.xlsx', sheetsKeuangan(k, o)); },

    /* Seluruh data toko dalam satu file (urut waktu lama → baru). Hanya owner. */
    semua() {
      if (!owner()) { SRB.toast('Hanya owner yang boleh mengunduh seluruh data', 'err'); return; }
      const db = SRB.db.get(), st = SRB.settings(), tx = db.tx, valid = tx.filter(SRB.counted);
      const baris = tx.reduce((a, x) => a + x.items.length, 0);
      const n0 = new Date(tx.length ? tx[0].t : Date.now()), n1 = new Date(), months = Math.max(1, (n1.getFullYear() - n0.getFullYear()) * 12 + n1.getMonth() - n0.getMonth() + 1);
      const info = {
        name: 'Info', title: 'Data ' + st.toko.nama, subtitle: subtitle(),
        cols: [{ h: 'Keterangan', w: 30 }, { h: 'Isi', w: 78 }],
        rows: [
          ['Toko', st.toko.nama + ' · ' + st.toko.subjudul], ['Gudang', st.toko.gudang], ['Alamat', st.toko.alamat || ''], ['Telepon', st.toko.telp || ''],
          ['Diunduh', SRB.fmtDT(Date.now()) + ' oleh ' + ((SRB.session() || {}).username || '-')],
          ['Rentang nota', tx.length ? SRB.fmtDate(tx[0].t) + ' s/d ' + SRB.fmtDate(tx[tx.length - 1].t) : 'Belum ada nota'],
          ['Jumlah barang (katalog)', db.products.length + ' (' + db.products.filter(p => p.aktif === false).length + ' nonaktif)'],
          ['Jumlah nota', valid.length + ' diakui, ' + tx.filter(x => x.batal).length + ' batal, ' + tx.filter(x => !x.batal && !SRB.counted(x)).length + ' menunggu bayar'], ['Jenis barang terjual (dihitung per nota)', baris],
          ['Catatan stok masuk', db.masuk.length], ['Catatan koreksi stok', db.koreksi.length],
          ['', ''], ['Sheet', 'Info · Barang · Nota · Detail Barang · Stok Masuk · Koreksi Stok · Penjualan Bulanan'],
          ['Catatan 1', 'Nota batal tetap dicantumkan (merah) dan tidak dihitung pada baris TOTAL.'],
          ['Catatan 2', 'Akun dan password tidak disertakan dalam file ini.'],
          ['Catatan 3', 'File ini untuk arsip dan analisis di Excel. Untuk memulihkan data ke aplikasi, gunakan "Unduh cadangan (JSON)".']
        ]
      };
      const sheets = [info, sheetProduk(db.products, { owner: true, title: 'Katalog Barang (semua, termasuk nonaktif)' }), sheetNota(tx), sheetDetail(tx), sheetMasuk(db.masuk), sheetKoreksi(db.koreksi),
        sheetPenjualan(SRB.series('bulanan', months), { periode: 'Bulanan', label: 'seluruh data' })];
      sheets[sheets.length - 1].name = 'Penjualan Bulanan';
      return download('data-lengkap-tb-srb-' + stamp() + '.xlsx', sheets);
    }
  };
})(window);
