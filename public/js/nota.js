/* =====================================================================
 * TB SRB - nota.js : membuat & mencetak nota (tanpa PPN).
 * Ukuran kertas mengikuti Pengaturan > Ukuran Nota (80 / 58 / a5).
 * ===================================================================== */
(function (w, d) {
  'use strict';
  const SRB = w.SRB, METODE = { T: 'Tunai', B: 'Transfer Bank', Q: 'QRIS', BON: 'BON / Piutang' };
  SRB.metodeLabel = m => METODE[m] || m;

  const fmtQty = (l, p) => SRB.num(l[1]) + ' ' + (l[5] || (p ? p.satuan : ''));
  function thermal(tx, st, ukuran) {
    const t = st.toko, items = tx.items.map(l => {
      const p = SRB.P(l[0]), nama = l[4] || (p ? p.nama : l[0]);
      return '<div class="it"><div class="nm">' + SRB.esc(nama) + '</div><div class="ln"><span>' + fmtQty(l, p) + ' × ' + SRB.num(l[2]) + '</span><span>' + SRB.num(l[1] * l[2]) + '</span></div>' + (p && p.isi_dus ? '<div class="ex">' + SRB.esc(SRB.dusInfo(p)) + '</div>' : '') + '</div>';
    }).join('');
    const sub = tx.items.reduce((a, l) => a + Math.round(l[1] * l[2]), 0);
    return '<div class="nota t' + ukuran + '"><div class="c"><div class="nbrand">' + SRB.esc(t.nama) + '</div><div class="sub">' + SRB.esc(t.subjudul) + '</div><div class="sub">' + SRB.esc(t.alamat) + '</div><div class="sub">Telp. ' + SRB.esc(t.telp) + '</div></div><hr>' +
      '<div class="kv"><span>No. Nota</span><span>' + SRB.esc(tx.no) + '</span></div><div class="kv"><span>Tanggal</span><span>' + SRB.fmtDT(tx.t) + '</span></div><div class="kv"><span>Kasir</span><span>' + SRB.esc(tx.kasir) + '</span></div><div class="kv"><span>Pelanggan</span><span>' + SRB.esc(tx.pelanggan) + '</span></div><hr>' + items + '<hr>' +
      '<div class="kv"><span>Subtotal</span><span>' + SRB.rp(sub) + '</span></div>' + (tx.diskon ? '<div class="kv"><span>Diskon</span><span>-' + SRB.rp(tx.diskon) + '</span></div>' : '') + (tx.ongkir ? '<div class="kv"><span>Ongkir</span><span>' + SRB.rp(tx.ongkir) + '</span></div>' : '') +
      '<div class="kv tot"><span>TOTAL</span><span>' + SRB.rp(tx.total) + '</span></div><hr>' +
      '<div class="kv"><span>Pembayaran</span><span>' + METODE[tx.metode] + '</span></div>' + (tx.metode === 'T' ? '<div class="kv"><span>Tunai</span><span>' + SRB.rp(tx.bayar) + '</span></div><div class="kv"><span>Kembali</span><span>' + SRB.rp(tx.bayar - tx.total) + '</span></div>' : (tx.ref ? '<div class="kv"><span>Ref.</span><span>' + SRB.esc(tx.ref) + '</span></div>' : '')) +
      (tx.alamat ? '<hr><div class="sub">Dikirim ke: ' + SRB.esc(tx.alamat) + '</div>' : '') + '<hr><div class="foot">' + SRB.esc(st.nota.footer) + '</div></div>';
  }
  function a5(tx, st) {
    const t = st.toko, sub = tx.items.reduce((a, l) => a + Math.round(l[1] * l[2]), 0);
    const rows = tx.items.map((l, i) => { const p = SRB.P(l[0]); return '<tr><td class="ce">' + (i + 1) + '</td><td>' + SRB.esc(l[4] || (p ? p.nama : l[0])) + (p && p.isi_dus ? '<br><small>' + SRB.esc(SRB.dusInfo(p)) + '</small>' : '') + '</td><td class="ce">' + SRB.num(l[1]) + '</td><td class="ce">' + SRB.esc(l[5] || (p ? p.satuan : '')) + '</td><td class="r">' + SRB.num(l[2]) + '</td><td class="r">' + SRB.num(l[1] * l[2]) + '</td></tr>'; }).join('');
    return '<div class="nota a5"><div class="head"><div><div class="nbrand">' + SRB.esc(t.nama) + '</div><div>' + SRB.esc(t.subjudul) + '</div><div>' + SRB.esc(t.alamat) + ' · Telp. ' + SRB.esc(t.telp) + '</div></div><div class="title"><b>NOTA PENJUALAN</b><div>' + SRB.esc(tx.no) + '</div></div></div>' +
      '<div class="info"><div>Tanggal: <b>' + SRB.fmtDT(tx.t) + '</b></div><div>Pelanggan: <b>' + SRB.esc(tx.pelanggan) + '</b></div><div>Kasir: ' + SRB.esc(tx.kasir) + '</div><div>Pembayaran: ' + METODE[tx.metode] + (tx.ref ? ' (' + SRB.esc(tx.ref) + ')' : '') + '</div>' + (tx.alamat ? '<div style="grid-column:1/-1">Dikirim ke: ' + SRB.esc(tx.alamat) + '</div>' : '') + '</div>' +
      '<table><thead><tr><th class="ce" style="width:8mm">No</th><th>Nama Barang</th><th class="ce">Qty</th><th class="ce">Sat.</th><th class="r">Harga</th><th class="r">Jumlah</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="sumbox"><div class="kv"><span>Subtotal</span><span>' + SRB.rp(sub) + '</span></div>' + (tx.diskon ? '<div class="kv"><span>Diskon</span><span>-' + SRB.rp(tx.diskon) + '</span></div>' : '') + (tx.ongkir ? '<div class="kv"><span>Ongkir</span><span>' + SRB.rp(tx.ongkir) + '</span></div>' : '') + '<div class="kv tot"><span>TOTAL</span><span>' + SRB.rp(tx.total) + '</span></div>' + (tx.metode === 'T' ? '<div class="kv"><span>Tunai</span><span>' + SRB.rp(tx.bayar) + '</span></div><div class="kv"><span>Kembali</span><span>' + SRB.rp(tx.bayar - tx.total) + '</span></div>' : '') + '</div>' +
      '<div class="sign"><div>Penerima</div><div>Hormat kami</div></div><div class="foot">' + SRB.esc(st.nota.footer) + '</div></div>';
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
    return html.replace(/<\/div>$/, extra + '</div>');
  };
  SRB.kwitansiHTML = (tx, p, ukuran) => {
    const st = SRB.settings(), u = ukuran || st.nota.ukuran, esc = SRB.esc, index = tx.bon.payments.findIndex(x => x.id === p.id);
    const row = (a,b) => '<div class="kv"><span>' + a + '</span><b>' + b + '</b></div>';
    return '<div class="nota ' + (u === 'a5' ? 'a5' : u === '58' ? 't58' : 't80') + '"><div class="c"><div class="nbrand">' + esc(st.toko.nama) + '</div><div>' + esc(st.toko.alamat) + '</div><div>Telp. ' + esc(st.toko.telp) + '</div><hr><b>' + (p.after === 0 ? 'KWITANSI PELUNASAN' : 'KWITANSI CICILAN') + '</b></div><hr>' + row('No. bukti', esc(p.id)) + row('No. nota', esc(tx.no)) + row('Tanggal', SRB.fmtDT(p.t)) + row('Diterima dari', esc(tx.pelanggan)) + row('Petugas', esc(p.by)) + row('Pembayaran ke-', (index + 1) + ' / 4') + row('Total tagihan', SRB.rp(tx.total)) + row('Sisa sebelum bayar', SRB.rp(p.before)) + row('Diterima', SRB.rp(p.amount)) + row('Metode', SRB.metodeLabel(p.metode)) + (p.ref ? row('Referensi',esc(p.ref)) : '') + row('Total terbayar saat itu', SRB.rp(tx.total - p.after)) + row('Sisa setelah bayar', SRB.rp(p.after)) + '<hr><div class="c"><b>' + (tx.batal ? 'BATAL' : p.after === 0 ? 'LUNAS' : 'BELUM LUNAS') + '</b></div><div>Jatuh tempo: ' + SRB.fmtDate(tx.bon.due) + '</div>' + (p.late ? '<div>Pembayaran diterima lewat jatuh tempo.</div>' : '') + (p.catatan ? '<div>Catatan: ' + esc(p.catatan) + '</div>' : '') + '<div class="sign"><div>Pembayar<br><br>________________</div><div>Penerima<br><br>________________</div></div><div class="foot">Simpan bukti ini. Terhubung dengan nota ' + esc(tx.no) + '.</div></div>';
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
  SRB.printDocument = (html, u) => {
    let area = d.getElementById('print-area'); if (!area) { area = d.createElement('div'); area.id = 'print-area'; d.body.appendChild(area); }
    let ps = d.getElementById('page-style'); if (!ps) { ps = d.createElement('style'); ps.id = 'page-style'; d.head.appendChild(ps); }
    area.innerHTML = html;
    if (u === 'a5') ps.textContent = '@page{size:A5 portrait;margin:5mm 0}';
    else { // tinggi kertas thermal = tinggi isi nota
      area.style.cssText = 'display:block;position:absolute;left:-9999px;top:0';
      const mm = Math.ceil(Math.max(...Array.from(area.children, el => el.getBoundingClientRect().height)) * 25.4 / 96) + 2;
      area.style.cssText = '';
      ps.textContent = '@page{size:' + (u === '58' ? '58' : '80') + 'mm ' + mm + 'mm;margin:0}';
    }
    setTimeout(() => w.print(), 60);
  };
})(window, document);
