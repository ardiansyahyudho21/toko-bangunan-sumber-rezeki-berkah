/*
 * TB SRB - nota.js : membuat & mencetak nota (tanpa PPN).
 * Ukuran kertas mengikuti Pengaturan > Ukuran Nota (80 / 58 / a5).
 */
(function (w, d) {
  'use strict';
  const SRB = w.SRB, METODE = { T: 'Tunai', B: 'Transfer Bank', Q: 'QRIS', BON: 'BON Pelanggan' };
  SRB.metodeLabel = m => METODE[m] || m;

  /* Alamat singkat untuk nota: tanpa kode pos, provinsi, dan negara; dipangkas bila kepanjangan. */
  // Teks kop satu baris, lebarnya pas dari garis putus-putus kiri ke kanan (cqw = persen lebar kolom nota)
  const fitCss = (txt, k, max) => 'font-size:' + Math.min(max, 100 / (Math.max(String(txt || '').length, 8) * k)).toFixed(2) + 'cqw';
  SRB.alamatSingkat = (a, max) => {
    const skip = /^(\d{5}|indonesia|jawa (barat|tengah|timur)|banten|dki jakarta|di yogyakarta|bali|sumatera .+|kalimantan .+|sulawesi .+)$/i;
    const parts = String(a || '').split(',').map(x => x.trim().replace(/\s*\b\d{5}\b$/, '')).filter(x => x && !skip.test(x));
    while (parts.length > 1 && parts.join(', ').length > (max || 40)) parts.pop();
    return parts.join(', ');
  };
  const LOGO = '<img class="nlogo" src="assets/logo/logo-srb.png" alt="">';
  const pctTxt = v => (Math.round(v * 100) / 100).toLocaleString('id-ID');
  /* Harga normal + persen potongan bila harga barang diturunkan (tawar-menawar / diskon per barang) */
  const normalInfo = (l, p) => { const n = SRB.lineNormal(l, p); return n > l[2] ? 'Normal ' + SRB.num(n) + ' · diskon ' + pctTxt((1 - l[2] / n) * 100) + '%' : ''; };
  const diskonLabel = (diskon, sub) => 'Diskon' + (sub > 0 && diskon > 0 ? ' ' + pctTxt(diskon / sub * 100) + '%' : '');
  const TERIMA = '<b>Terima kasih sudah berbelanja di TB Sumber Rezeki Berkah</b>';
  const footTxt = f => { f = String(f || '').trim().replace(/^terima kasih[^.]*\.?\s*/i, ''); return (f ? SRB.esc(f) + '<br>' : '') + TERIMA; };   // ucapan terima kasih selalu di baris paling bawah
  const fmtQty = (l, p) => SRB.num(l[1]) + ' ' + (l[5] || (p ? p.satuan : '')) + (SRB.lineIsi(l) !== 1 && p && p.satuan !== l[5] ? ' (isi ' + SRB.num(SRB.lineIsi(l)) + ' ' + p.satuan + ')' : '');
  /* Keterangan warna cat di nota: nama barang tanpa akhiran warna, lalu baris "Warna: nama (kode)". */
  const namaBersih = (l, p) => String(l[4] || (p ? p.nama : l[0])).replace(/ · Warna .*$/, '');
  const warnaInfo = l => { if (!l[9]) return ''; const pt = SRB.warnaParts(l[9]); return 'Warna: <b>' + SRB.esc(pt.nama) + '</b>' + (pt.kode ? ' (kode ' + SRB.esc(pt.kode) + ')' : ''); };
  function thermal(tx, st, ukuran) {
    const t = st.toko, items = tx.items.map(l => {
      const p = SRB.P(l[0]), nama = namaBersih(l, p);
      return '<div class="it"><div class="nm">' + SRB.esc(nama) + '</div><div class="ln"><span>' + fmtQty(l, p) + ' × ' + SRB.num(l[2]) + '</span><span>' + SRB.num(l[1] * l[2]) + '</span></div>' + (l[9] ? '<div class="ex">' + warnaInfo(l) + '</div>' : '') + (normalInfo(l, p) ? '<div class="ex">' + normalInfo(l, p) + '</div>' : '') + (p && p.isi_dus ? '<div class="ex">' + SRB.esc(SRB.dusInfo(p)) + '</div>' : '') + '</div>';
    }).join('');
    const sub = tx.items.reduce((a, l) => a + Math.round(l[1] * l[2]), 0);
    return '<div class="nota t' + ukuran + '"><div class="c">' + LOGO + '<div class="nbrand fit" style="' + fitCss(t.nama, .575, 10) + '">' + SRB.esc(t.nama) + '</div><div class="sub fit" style="' + fitCss(t.subjudul, .52, 5.6) + '">' + SRB.esc(t.subjudul) + '</div><div class="sub fit" style="' + fitCss(SRB.alamatSingkat(t.alamat, ukuran === '58' ? 30 : 38), .52, 5.6) + '">' + SRB.esc(SRB.alamatSingkat(t.alamat, ukuran === '58' ? 30 : 38)) + '</div><div class="sub fit" style="' + fitCss('Telp. ' + t.telp, .52, 5.6) + '">Telp. ' + SRB.esc(t.telp) + '</div></div><hr>' +
      '<div class="kv"><span>No. Nota</span><span>' + SRB.esc(tx.no) + '</span></div><div class="kv"><span>Tanggal</span><span>' + SRB.fmtDT(tx.t) + '</span></div><div class="kv"><span>Kasir</span><span>' + SRB.esc(tx.kasir) + '</span></div><div class="kv"><span>Pelanggan</span><span>' + SRB.esc(tx.pelanggan) + '</span></div>' + (tx.sales ? '<div class="kv"><span>Sales</span><span>' + SRB.esc(tx.sales) + '</span></div>' : '') + (tx.po ? '<div class="kv"><span>No. PO / SO</span><span>' + SRB.esc(tx.po) + '</span></div>' : '') + (tx.faktur ? '<div class="kv"><span>Faktur</span><span>Faktur pajak</span></div>' : '') + '<hr>' + items + '<hr>' +
      '<div class="kv"><span>Subtotal</span><span>' + SRB.rp(sub) + '</span></div>' + (tx.diskon ? '<div class="kv"><span>' + diskonLabel(tx.diskon, sub) + '</span><span>-' + SRB.rp(tx.diskon) + '</span></div>' : '') + (tx.ongkir ? '<div class="kv"><span>Ongkir</span><span>' + SRB.rp(tx.ongkir) + '</span></div>' : '') +
      '<div class="kv tot"><span>TOTAL</span><span>' + SRB.rp(tx.total) + '</span></div><hr>' +
      '<div class="kv"><span>Pembayaran</span><span>' + METODE[tx.metode] + '</span></div>' + (tx.metode === 'T' && tx.lunas !== false ? '<div class="kv"><span>Tunai</span><span>' + SRB.rp(tx.bayar) + '</span></div><div class="kv"><span>Kembali</span><span>' + SRB.rp(tx.bayar - tx.total) + '</span></div>' : (tx.ref ? '<div class="kv"><span>Ref.</span><span>' + SRB.esc(tx.ref) + '</span></div>' : '')) +
      (tx.alamat ? '<hr><div class="sub">Dikirim ke: ' + SRB.esc(tx.alamat) + '</div>' : '') + '<hr><div class="foot">' + footTxt(st.nota.footer) + '</div></div>';
  }
  function a5(tx, st) {
    const t = st.toko, sub = tx.items.reduce((a, l) => a + Math.round(l[1] * l[2]), 0);
    const rows = tx.items.map((l, i) => { const p = SRB.P(l[0]); return '<tr><td class="ce">' + (i + 1) + '</td><td>' + SRB.esc(namaBersih(l, p)) + (l[9] ? '<br><small>' + warnaInfo(l) + '</small>' : '') + (normalInfo(l, p) ? '<br><small>' + normalInfo(l, p) + '</small>' : '') + (p && p.isi_dus ? '<br><small>' + SRB.esc(SRB.dusInfo(p)) + '</small>' : '') + '</td><td class="ce">' + SRB.num(l[1]) + '</td><td class="ce">' + SRB.esc(l[5] || (p ? p.satuan : '')) + '</td><td class="r">' + SRB.num(l[2]) + '</td><td class="r">' + SRB.num(l[1] * l[2]) + '</td></tr>'; }).join('');
    return '<div class="nota a5"><div class="head">' + LOGO + '<div class="nbrand">' + SRB.esc(t.nama) + '</div><div>' + SRB.esc(t.subjudul) + '</div><div>' + SRB.esc(SRB.alamatSingkat(t.alamat, 60)) + ' · Telp. ' + SRB.esc(t.telp) + '</div><div class="title"><b>NOTA PENJUALAN</b><div>' + SRB.esc(tx.no) + '</div></div></div>' +
      '<div class="info"><div>Tanggal: <b>' + SRB.fmtDT(tx.t) + '</b></div><div>Pelanggan: <b>' + SRB.esc(tx.pelanggan) + '</b></div><div>Kasir: ' + SRB.esc(tx.kasir) + '</div><div>Pembayaran: ' + METODE[tx.metode] + (tx.ref ? ' (' + SRB.esc(tx.ref) + ')' : '') + '</div>' + (tx.sales ? '<div>Sales: ' + SRB.esc(tx.sales) + '</div>' : '') + (tx.po ? '<div>No. PO / SO: ' + SRB.esc(tx.po) + '</div>' : '') + (tx.faktur ? '<div>Faktur pajak</div>' : '') + (tx.alamat ? '<div style="grid-column:1/-1">Dikirim ke: ' + SRB.esc(tx.alamat) + '</div>' : '') + '</div>' +
      '<table><thead><tr><th class="ce" style="width:8mm">No</th><th>Nama Barang</th><th class="ce">Qty</th><th class="ce">Sat.</th><th class="r">Harga</th><th class="r">Jumlah</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="sumbox"><div class="kv"><span>Subtotal</span><span>' + SRB.rp(sub) + '</span></div>' + (tx.diskon ? '<div class="kv"><span>' + diskonLabel(tx.diskon, sub) + '</span><span>-' + SRB.rp(tx.diskon) + '</span></div>' : '') + (tx.ongkir ? '<div class="kv"><span>Ongkir</span><span>' + SRB.rp(tx.ongkir) + '</span></div>' : '') + '<div class="kv tot"><span>TOTAL</span><span>' + SRB.rp(tx.total) + '</span></div>' + (tx.metode === 'T' && tx.lunas !== false ? '<div class="kv"><span>Tunai</span><span>' + SRB.rp(tx.bayar) + '</span></div><div class="kv"><span>Kembali</span><span>' + SRB.rp(tx.bayar - tx.total) + '</span></div>' : '') + '</div>' +
      '<div class="sign"><div>Penerima</div><div>Hormat kami</div></div><div class="foot">' + footTxt(st.nota.footer) + '</div></div>';
  }
  /* HTML nota (dipakai juga untuk pratinjau di layar) */
  SRB.notaHTML = (tx, ukuran) => {
    const st = SRB.settings(), u = ukuran || st.nota.ukuran;
    let html = u === 'a5' ? a5(tx, st) : thermal(tx, st, u === '58' ? '58' : '80');
    let extra = tx.batal ? '<hr><b>NOTA BATAL</b>' : '';
    if (tx.metode === 'BON') extra += '<hr><div class="c"><b>NOTA BON · ' + SRB.bonStatus(tx) + '</b></div><div class="kv"><span>Sudah dibayar</span><b>' + SRB.rp(SRB.bonPaid(tx)) + '</b></div><div class="kv"><span>Sisa BON</span><b>' + SRB.rp(SRB.bonBalance(tx)) + '</b></div><div>HP: ' + SRB.esc(tx.bon.telepon) + '</div><div>Jatuh tempo: ' + SRB.fmtDate(tx.bon.due) + '</div><div>Pembayaran: ' + tx.bon.payments.length + '/4 (termasuk pembayaran awal)</div><div class="sub">Nota ini adalah rincian penjualan. Kwitansi diterbitkan untuk setiap pembayaran yang diterima.</div>';
    else if (tx.lunas === false) extra += '<hr><b>MENUNGGU PEMBAYARAN — BELUM LUNAS</b>';
    const returns = SRB.db.get().returns.filter(r=>r.no===tx.no);
    if (returns.length) extra += '<hr><b>ADA RETUR</b><div>Total dana dikembalikan: '+SRB.rp(returns.reduce((n,r)=>n+r.amount,0))+'</div><div>Nota ini menampilkan penjualan awal. Riwayat retur dicatat terpisah.</div>';
    // Ucapan terima kasih dipindah ke paling bawah, di bawah keterangan BON / retur / batal
    const m = html.match(/(<hr>)?<div class="foot">[\s\S]*?<\/div>(?=<\/div>$)/);
    if (m) { html = html.replace(m[0], ''); return html.replace(/<\/div>$/, extra + m[0] + '</div>'); }
    return html.replace(/<\/div>$/, extra + '</div>');
  };
  SRB.kwitansiHTML = (tx, p, ukuran) => {
    const st = SRB.settings(), u = ukuran || st.nota.ukuran, esc = SRB.esc, index = tx.bon.payments.findIndex(x => x.id === p.id);
    const row = (a,b) => '<div class="kv"><span>' + a + '</span><b>' + b + '</b></div>';
    return '<div class="nota ' + (u === 'a5' ? 'a5' : u === '58' ? 't58' : 't80') + '"><div class="c"><div class="nbrand">' + esc(st.toko.nama) + '</div>' + (st.toko.alamat ? '<div>' + esc(st.toko.alamat) + '</div>' : '') + (st.toko.telp ? '<div>Telp. ' + esc(st.toko.telp) + '</div>' : '') + '<hr><b>' + (p.after === 0 ? 'KWITANSI PELUNASAN' : 'KWITANSI CICILAN') + '</b></div><hr>' + row('No. bukti', esc(p.id)) + row('No. nota', esc(tx.no)) + row('Tanggal', SRB.fmtDT(p.t)) + row('Diterima dari', esc(tx.pelanggan)) + row('Petugas', esc(p.by)) + row('Pembayaran ke-', (index + 1) + ' / 4') + row('Total tagihan', SRB.rp(tx.total)) + row('Sisa sebelum bayar', SRB.rp(p.before)) + row('Diterima', SRB.rp(p.amount)) + row('Metode', SRB.metodeLabel(p.metode)) + (p.ref ? row('Referensi',esc(p.ref)) : '') + row('Total terbayar saat itu', SRB.rp(tx.total - p.after)) + row('Sisa setelah bayar', SRB.rp(p.after)) + '<hr><div class="c"><b>' + (tx.batal ? 'BATAL' : p.after === 0 ? 'LUNAS' : 'BELUM LUNAS') + '</b></div><div>Jatuh tempo: ' + SRB.fmtDate(tx.bon.due) + '</div>' + (p.late ? '<div>Pembayaran diterima lewat jatuh tempo.</div>' : '') + (p.catatan ? '<div>Catatan: ' + esc(p.catatan) + '</div>' : '') + '<div class="sign"><div>Pembayar<br><br>________________</div><div>Penerima<br><br>________________</div></div><div class="foot">Simpan bukti ini. Terhubung dengan nota ' + esc(tx.no) + '.</div></div>';
  };
  SRB.bonDocumentHTML = (tx, receipt, copy, ukuran) => {
    const all = tx.bon.copies || SRB.bonCopies(), selection = copy === 'all' ? all : [all[Number(copy) || 0] || all[0]];
    return selection.map((c,i) => {
      const html = receipt ? SRB.kwitansiHTML(tx, receipt, ukuran) : SRB.notaHTML(tx, ukuran);
      return html.replace('class="nota ', 'class="nota bon-copy ') .replace(/<\/div>$/, '<hr><div class="sub c">Rangkap ' + (all.indexOf(c)+1) + ' · ' + SRB.esc(c.warna) + ' · ' + SRB.esc(c.penerima) + '</div></div>');
    }).join('');
  };
  SRB.printBon = (tx, receipt, copy) => { const u = SRB.settings().nota.ukuran; SRB.printDocument(SRB.bonDocumentHTML(tx, receipt, copy, u), u); };

  SRB.printNota = (tx, ukuran) => { const u = ukuran || SRB.settings().nota.ukuran; SRB.printDocument(tx.metode === 'BON' ? SRB.bonDocumentHTML(tx, null, 0, u) : SRB.notaHTML(tx, u), u); };
  // Cetak lewat bingkai tersembunyi yang hanya memuat gaya cetak: tinggi kertas diukur di tempat yang sama dengan yang dicetak,
  // sehingga kertas berhenti tepat di akhir nota (tanpa sisa putih panjang).
  SRB.printDocument = (html, u) => {
    const old = d.getElementById('print-frame'); if (old) old.remove();
    const f = d.createElement('iframe'); f.id = 'print-frame'; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
    f.style.cssText = 'position:fixed;left:-99999px;top:0;width:' + (u === 'a5' ? '148mm' : u === '58' ? '58mm' : '80mm') + ';height:10px;border:0;visibility:hidden';
    let trim = 0; try { const v = localStorage.getItem('srbNotaTrim2'); if (v !== null && v !== '') trim = Math.max(0, Math.min(40, +v || 0)); } catch (e) {}
    const base = d.baseURI, doc0 = '<!doctype html><html><head><meta charset="utf-8"><base href="' + base + '"><link rel="stylesheet" href="css/print.css"><style id="ps"></style><style>html,body{margin:0;padding:0;background:#f2f2f5}#print-area{display:block!important}</style></head><body><div id="print-area">' + html + '</div></body></html>';
    f.onload = () => {
      const cw = f.contentWindow, cd = f.contentDocument; if (!cd || !cd.getElementById('print-area')) return;
      let ran = false;
      const go = () => {
        if (ran) return; ran = true;
        const ps = cd.getElementById('ps');
        if (u === 'a5') ps.textContent = '@page{size:A5 portrait;margin:5mm 0}';
        else {
          const kids = Array.from(cd.getElementById('print-area').children);
          const mm = Math.max(40, Math.ceil(kids.reduce((x, el) => x + el.getBoundingClientRect().height, 0) * 25.4 / 96) + 2 - trim);
          ps.textContent = '@page{size:' + (u === '58' ? '58' : '80') + 'mm ' + mm + 'mm;margin:0}html,body{height:auto!important;min-height:0!important;background:#f2f2f5}';
        }
        setTimeout(() => { try { cw.focus(); cw.print(); } catch (e) { w.print(); } }, 80);
      };
      const imgs = Array.from(cd.images).filter(i => !i.complete);
      if (!imgs.length) return go();
      let n = imgs.length; const done = () => { if (--n <= 0) go(); };
      imgs.forEach(i => { i.addEventListener('load', done); i.addEventListener('error', done); }); setTimeout(go, 1500);
    };
    f.srcdoc = doc0; d.body.appendChild(f);
  };
})(window, document);
