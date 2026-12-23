/*
 * TB SRB - keuangan.js
 * Laporan keuangan dari data yang sudah ada: untung rugi, uang masuk dan keluar, pembelian & retur,
 * jurnal umum dan neraca saldo. Semua dihitung dari catatan nota, stok masuk, retur, dan kas.
 * Dasar akrual: penjualan BON diakui saat nota dibuat (menjadi tagihan), cicilan hanya pergerakan kas.
 */
(function (S) {
  'use strict';
  const AKUN = {
    '1-1100': ['Kas (uang tunai)', 'aset'], '1-1200': ['Bank dan QRIS', 'aset'], '1-1300': ['Tagihan BON pelanggan', 'aset'], '1-1400': ['Stok barang barang', 'aset'],
    '1-1500': ['Pinjaman belum kembali (owner / karyawan)', 'aset'], '2-1100': ['Utang usaha (pembelian barang)', 'kewajiban'], '3-1000': ['Deposit dari owner', 'modal'], '3-2000': ['Ambil pribadi (pengambilan pribadi owner)', 'modal'],
    '4-1000': ['Penjualan barang', 'pendapatan'], '4-1100': ['Pendapatan ongkir', 'pendapatan'], '4-2000': ['Retur penjualan', 'pendapatan'],
    '5-1000': ['Harga beli barang terjual', 'beban'], '6-1000': ['Biaya operasional toko', 'beban'], '6-2000': ['Selisih stok barang (koreksi stok)', 'beban']
  };
  S.AKUN = AKUN;
  const kasAkun = m => m === 'T' ? '1-1100' : '1-1200';
  const inRange = (t, from, to) => t >= from && t < to;

  // Nilai pokok barang retur: kondisi baik kembali ke stok barang, rusak tetap menjadi beban.
  function returCost(r, tx) {
    let good = 0, damaged = 0;
    for (const l of r.lines) {
      const line = tx && tx.items[l.index]; if (!line) continue;
      const c = l.qty * line[3];
      if (l.condition === 'good') good += c; else damaged += c;
    }
    return { good, damaged };
  }

  /* Satu pintu: semua kejadian keuangan pada rentang [from, to). */
  S.keuangan = (from, to) => {
    const db = S.db.get(), txMap = new Map(db.tx.map(x => [x.no, x]));
    const ev = []; // {t, jenis, ket, lines:[[akun, debit, kredit]]}
    const add = (t, jenis, ket, lines) => { lines = lines.filter(l => l[1] || l[2]); if (lines.length) ev.push({ t, jenis, ket, lines }); };

    const jual = S.txBetween(from, to);
    let penjualan = 0, ongkir = 0, hppJual = 0, bon = 0;
    for (const x of jual) {
      const barang = S.txBarang(x), hpp = Math.round(S.txHpp(x));
      penjualan += barang; ongkir += x.ongkir || 0; hppJual += hpp;
      const debit = x.metode === 'BON' ? '1-1300' : kasAkun(x.metode);
      if (x.metode === 'BON') bon += x.total;
      add(x.t, 'Penjualan', 'Penjualan ' + S.metodeLabel(x.metode), [[debit, x.total, 0], ['4-1000', 0, barang], ['4-1100', 0, x.ongkir || 0]]);
      add(x.t, 'Harga beli', 'Harga beli barang terjual', [['5-1000', hpp, 0], ['1-1400', 0, hpp]]);
    }

    let retur = 0, returBaik = 0, returRusak = 0;
    for (const r of db.returns.filter(r => inRange(r.t, from, to))) {
      const c = returCost(r, txMap.get(r.no)), good = Math.round(c.good);
      retur += r.amount; returBaik += good; returRusak += Math.round(c.damaged);
      add(r.t, 'Retur', 'Retur penjualan (dana dikembalikan ' + S.metodeLabel(r.method) + ')', [['4-2000', r.amount, 0], [kasAkun(r.method), 0, r.amount]]);
      add(r.t, 'Retur', 'Barang retur kondisi baik kembali ke stok', [['1-1400', good, 0], ['5-1000', 0, good]]);
    }

    const beli = db.masuk.filter(m => !m.pending && !m.batal && inRange(m.t, from, to));
    const pembelianPerSupplier = new Map(); let pembelian = 0;
    for (const m of beli) {
      const v = Math.round(m.qty * m.hb); pembelian += v;
      const key = m.supplier || '(tanpa supplier)'; const s = pembelianPerSupplier.get(key) || { supplier: key, baris: 0, nilai: 0 };
      s.baris++; s.nilai += v; pembelianPerSupplier.set(key, s);
      add(m.t, 'Pembelian', 'Barang masuk dari supplier', [['1-1400', v, 0], ['2-1100', 0, v]]);
    }

    // Koreksi stok manual (bukan retur): dinilai dengan harga beli barang saat ini, sehingga perkiraan.
    let selisih = 0;
    // Retur pelanggan sudah dijurnal lewat db.returns. Retur ke supplier mengurangi stok barang dan utang usaha.
    const returPelanggan = /^Retur R\w+ \/ /, returSupplier = /^Retur (?:Sell In|barang masuk) /;
    for (const k of db.koreksi.filter(k => inRange(k.t, from, to) && !returPelanggan.test(k.alasan || ''))) {
      const p = S.P(k.pid); if (!p) continue;
      if (returSupplier.test(k.alasan || '')) { const v = Math.round(-k.delta * p.harga_beli); add(k.t, 'Retur ke supplier', 'Barang dikembalikan ke supplier', [['2-1100', v, 0], ['1-1400', 0, v]]); continue; }
      const v = Math.round(k.delta * p.harga_beli); selisih -= v;
      add(k.t, 'Koreksi stok', 'Koreksi stok: ' + k.alasan, v < 0 ? [['6-2000', -v, 0], ['1-1400', 0, -v]] : [['1-1400', v, 0], ['6-2000', 0, v]]);
    }

    const biayaList = []; let kasMasukLain = 0, prive = 0, pinjaman = 0, pinjamanKembali = 0, bayarSupplier = 0;
    for (const c of db.cash.filter(c => inRange(c.t, from, to))) {
      const kat = c.kategori || (c.type === 'in' ? 'modal' : 'biaya');
      if (c.type === 'out' && kat === 'prive') { prive += c.amount; add(c.t, 'Ambil pribadi', c.note, [['3-2000', c.amount, 0], [kasAkun(c.method), 0, c.amount]]); }
      else if (c.type === 'out' && kat === 'pinjaman') { pinjaman += c.amount; add(c.t, 'Pinjaman', c.note, [['1-1500', c.amount, 0], [kasAkun(c.method), 0, c.amount]]); }
      else if (c.type === 'out' && kat === 'supplier') { bayarSupplier += c.amount; add(c.t, 'Bayar supplier', c.note, [['2-1100', c.amount, 0], [kasAkun(c.method), 0, c.amount]]); }
      else if (c.type === 'out') { biayaList.push(c); add(c.t, 'Uang toko keluar', c.note, [['6-1000', c.amount, 0], [kasAkun(c.method), 0, c.amount]]); }
      else if (c.type === 'in' && kat === 'pinjaman_kembali') { pinjamanKembali += c.amount; add(c.t, 'Pinjaman', c.note, [[kasAkun(c.method), c.amount, 0], ['1-1500', 0, c.amount]]); }
      else if (c.type === 'in') { kasMasukLain += c.amount; add(c.t, 'Uang masuk lain', c.note, [[kasAkun(c.method), c.amount, 0], ['3-1000', 0, c.amount]]); }
    }
    const biaya = biayaList.reduce((a, c) => a + c.amount, 0);

    const cicilan = S.bonReceipts(from - 1, to);
    for (const p of cicilan) add(p.t, 'Cicilan BON', 'Pembayaran BON ' + p.no + ' (' + S.metodeLabel(p.metode) + ')', [[kasAkun(p.metode), p.amount, 0], ['1-1300', 0, p.amount]]);

    const penjualanBersih = penjualan - retur, hpp = hppJual - returBaik, labaKotor = penjualanBersih - hpp;
    const labaBersih = labaKotor + ongkir - biaya + selisih;

    // Uang masuk dan keluar (uang yang benar-benar bergerak). Pembayaran ke supplier ikut tercatat sebagai uang keluar (mulai dicatat dengan sumber dana; pembayaran lama tanpa sumber dana tidak dihitung).
    const terima = S.paymentReceipts(from, to), sum = (list, m) => list.filter(p => (p.metode || p.method) === m).reduce((a, p) => a + p.amount, 0);
    const masuk = { tunai: sum(terima, 'T'), transfer: sum(terima, 'B'), qris: sum(terima, 'Q'), cicilan: cicilan.reduce((a, p) => a + p.amount, 0), lain: kasMasukLain, pinjamanKembali };
    const refund = db.cash.filter(c => c.type === 'refund' && inRange(c.t, from, to)).reduce((a, c) => a + c.amount, 0);
    const kasMasuk = masuk.tunai + masuk.transfer + masuk.qris + masuk.cicilan + masuk.lain + masuk.pinjamanKembali, kasKeluar = refund + biaya + prive + pinjaman + bayarSupplier;

    // Neraca saldo (mutasi periode) dari jurnal.
    const mutasi = new Map();
    for (const e of ev) for (const [a, d, k] of e.lines) { const m = mutasi.get(a) || { akun: a, debit: 0, kredit: 0 }; m.debit += d; m.kredit += k; mutasi.set(a, m); }

    // Jurnal diringkas per hari dan jenis supaya dapat dibaca.
    const grup = new Map();
    for (const e of ev) {
      const key = S.dayKey(e.t) + '|' + e.jenis + (e.jenis === 'Penjualan' || e.jenis === 'Cicilan BON' || e.jenis === 'Retur' || e.jenis === 'Uang toko keluar' || e.jenis === 'Ambil pribadi' || e.jenis === 'Bayar supplier' || e.jenis === 'Pinjaman' || e.jenis === 'Uang masuk lain' || e.jenis === 'Koreksi stok' || e.jenis === 'Retur ke supplier' ? '|' + e.ket : '');
      const g = grup.get(key) || { t: S.startOfDay(e.t), jenis: e.jenis, ket: e.ket, n: 0, lines: new Map() };
      g.n++; for (const [a, d, k] of e.lines) { const l = g.lines.get(a) || [a, 0, 0]; l[1] += d; l[2] += k; g.lines.set(a, l); }
      grup.set(key, g);
    }
    const jurnal = [...grup.values()].map(g => ({ t: g.t, jenis: g.jenis, ket: g.n > 1 && ['Pembelian', 'Harga beli'].includes(g.jenis) ? g.ket + ' (' + g.n + ' catatan)' : g.n > 1 ? g.ket + ' (' + g.n + ' kali)' : g.ket, lines: [...g.lines.values()].sort((a, b) => (b[1] > 0) - (a[1] > 0) || a[0].localeCompare(b[0])) })).sort((a, b) => a.t - b.t);

    return {
      from, to, nota: jual.length,
      penjualan, retur, penjualanBersih, hpp, labaKotor, ongkir, biaya, biayaList, selisih, labaBersih,
      returBaik, returRusak, bon,
      pembelian, pembelianBaris: beli.length, pembelianPerSupplier: [...pembelianPerSupplier.values()].sort((a, b) => b.nilai - a.nilai),
      prive, pinjaman, bayarSupplier, kas: { masuk, refund, biaya, prive, pinjaman, bayarSupplier, kasMasuk, kasKeluar, bersih: kasMasuk - kasKeluar },
      mutasi: [...mutasi.values()].sort((a, b) => a.akun.localeCompare(b.akun)), jurnal
    };
  };

  /* Rincian retur untuk laporan: satu baris per retur. */
  S.returDetail = (from, to) => {
    const db = S.db.get(), txMap = new Map(db.tx.map(x => [x.no, x]));
    return db.returns.filter(r => inRange(r.t, from, to)).sort((a, b) => b.t - a.t).map(r => {
      const tx = txMap.get(r.no), c = returCost(r, tx);
      return { id: r.id, t: r.t, no: r.no, pelanggan: tx ? tx.pelanggan : '', alasan: r.reason, metode: r.method, amount: r.amount, baik: Math.round(c.good), rusak: Math.round(c.damaged), by: r.by,
        barang: r.lines.map(l => { const line = tx && tx.items[l.index]; return { nama: line ? line[4] : '?', qty: l.qty, satuan: line ? line[5] : '', kondisi: l.condition }; }) };
    });
  };
  /* Rincian pembelian (stok masuk yang sudah disetujui dan tidak dibatalkan). */
  S.pembelianDetail = (from, to) => S.db.get().masuk.filter(m => !m.pending && !m.batal && inRange(m.t, from, to)).sort((a, b) => b.t - a.t).map(m => {
    const p = S.P(m.pid); return { id: m.id, t: m.t, nama: p ? p.nama : m.pid, satuan: p ? p.satuan : '', qty: m.qty, hb: m.hb, nilai: Math.round(m.qty * m.hb), supplier: m.supplier, sj: m.sj };
  });
  /* Posisi saat ini (bukan periode): nilai stok barang, tagihan BON, dan dana belum dikonfirmasi. */
  S.posisiKeuangan = () => {
    const db = S.db.get();
    const persediaan = Math.round(db.products.reduce((a, p) => a + p.stok * p.harga_beli, 0)),
      piutang = db.tx.filter(x => x.metode === 'BON' && !x.batal).reduce((a, x) => a + S.bonBalance(x), 0),
      kasbon = (S.employees ? S.employees() : []).reduce((a, e) => a + Math.max(0, S.kasbonSaldo(e)), 0),
      utangSupplier = S.supplierBills ? S.supplierBills().filter(b => !b.batal).reduce((a, b) => a + Math.max(0, S.billSisa(b)), 0) : 0,
      aset = persediaan + piutang + kasbon;
    /* Neraca sederhana: saldo kas dan bank belum dihitung kumulatif, jadi kekayaan bersih ini hanya perkiraan di luar uang kas/bank. */
    return { persediaan, piutang, kasbon, utangSupplier, aset, bersihPerkiraan: aset - utangSupplier, belumDikonfirmasi: S.pendingPayments().reduce((a, x) => a + x.total, 0) };
  };
})(window.SRB);
