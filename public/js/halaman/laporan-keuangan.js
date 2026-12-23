/* TB SRB - laporan-keuangan.js : tampilan Keuangan, Pembelian & Retur, Jurnal & Neraca Saldo */
(function () {
  'use strict';
  if (!SRB.ok) return;
  const $ = id => document.getElementById(id), rp = SRB.rp, esc = SRB.esc;
  let view = ['keuangan', 'beli', 'jurnal'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'penjualan', rentang = 'bulan', dari = '', sampai = '';   // laporan.html#keuangan membuka tab langsung
  const RENTANG = [['hari', 'Hari ini'], ['7', '7 hari terakhir'], ['bulan', 'Bulan ini'], ['lalu', 'Bulan lalu'], ['tahun', 'Tahun ini'], ['semua', 'Semua data'], ['pilih', 'Pilih tanggal…']];

  function rentangWaktu() {
    const now = Date.now(), today = SRB.startOfDay(now), end = SRB.addDays(today, 1);
    if (rentang === 'hari') return [today, end, 'Hari ini, ' + SRB.fmtDate(today)];
    if (rentang === '7') return [SRB.addDays(today, -6), end, '7 hari terakhir'];
    if (rentang === 'bulan') return [SRB.startOfMonth(now), end, SRB.BLN_PANJANG[new Date(now).getMonth()] + ' ' + new Date(now).getFullYear()];
    if (rentang === 'lalu') { const s = SRB.addMonths(SRB.startOfMonth(now), -1), x = new Date(s); return [s, SRB.startOfMonth(now), SRB.BLN_PANJANG[x.getMonth()] + ' ' + x.getFullYear()]; }
    if (rentang === 'tahun') return [SRB.startOfYear(now), end, 'Tahun ' + new Date(now).getFullYear()];
    if (rentang === 'pilih' && dari && sampai) { const a = SRB.parseDate(dari), b = SRB.addDays(SRB.parseDate(sampai), 1); return [a, Math.max(a + 1, b), SRB.fmtDate(a) + ' – ' + SRB.fmtDate(b - 1)]; }
    return [0, end, 'Semua data'];
  }
  /* Ringkasan: satu angka utama, lalu angka pendukungnya. */
  const ringkas = (judul, nilai, ket, tone, lain) => '<section class="card lap-ring"><div class="lap-u"><span>' + judul + '</span><b class="num"' + (tone ? ' style="color:var(--' + tone + ')"' : '') + '>' + nilai + '</b><small>' + ket + '</small></div>' +
    lain.map(x => '<div class="lap-r"><span>' + x[0] + '</span><b class="num"' + (x[3] ? ' style="color:var(--' + x[3] + ')"' : '') + '>' + x[1] + '</b><small>' + x[2] + '</small></div>').join('') + '</section>';
  const baris = (nama, nilai, o) => { o = o || {}; return '<tr class="' + (o.tebal ? 'lap-tb' : o.indent ? 'lap-in' : '') + '"><td><span>' + esc(nama) + '</span>' + (o.ket ? '<small class="mut">' + esc(o.ket) + '</small>' : '') + '</td><td class="r num">' + (o.minus && nilai ? '(' + rp(nilai) + ')' : rp(nilai)) + '</td></tr>'; };
  const tabel = (cls, head, rows, empty) => '<div class="tbl-wrap"><table class="lap-t ' + cls + '"><thead><tr>' + head + '</tr></thead>' + (/^<tbody/.test(rows) ? rows : '<tbody>' + (rows || '<tr><td colspan="9" class="empty">' + empty + '</td></tr>') + '</tbody>') + '</table></div>';

  function keuangan(k, label) {
    const pos = SRB.posisiKeuangan(), untung = k.labaBersih >= 0, m = k.kas.masuk;
    const lr = baris('Penjualan barang', k.penjualan) + baris('Retur penjualan', k.retur, { minus: true, indent: 1, ket: 'Uang yang dikembalikan ke pelanggan' }) + baris('Penjualan bersih', k.penjualanBersih, { tebal: 1 }) +
      baris('Harga beli barang terjual', k.hpp, { minus: true, ket: 'Harga beli barang yang laku, sudah dikurangi barang retur kondisi baik' }) + baris('Untung kotor', k.labaKotor, { tebal: 1 }) +
      baris('Pendapatan ongkir', k.ongkir, { indent: 1 }) + baris('Biaya operasional (uang toko keluar)', k.biaya, { minus: true, indent: 1, ket: 'Bensin, belanja kebutuhan toko, dan pengeluaran lain dari laci' }) +
      (k.selisih ? baris('Selisih stok (koreksi stok)', k.selisih, { minus: true, indent: 1, ket: 'Perkiraan, dinilai dengan harga beli sekarang' }) : '') + baris(untung ? 'Untung bersih' : 'Rugi bersih', k.labaBersih, { tebal: 1 });
    const ak = baris('Penjualan tunai', m.tunai, { indent: 1 }) + baris('Penjualan transfer', m.transfer, { indent: 1 }) + baris('Penjualan QRIS', m.qris, { indent: 1 }) + baris('Cicilan BON diterima', m.cicilan, { indent: 1 }) + baris('Deposit dari owner', m.lain, { indent: 1 }) + (m.pinjamanKembali ? baris('Pinjaman dikembalikan', m.pinjamanKembali, { indent: 1 }) : '') + baris('Total uang masuk', k.kas.kasMasuk, { tebal: 1 }) +
      baris('Pengembalian dana retur', k.kas.refund, { minus: true, indent: 1 }) + baris('Biaya toko (bensin, listrik, dll.)', k.kas.biaya, { minus: true, indent: 1 }) + (k.kas.bayarSupplier ? baris('Bayar supplier', k.kas.bayarSupplier, { minus: true, indent: 1, ket: 'Pembayaran tagihan, DP, dan setoran titip jual' }) : '') + (k.kas.prive ? baris('Diambil owner untuk pribadi', k.kas.prive, { minus: true, indent: 1, ket: 'Bukan biaya toko, jadi tidak mengurangi untung' }) : '') + (k.kas.pinjaman ? baris('Pinjaman diberikan', k.kas.pinjaman, { minus: true, indent: 1, ket: 'Uang yang harus dikembalikan, bukan biaya' }) : '') + baris('Total uang keluar', k.kas.kasKeluar, { tebal: 1, minus: 1 }) + baris('Uang bertambah / (berkurang)', k.kas.bersih, { tebal: 1 });
    return ringkas(untung ? 'Untung bersih' : 'Rugi bersih', rp(k.labaBersih), esc(label) + ' · setelah semua pengeluaran', untung ? 'green' : 'red', [
      ['Penjualan bersih', rp(k.penjualanBersih), SRB.num(k.nota) + ' nota, sudah dikurangi retur'], ['Untung kotor', rp(k.labaKotor), 'Dikurangi harga beli barang'], ['Pengeluaran toko', rp(k.biaya), 'Uang keluar dari laci']]) +
      '<section class="card lap-hpsaja"><div class="card-h"><h2>Uang masuk menurut cara bayar</h2></div>' + SRB.lingkar([['Tunai', m.tunai], ['Transfer', m.transfer], ['QRIS', m.qris], ['Cicilan BON', m.cicilan]]) + '</section>' +
      '<div class="grid g2"><section class="card"><div class="card-h"><h2>Untung Rugi</h2><span class="sub">' + esc(label) + '</span></div>' + tabel('lap-lr', '<th>Keterangan</th><th class="r">Jumlah</th>', lr) + '</section>' +
      '<section class="card"><div class="card-h"><h2>Uang Masuk-Keluar</h2><span class="sub">Uang yang benar-benar masuk dan keluar</span></div>' + tabel('lap-lr', '<th>Keterangan</th><th class="r">Jumlah</th>', ak) + '</section></div>' +
      '<section class="card lap-posisi" style="margin-top:14px"><div class="card-h"><h2>Posisi saat ini</h2><span class="sub">Keadaan hari ini, tidak mengikuti rentang tanggal</span></div><div class="lap-pos">' +
      [['Nilai barang di gudang', pos.persediaan, 'Stok × harga beli'], ['Tagihan BON belum dibayar', pos.piutang, 'Uang yang masih ditagih ke pelanggan'], ['Kasbon karyawan belum lunas', pos.kasbon, 'Dipotong dari gaji'], ['Utang ke supplier', pos.utangSupplier, 'Tagihan dan titip jual yang belum dibayar', 'red'], ['Transfer / QRIS belum dikonfirmasi', pos.belumDikonfirmasi, 'Belum dihitung sebagai penjualan']].map(x => '<div><span>' + x[0] + '</span><b class="num"' + (x[3] && x[1] ? ' style="color:var(--' + x[3] + ')"' : '') + '>' + rp(x[1]) + '</b><small>' + x[2] + '</small></div>').join('') + '</div></section>' +
      '<div class="note" style="margin-top:14px"><b>Neraca sederhana (perkiraan):</b> barang + tagihan BON + kasbon = ' + rp(pos.aset) + '; dikurangi utang supplier ' + rp(pos.utangSupplier) + ' = kekayaan bersih di luar kas/bank <b>' + rp(pos.bersihPerkiraan) + '</b>. Saldo kas dan bank belum ikut dihitung.</div>' +
      '<div class="note" style="margin-top:14px">Penjualan BON diakui saat nota dibuat (menjadi tagihan); cicilan hanya muncul di Uang Masuk-Keluar. Pembelian barang tidak mengurangi untung, karena baru menjadi biaya saat barangnya laku (harga beli). Pembayaran ke supplier yang dicatat dari menu Supplier ikut masuk Uang Masuk-Keluar; pembayaran lama tanpa sumber dana tidak dihitung. Uang yang diambil owner dan pinjaman dicatat terpisah dari biaya, sehingga tidak mengurangi untung.</div>';
  }

  function beli(k, label, from, to) {
    const det = SRB.pembelianDetail(from, to), ret = SRB.returDetail(from, to);
    const sup = k.pembelianPerSupplier.map(s => '<tr><td><b>' + esc(s.supplier) + '</b></td><td class="r num">' + SRB.num(s.baris) + '<span class="lap-hp"> barang masuk</span></td><td class="r num">' + rp(s.nilai) + '</td></tr>').join('');
    const rows = det.map(m => '<tr><td>' + SRB.fmtDate(m.t) + '</td><td><b>' + esc(m.nama) + '</b>' + (m.sj ? '<small class="mut" style="display:block">SJ ' + esc(m.sj) + '</small>' : '') + '</td><td>' + esc(m.supplier || '-') + '</td><td class="r num">' + SRB.num(m.qty) + ' ' + esc(m.satuan) + '<span class="lap-hp"> × ' + rp(m.hb) + '</span></td><td class="r num">' + rp(m.hb) + '</td><td class="r num">' + rp(m.nilai) + '</td></tr>').join('');
    const rr = ret.map(r => '<tr><td>' + SRB.fmtDT(r.t) + '</td><td><b>' + esc(r.no) + '</b><small class="mut" style="display:block">' + esc(r.pelanggan) + '</small></td><td>' + r.barang.map(b => esc(b.nama) + ' ×' + SRB.num(b.qty) + (b.kondisi === 'good' ? '' : ' (rusak)')).join('<br>') + '</td><td>' + esc(r.alasan) + '</td><td class="r num">' + rp(r.amount) + '</td><td class="r num">' + rp(r.baik) + '</td><td class="r num">' + rp(r.rusak) + '</td></tr>').join('');
    const nilaiBaik = ret.reduce((a, r) => a + r.baik, 0), nilaiRusak = ret.reduce((a, r) => a + r.rusak, 0);
    return ringkas('Pembelian barang', rp(k.pembelian), esc(label) + ' · ' + SRB.num(k.pembelianBaris) + ' barang masuk', '', [
      ['Dana retur dikembalikan', rp(k.retur), SRB.num(ret.length) + ' retur'], ['Retur kembali ke stok', rp(nilaiBaik), 'Harga beli barang kondisi baik'], ['Retur rusak', rp(nilaiRusak), 'Menjadi kerugian toko', nilaiRusak ? 'red' : '']]) +
      '<section class="card mb"><div class="card-h"><h2>Pembelian per supplier</h2></div>' + tabel('lap-sup', '<th>Supplier</th><th class="r">Barang masuk</th><th class="r">Nilai pembelian</th>', sup, 'Belum ada barang masuk pada periode ini.') + '</section>' +
      '<section class="card mb"><div class="card-h"><h2>Rincian pembelian (barang masuk)</h2><span class="sub">Hanya yang sudah disetujui owner dan tidak dibatalkan</span></div>' + tabel('lap-beli', '<th>Tanggal</th><th>Barang</th><th>Supplier</th><th class="r">Jumlah</th><th class="r">Harga beli</th><th class="r">Nilai</th>', rows, 'Belum ada barang masuk pada periode ini.') + '</section>' +
      '<section class="card"><div class="card-h"><h2>Rincian retur</h2></div>' + tabel('lap-ret', '<th>Tanggal</th><th>Nota</th><th>Barang</th><th>Alasan</th><th class="r">Dana kembali</th><th class="r">Modal ke stok</th><th class="r">Modal rusak</th>', rr, 'Belum ada retur pada periode ini.') + '</section>';
  }

  function jurnal(k, label) {
    const tot = k.mutasi.reduce((a, m) => { a.d += m.debit; a.k += m.kredit; return a; }, { d: 0, k: 0 });
    const ns = k.mutasi.length ? k.mutasi.map(m => '<tr><td>' + m.akun + '</td><td>' + esc(SRB.AKUN[m.akun][0]) + '</td><td class="r num">' + (m.debit ? rp(m.debit) : '–') + '</td><td class="r num">' + (m.kredit ? rp(m.kredit) : '–') + '</td></tr>').join('') +
      '<tr class="lap-tb"><td colspan="2">Total</td><td class="r num">' + rp(tot.d) + '</td><td class="r num">' + rp(tot.k) + '</td></tr>' : '';
    const jr = k.jurnal.map(e => '<tbody class="lap-j">' + e.lines.map((l, i) => '<tr>' + (i ? '<td></td><td></td>' : '<td>' + SRB.fmtDate(e.t) + '</td><td>' + esc(e.ket) + '</td>') + '<td' + (l[2] && !l[1] ? ' class="lap-kr"' : '') + '>' + esc(SRB.AKUN[l[0]][0]) + ' <small class="mut">' + l[0] + '</small></td><td class="r num">' + (l[1] ? rp(l[1]) : '') + '</td><td class="r num">' + (l[2] ? rp(l[2]) : '') + '</td></tr>').join('') + '</tbody>').join('');
    return '<div class="note" style="margin-bottom:14px">Jurnal dibuat otomatis dari nota, barang masuk, retur, dan uang toko. Setiap catatan mencatat dua sisi, <b>Debit</b> (kiri) dan <b>Kredit</b> (kanan), yang jumlahnya selalu sama. ' + (Math.abs(tot.d - tot.k) < 1 ? '<b>Seimbang: total debit sama dengan total kredit.</b>' : '<b>Tidak seimbang, periksa data.</b>') + '</div>' +
      '<section class="card mb"><div class="card-h"><h2>Neraca Saldo</h2><span class="sub">' + esc(label) + '</span>' + (Math.abs(tot.d - tot.k) < 1 ? '<span class="badge green">Seimbang</span>' : '<span class="badge red">Tidak seimbang</span>') + '</div>' + tabel('lap-ns', '<th>Kode</th><th>Akun</th><th class="r">Debit</th><th class="r">Kredit</th>', ns, 'Belum ada transaksi.') + '</section>' +
      '<section class="card"><div class="card-h"><h2>Jurnal Umum</h2><span class="sub">Ringkasan per hari</span></div>' + tabel('lap-jr', '<th>Tanggal</th><th>Keterangan</th><th>Akun</th><th class="r">Debit</th><th class="r">Kredit</th>', jr, 'Belum ada transaksi.') + '</section>';
  }

  function render() {
    const host = $('v-keuangan');
    $('views').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === view));
    $('v-penjualan').hidden = view !== 'penjualan'; host.hidden = view === 'penjualan';
    if (view === 'penjualan') return;
    const w = rentangWaktu(), from = w[0], to = w[1], label = w[2], k = SRB.keuangan(from, to);
    const bar = '<div class="card mb lap-saring"><div class="card-h"><select id="kr-rentang" aria-label="Rentang waktu laporan" style="width:auto">' + RENTANG.map(r => '<option value="' + r[0] + '"' + (r[0] === rentang ? ' selected' : '') + '>' + r[1] + '</option>').join('') + '</select>' +
      (rentang === 'pilih' ? '<input type="date" id="kr-dari" value="' + dari + '" aria-label="Dari tanggal" style="width:auto"> <span class="mut">s/d</span> <input type="date" id="kr-sampai" value="' + sampai + '" aria-label="Sampai tanggal" style="width:auto">' : '') +
      '<span class="sub">' + esc(label) + '</span><div class="grow"></div><button class="btn sm green" id="kr-xlsx" type="button" data-tip="Satu file Excel: Untung Rugi, Uang Masuk-Keluar, Pembelian, Retur, Jurnal Umum, Neraca Saldo"><span data-ic="download" data-s="15"></span> Unduh Excel</button> <button class="btn sm" id="kr-cetak" type="button">Cetak</button></div></div>';
    host.innerHTML = bar + (view === 'keuangan' ? keuangan(k, label) : view === 'beli' ? beli(k, label, from, to) : jurnal(k, label));
    if (SRB.icons) SRB.icons(host);
    if (SRB.scrollRegions) SRB.scrollRegions(host);
    const lagi = (q, unit, n) => { const t = host.querySelector(q); if (t) SRB.lapLagi(t.closest('.tbl-wrap'), q + rentang, [...t.querySelectorAll(unit)], n, n); };
    lagi('.lap-beli', 'tbody > tr', 10); lagi('.lap-ret', 'tbody > tr', 10); lagi('.lap-jr', '.lap-j', 10);
  }
  document.addEventListener('change', e => {
    if (e.target.id === 'kr-rentang') { rentang = e.target.value; render(); }
    else if (e.target.id === 'kr-dari' || e.target.id === 'kr-sampai') { dari = ($('kr-dari') || {}).value || ''; sampai = ($('kr-sampai') || {}).value || ''; if (dari && sampai) render(); }
  });
  document.addEventListener('click', e => {
    if (e.target.closest('#kr-cetak')) window.print();
    if (e.target.closest('#kr-xlsx')) { const w = rentangWaktu(); SRB.excel.keuangan(SRB.keuangan(w[0], w[1]), { label: w[2], from: w[0], to: w[1] }); }
  });
  $('views').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; view = b.dataset.v; render(); });
  window.addEventListener('hashchange', () => { const v = location.hash.slice(1); view = ['keuangan', 'beli', 'jurnal'].includes(v) ? v : 'penjualan'; render(); });
  window.addEventListener('srb:update', () => { if (view !== 'penjualan') render(); });
  render();
})();
