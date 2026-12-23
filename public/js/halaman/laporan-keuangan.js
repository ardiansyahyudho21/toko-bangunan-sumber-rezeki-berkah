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
  const kartu = (judul, nilai, ket, tone) => '<div class="card"><div class="card-b"><div class="sm-t mut">' + judul + '</div><b class="num" style="font-size:22px;' + (tone ? 'color:var(--' + tone + ')' : '') + '">' + nilai + '</b><div class="sm-t mut" style="margin-top:4px">' + ket + '</div></div></div>';
  const baris = (nama, nilai, o) => { o = o || {}; return '<tr' + (o.tebal ? ' style="font-weight:700"' : '') + '><td style="padding-left:' + (o.indent ? 28 : 12) + 'px">' + esc(nama) + (o.ket ? '<small class="mut" style="display:block;font-weight:400">' + esc(o.ket) + '</small>' : '') + '</td><td class="r num">' + (o.minus && nilai ? '(' + rp(nilai) + ')' : rp(nilai)) + '</td></tr>'; };
  const tabel = (head, rows, empty) => '<div class="tbl-wrap"><table><thead><tr>' + head + '</tr></thead><tbody>' + (rows || '<tr><td colspan="9" class="empty">' + empty + '</td></tr>') + '</tbody></table></div>';
  const grid = '<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin-bottom:14px">';

  function keuangan(k, label) {
    const pos = SRB.posisiKeuangan(), untung = k.labaBersih >= 0, m = k.kas.masuk;
    const lr = baris('Penjualan barang', k.penjualan) + baris('Retur penjualan', k.retur, { minus: true, indent: 1, ket: 'Uang yang dikembalikan ke pelanggan' }) + baris('Penjualan bersih', k.penjualanBersih, { tebal: 1 }) +
      baris('Harga beli barang terjual', k.hpp, { minus: true, ket: 'Harga beli barang yang laku, sudah dikurangi barang retur kondisi baik' }) + baris('Untung kotor', k.labaKotor, { tebal: 1 }) +
      baris('Pendapatan ongkir', k.ongkir, { indent: 1 }) + baris('Biaya operasional (uang toko keluar)', k.biaya, { minus: true, indent: 1, ket: 'Bensin, belanja kebutuhan toko, dan pengeluaran lain dari laci' }) +
      (k.selisih ? baris('Selisih stok (koreksi stok)', k.selisih, { minus: true, indent: 1, ket: 'Perkiraan, dinilai dengan harga beli sekarang' }) : '') + baris(untung ? 'Untung bersih' : 'Rugi bersih', k.labaBersih, { tebal: 1 });
    const ak = baris('Penjualan tunai', m.tunai, { indent: 1 }) + baris('Penjualan transfer', m.transfer, { indent: 1 }) + baris('Penjualan QRIS', m.qris, { indent: 1 }) + baris('Cicilan BON diterima', m.cicilan, { indent: 1 }) + baris('Deposit dari owner', m.lain, { indent: 1 }) + (m.pinjamanKembali ? baris('Pinjaman dikembalikan', m.pinjamanKembali, { indent: 1 }) : '') + baris('Total uang masuk', k.kas.kasMasuk, { tebal: 1 }) +
      baris('Pengembalian dana retur', k.kas.refund, { minus: true, indent: 1 }) + baris('Biaya toko (bensin, listrik, dll.)', k.kas.biaya, { minus: true, indent: 1 }) + (k.kas.bayarSupplier ? baris('Bayar supplier', k.kas.bayarSupplier, { minus: true, indent: 1, ket: 'Pembayaran tagihan, DP, dan setoran titip jual' }) : '') + (k.kas.prive ? baris('Diambil owner untuk pribadi', k.kas.prive, { minus: true, indent: 1, ket: 'Bukan biaya toko, jadi tidak mengurangi untung' }) : '') + (k.kas.pinjaman ? baris('Pinjaman diberikan', k.kas.pinjaman, { minus: true, indent: 1, ket: 'Uang yang harus dikembalikan, bukan biaya' }) : '') + baris('Total uang keluar', k.kas.kasKeluar, { tebal: 1, minus: 1 }) + baris('Uang bertambah / (berkurang)', k.kas.bersih, { tebal: 1 });
    return grid + kartu('Penjualan bersih', rp(k.penjualanBersih), SRB.num(k.nota) + ' nota · sudah dikurangi retur') + kartu('Untung kotor', rp(k.labaKotor), 'Penjualan bersih dikurangi harga beli barang') +
      kartu('Pengeluaran toko', rp(k.biaya), 'Uang keluar dari laci / uang toko') + kartu(untung ? 'Untung bersih' : 'Rugi bersih', rp(k.labaBersih), 'Setelah semua pengeluaran periode ini', untung ? 'green' : 'red') + '</div>' +
      '<div class="grid g2"><section class="card"><div class="card-h"><h2>Untung Rugi</h2><span class="sub">' + esc(label) + '</span></div>' + tabel('<th>Keterangan</th><th class="r">Jumlah</th>', lr) + '</section>' +
      '<section class="card"><div class="card-h"><h2>Uang Masuk-Keluar</h2><span class="sub">Uang yang benar-benar masuk dan keluar</span></div>' + tabel('<th>Keterangan</th><th class="r">Jumlah</th>', ak) + '</section></div>' +
      '<section class="card" style="margin-top:14px"><div class="card-h"><h2>Posisi saat ini</h2><span class="sub">Keadaan hari ini, tidak mengikuti rentang tanggal</span></div><div class="card-b grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px">' +
      [['Nilai barang di gudang', pos.persediaan, 'Stok × harga beli'], ['Tagihan BON belum dibayar', pos.piutang, 'Uang yang masih ditagih ke pelanggan'], ['Kasbon karyawan belum lunas', pos.kasbon, 'Dipotong dari gaji'], ['Utang ke supplier', pos.utangSupplier, 'Tagihan dan titip jual yang belum dibayar', 'red'], ['Transfer / QRIS belum dikonfirmasi', pos.belumDikonfirmasi, 'Belum dihitung sebagai penjualan']].map(x => '<div><div class="sm-t mut">' + x[0] + '</div><b class="num" style="font-size:18px">' + rp(x[1]) + '</b><div class="sm-t mut">' + x[2] + '</div></div>').join('') + '</div></section>' +
      '<div class="note" style="margin-top:14px"><b>Neraca sederhana (perkiraan):</b> barang + tagihan BON + kasbon = ' + rp(pos.aset) + '; dikurangi utang supplier ' + rp(pos.utangSupplier) + ' = kekayaan bersih di luar kas/bank <b>' + rp(pos.bersihPerkiraan) + '</b>. Saldo kas dan bank belum ikut dihitung.</div>' +
      '<div class="note" style="margin-top:14px">Penjualan BON diakui saat nota dibuat (menjadi tagihan); cicilan hanya muncul di Uang Masuk-Keluar. Pembelian barang tidak mengurangi untung, karena baru menjadi biaya saat barangnya laku (harga beli). Pembayaran ke supplier yang dicatat dari menu Supplier ikut masuk Uang Masuk-Keluar; pembayaran lama tanpa sumber dana tidak dihitung. Uang yang diambil owner dan pinjaman dicatat terpisah dari biaya, sehingga tidak mengurangi untung.</div>';
  }

  function beli(k, label, from, to) {
    const det = SRB.pembelianDetail(from, to), ret = SRB.returDetail(from, to);
    const sup = k.pembelianPerSupplier.map(s => '<tr><td><b>' + esc(s.supplier) + '</b></td><td class="r num">' + SRB.num(s.baris) + '</td><td class="r num">' + rp(s.nilai) + '</td></tr>').join('');
    const rows = det.map(m => '<tr><td>' + SRB.fmtDate(m.t) + '</td><td><b>' + esc(m.nama) + '</b>' + (m.sj ? '<small class="mut" style="display:block">SJ ' + esc(m.sj) + '</small>' : '') + '</td><td>' + esc(m.supplier || '-') + '</td><td class="r num">' + SRB.num(m.qty) + ' ' + esc(m.satuan) + '</td><td class="r num">' + rp(m.hb) + '</td><td class="r num">' + rp(m.nilai) + '</td></tr>').join('');
    const rr = ret.map(r => '<tr><td>' + SRB.fmtDT(r.t) + '</td><td><b>' + esc(r.no) + '</b><small class="mut" style="display:block">' + esc(r.pelanggan) + '</small></td><td>' + r.barang.map(b => esc(b.nama) + ' ×' + SRB.num(b.qty) + (b.kondisi === 'good' ? '' : ' (rusak)')).join('<br>') + '</td><td>' + esc(r.alasan) + '</td><td class="r num">' + rp(r.amount) + '</td><td class="r num">' + rp(r.baik) + '</td><td class="r num">' + rp(r.rusak) + '</td></tr>').join('');
    const nilaiBaik = ret.reduce((a, r) => a + r.baik, 0), nilaiRusak = ret.reduce((a, r) => a + r.rusak, 0);
    return grid + kartu('Pembelian barang', rp(k.pembelian), SRB.num(k.pembelianBaris) + ' barang masuk · ' + esc(label)) + kartu('Jumlah retur', SRB.num(ret.length) + ' retur', 'Dana dikembalikan ' + rp(k.retur)) +
      kartu('Retur kembali ke stok', rp(nilaiBaik), 'Nilai harga beli barang kondisi baik') + kartu('Retur rusak', rp(nilaiRusak), 'Nilai harga beli barang rusak, tetap jadi kerugian', nilaiRusak ? 'red' : '') + '</div>' +
      '<section class="card mb"><div class="card-h"><h2>Pembelian per supplier</h2></div>' + tabel('<th>Supplier</th><th class="r">Barang masuk</th><th class="r">Nilai pembelian</th>', sup, 'Belum ada barang masuk pada periode ini.') + '</section>' +
      '<section class="card mb"><div class="card-h"><h2>Rincian pembelian (barang masuk)</h2><span class="sub">Hanya yang sudah disetujui owner dan tidak dibatalkan</span></div>' + tabel('<th>Tanggal</th><th>Barang</th><th>Supplier</th><th class="r">Jumlah</th><th class="r">Harga beli</th><th class="r">Nilai</th>', rows, 'Belum ada barang masuk pada periode ini.') + '</section>' +
      '<section class="card"><div class="card-h"><h2>Rincian retur</h2></div>' + tabel('<th>Tanggal</th><th>Nota</th><th>Barang</th><th>Alasan</th><th class="r">Dana kembali</th><th class="r">Modal ke stok</th><th class="r">Modal rusak</th>', rr, 'Belum ada retur pada periode ini.') + '</section>';
  }

  function jurnal(k, label) {
    const tot = k.mutasi.reduce((a, m) => { a.d += m.debit; a.k += m.kredit; return a; }, { d: 0, k: 0 });
    const ns = k.mutasi.length ? k.mutasi.map(m => '<tr><td>' + m.akun + '</td><td>' + esc(SRB.AKUN[m.akun][0]) + '</td><td class="r num">' + (m.debit ? rp(m.debit) : '') + '</td><td class="r num">' + (m.kredit ? rp(m.kredit) : '') + '</td></tr>').join('') +
      '<tr style="font-weight:700"><td colspan="2">Total</td><td class="r num">' + rp(tot.d) + '</td><td class="r num">' + rp(tot.k) + '</td></tr>' : '';
    const jr = k.jurnal.map(e => e.lines.map((l, i) => '<tr>' + (i ? '<td></td><td></td>' : '<td>' + SRB.fmtDate(e.t) + '</td><td>' + esc(e.ket) + '</td>') + '<td style="padding-left:' + (l[2] && !l[1] ? 28 : 12) + 'px">' + esc(SRB.AKUN[l[0]][0]) + ' <small class="mut">' + l[0] + '</small></td><td class="r num">' + (l[1] ? rp(l[1]) : '') + '</td><td class="r num">' + (l[2] ? rp(l[2]) : '') + '</td></tr>').join('')).join('');
    return '<div class="note" style="margin-bottom:14px">Jurnal dibuat otomatis dari nota, barang masuk, retur, dan uang toko. Setiap catatan mencatat dua sisi, <b>Debit</b> (kiri) dan <b>Kredit</b> (kanan), yang jumlahnya selalu sama. ' + (Math.abs(tot.d - tot.k) < 1 ? '<b>Seimbang: total debit sama dengan total kredit.</b>' : '<b>Tidak seimbang, periksa data.</b>') + '</div>' +
      '<section class="card mb"><div class="card-h"><h2>Neraca Saldo (mutasi periode)</h2><span class="sub">' + esc(label) + '</span></div>' + tabel('<th>Kode</th><th>Akun</th><th class="r">Debit</th><th class="r">Kredit</th>', ns, 'Belum ada transaksi.') + '</section>' +
      '<section class="card"><div class="card-h"><h2>Jurnal Umum</h2><span class="sub">Ringkasan per hari</span></div>' + tabel('<th>Tanggal</th><th>Keterangan</th><th>Akun</th><th class="r">Debit</th><th class="r">Kredit</th>', jr, 'Belum ada transaksi.') + '</section>';
  }

  function render() {
    const host = $('v-keuangan');
    $('views').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === view));
    $('v-penjualan').hidden = view !== 'penjualan'; host.hidden = view === 'penjualan';
    if (view === 'penjualan') return;
    const w = rentangWaktu(), from = w[0], to = w[1], label = w[2], k = SRB.keuangan(from, to);
    const bar = '<div class="card mb"><div class="card-h"><select id="kr-rentang" aria-label="Rentang waktu laporan" style="width:auto">' + RENTANG.map(r => '<option value="' + r[0] + '"' + (r[0] === rentang ? ' selected' : '') + '>' + r[1] + '</option>').join('') + '</select>' +
      (rentang === 'pilih' ? '<input type="date" id="kr-dari" value="' + dari + '" aria-label="Dari tanggal" style="width:auto"> <span class="mut">s/d</span> <input type="date" id="kr-sampai" value="' + sampai + '" aria-label="Sampai tanggal" style="width:auto">' : '') +
      '<span class="sub">' + esc(label) + '</span><div class="grow"></div><button class="btn sm green" id="kr-xlsx" type="button" data-tip="Satu file Excel: Untung Rugi, Uang Masuk-Keluar, Pembelian, Retur, Jurnal Umum, Neraca Saldo"><span data-ic="download" data-s="15"></span> Unduh Excel</button> <button class="btn sm" id="kr-cetak" type="button">Cetak</button></div></div>';
    host.innerHTML = bar + (view === 'keuangan' ? keuangan(k, label) : view === 'beli' ? beli(k, label, from, to) : jurnal(k, label));
    if (SRB.icons) SRB.icons(host);
    if (SRB.scrollRegions) SRB.scrollRegions(host);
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
  window.addEventListener('srb:update', () => { if (view !== 'penjualan') render(); });
  render();
})();
