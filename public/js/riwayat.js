/* TB SRB - riwayat.js : daftar nota, detail, cetak ulang */
(function () {
  'use strict';
  if (!SRB.ok) return;
  const $ = id => document.getElementById(id), PER = 25, owner = SRB.isOwner();
  let page = 0;
  $('d2').value = SRB.inputDate(Date.now()); $('d1').value = SRB.inputDate(SRB.addDays(Date.now(), -6));
  if (new URLSearchParams(location.search).get('status') === 'pending') {
    $('status').value = 'pending';
    $('d1').value = '';
  }
  ['q', 'd1', 'd2', 'm', 'status'].forEach(id => $(id).addEventListener('input', () => { page = 0; render(); }));
  $('prev').addEventListener('click', () => { page--; render(); }); $('next').addEventListener('click', () => { page++; render(); });
  const mb = { T: 'green', B: 'blue', Q: 'amber', BON: 'amber' };
  function list() {
    const from = $('d1').value ? SRB.parseDate($('d1').value) : 0, to = $('d2').value ? SRB.addDays(SRB.parseDate($('d2').value), 1) : Infinity, tk = SRB.tokens($('q').value), m = $('m').value;
    return SRB.db.get().tx.filter(x => SRB.matchesStatus(x, $('status').value)).filter(x => x.t >= from && x.t < to && (!m || x.metode === m) && (!tk.length || SRB.matchAll(x.no + ' ' + x.pelanggan, tk))).reverse();
  }
  function render() {
    const all = list(), pages = Math.max(1, Math.ceil(all.length / PER)); page = Math.max(0, Math.min(page, pages - 1));
    const valid = all.filter(SRB.counted), nb = all.filter(x => x.batal).length, np = all.filter(x => !x.batal && x.metode !== 'BON' && x.lunas === false).length;
    $('s-n').textContent = SRB.num(valid.length) + (nb ? ' (+' + nb + ' batal)' : '') + (np ? ' (+' + np + ' menunggu bayar)' : ''); $('s-t').textContent = SRB.rp(valid.reduce((a, x) => a + x.total, 0));
    $('rows').innerHTML = all.slice(page * PER, page * PER + PER).map(x => {
      const v = !!x.batal;
      return '<tr' + (v ? ' class="void"' : '') + '><td class="nowrap"><b class="hc-link" data-hc="nota" data-no="' + SRB.esc(x.no) + '">' + SRB.esc(x.no) + '</b>' + (v ? ' <span class="badge red">BATAL</span>' : '') + (!v && x.lunas === false ? ' <span class="badge amber">' + (x.metode === 'BON' ? SRB.bonStatus(x) : 'MENUNGGU BAYAR') + '</span>' : '') + '</td><td class="nowrap">' + SRB.fmtDT(x.t) + '</td><td>' + SRB.esc(x.pelanggan) + '</td><td class="c">' + x.items.length + '</td><td><span class="badge ' + mb[x.metode] + '">' + SRB.metodeLabel(x.metode) + '</span></td><td>' + SRB.esc(x.kasir) + '</td><td class="r num"><b>' + SRB.rp(x.total) + '</b></td><td class="r nowrap"><button class="btn sm" data-a="det" data-n="' + x.no + '">Detail</button>' + (v ? '' : ' <button class="btn sm" data-a="prt" data-n="' + x.no + '" title="Cetak ulang">' + SRB.icon('printer', 14) + '</button>') + (!v && x.metode !== 'BON' && x.lunas === false ? ' <button class="btn sm green" data-a="pay" data-n="' + x.no + '">Konfirmasi lunas</button>' : '') + (owner && !v && !x.lunas && !(x.metode === 'BON' && SRB.bonPaid(x)>0) ? ' <button class="btn sm danger" data-a="void" data-n="' + x.no + '" title="Batalkan transaksi yang belum dibayar">Batalkan</button>' : '') + '</td></tr>';
    }).join('') || '<tr><td colspan="8" class="empty">Tidak ada nota pada filter ini.</td></tr>';
    $('history-cards').innerHTML = all.slice(page * PER,page * PER + PER).map(x => '<details class="record-card audit-history"><summary class="record-head"><div><h3>' + SRB.esc(x.pelanggan) + '</h3><small>' + SRB.esc(x.no) + '</small></div><span class="badge ' + (x.batal?'red':x.lunas===false?'amber':'green') + '">' + (x.batal?'BATAL':x.metode==='BON'?SRB.bonStatus(x):x.lunas===false?'BELUM DIBAYAR':'LUNAS') + '</span><strong>' + SRB.rp(x.total) + '</strong></summary><div class="record-kv"><span>' + SRB.fmtDT(x.t) + '</span><b>' + SRB.metodeLabel(x.metode) + '</b></div><div class="record-kv"><span>Barang</span><b>' + x.items.length + ' jenis</b></div><div class="record-actions"><button class="btn primary" data-a="det" data-n="' + SRB.esc(x.no) + '">Lihat detail</button>' + (!x.batal ? '<button class="btn" data-a="prt" data-n="' + SRB.esc(x.no) + '">Cetak nota</button>' : '') + (!x.batal && x.metode!=='BON' && x.lunas===false ? '<button class="btn green" data-a="pay" data-n="' + SRB.esc(x.no) + '">Konfirmasi pembayaran</button>' : '') + (owner && !x.batal && x.lunas && x.metode!=='BON' ? '<button class="btn" data-a="return" data-n="'+SRB.esc(x.no)+'">Retur barang</button>':'') + '</div>' + (owner && !x.batal && !x.lunas && !(x.metode === 'BON' && SRB.bonPaid(x)>0) ? '<details><summary>Tindakan lainnya</summary><button class="btn danger" data-a="void" data-n="' + SRB.esc(x.no) + '">Batalkan nota</button></details>' : '') + '</details>').join('') || '<p class="empty">Tidak ada nota sesuai filter.</p>';
    $('info').textContent = 'Halaman ' + (page + 1) + ' dari ' + pages; $('prev').disabled = page === 0; $('next').disabled = page >= pages - 1;
  }
  const handleRecord = e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const tx = SRB.db.get().tx.find(x => x.no === b.dataset.n); if (!tx) return;
    if (b.dataset.a === 'prt') return SRB.printNota(tx);
    if (b.dataset.a === 'void') return voidDialog(tx);
    if (b.dataset.a === 'pay') return payDialog(tx);
    if (b.dataset.a === 'return') { location.href='operasional.html?nota='+encodeURIComponent(tx.no); return; }
    if (tx.metode === 'BON') return SRB.showBon(tx.no);
    const rows = tx.items.map(l => { const p = SRB.P(l[0]); return '<tr><td>' + SRB.esc(l[4] || (p ? p.nama : l[0])) + '</td><td class="r num">' + SRB.num(l[1]) + ' ' + SRB.esc(l[5] || (p ? p.satuan : '')) + '</td><td class="r num">' + SRB.rp(l[2]) + '</td><td class="r num">' + SRB.rp(l[1] * l[2]) + '</td></tr>'; }).join('');
    SRB.modal({ title: 'Nota ' + tx.no, wide: true, body: (tx.batal ? '<div class="note warn" style="margin-bottom:10px"><b>NOTA DIBATALKAN</b> · ' + SRB.fmtDT(tx.batal.t) + ' oleh ' + SRB.esc(tx.batal.by) + '<br>Alasan: ' + SRB.esc(tx.batal.alasan) + '<br>Stok sudah dikembalikan; nota ini tidak dihitung di laporan.</div>' : '') + '<div class="note mb">' + SRB.esc(SRB.paymentDescription(tx)) + '</div><div class="sm-t mut" style="margin-bottom:8px">' + SRB.fmtDT(tx.t) + ' · Kasir: ' + SRB.esc(tx.kasir) + ' · Pelanggan: ' + SRB.esc(tx.pelanggan) + ' · ' + SRB.metodeLabel(tx.metode) + (tx.ref ? ' (' + SRB.esc(tx.ref) + ')' : '') + '</div><div class="tbl-wrap"><table><thead><tr><th>Barang</th><th class="r">Qty</th><th class="r">Harga</th><th class="r">Jumlah</th></tr></thead><tbody>' + rows + '</tbody></table></div><div style="text-align:right;margin-top:10px">' + (tx.diskon ? 'Diskon: -' + SRB.rp(tx.diskon) + '<br>' : '') + (tx.ongkir ? 'Ongkir: ' + SRB.rp(tx.ongkir) + (tx.alamat ? ' (' + SRB.esc(tx.alamat) + ')' : '') + '<br>' : '') + '<b style="font-size:18px">Total: ' + SRB.rp(tx.total) + '</b></div>', actions: (owner && !tx.batal && tx.lunas && tx.metode !== 'BON' ? [{label:'Retur barang', cls:'danger', onClick() { location.href='operasional.html?nota='+encodeURIComponent(tx.no); }}] : []).concat(tx.batal ? [] : [{ label: SRB.icon('printer', 16) + ' Cetak ulang', cls: 'primary', close: false, onClick() { SRB.printNota(tx); } }]).concat([{ label: 'Tutup', cls: 'ghost' }]) });
  };
  $('rows').addEventListener('click',handleRecord); $('history-cards').addEventListener('click',handleRecord);
  function payDialog(tx) {
    const body = document.createElement('div');
    body.innerHTML = '<div class="note" style="margin-bottom:10px">Nota <b>' + SRB.esc(tx.no) + '</b> · ' + SRB.rp(tx.total) + ' · ' + SRB.metodeLabel(tx.metode) + '. Pastikan dana benar-benar sudah masuk di mutasi rekening / aplikasi QRIS.</div><label class="f">Referensi / 4 digit akhir / nama pengirim (wajib)<input id="p-r" placeholder="mis. 8812"></label>';
    SRB.modal({ title: 'Konfirmasi pembayaran', body, actions: [{ label: 'Batal', cls: 'ghost' }, { label: 'Dana sudah masuk', cls: 'primary', onClick() {
      try { SRB.confirmPayment(tx.no, body.querySelector('#p-r').value); SRB.toast('Nota ' + tx.no + ' lunas', 'ok'); } catch (err) { SRB.toast(err.message, 'err'); return false; }
    } }] });
  }
  function voidDialog(tx) {
    const body = document.createElement('div');
    body.innerHTML = '<div class="note warn" style="margin-bottom:10px">Nota <b>' + SRB.esc(tx.no) + '</b> (' + SRB.rp(tx.total) + ', ' + tx.items.length + ' jenis barang) akan dibatalkan. Stok semua barang di nota ini <b>dikembalikan</b> dan nota tidak dihitung lagi di laporan. Tindakan ini tidak bisa diurungkan.</div><label class="f">Alasan pembatalan (wajib)<input id="v-a" placeholder="mis. transaksi belum jadi / salah input" autocomplete="off"></label>';
    SRB.modal({ title: 'Batalkan Nota Belum Dibayar', body, actions: [{ label: 'Kembali', cls: 'ghost' }, { label: 'Batalkan nota & kembalikan stok', cls: 'danger', onClick() {
      try { SRB.voidTx(tx.no, body.querySelector('#v-a').value); SRB.toast('Nota ' + tx.no + ' dibatalkan, stok dikembalikan', 'ok'); } catch (err) { SRB.toast(err.message, 'err'); return false; }
    } }] });
    setTimeout(() => { const i = body.querySelector('#v-a'); if (i) i.focus(); }, 60);
  }
  $('xlsx').addEventListener('click', () => {
    const d1 = $('d1').value, d2 = $('d2').value, m = $('m').value, q = $('q').value.trim();
    SRB.excel.nota(list(), { label: 'Periode ' + (d1 ? SRB.fmtDate(SRB.parseDate(d1)) : 'awal') + ' s/d ' + (d2 ? SRB.fmtDate(SRB.parseDate(d2)) : 'sekarang') + (m ? ' · ' + SRB.metodeLabel(m) : '') + (q ? ' · cari "' + q + '"' : '') });
  });
  window.addEventListener('srb:update', render);
  render();
})();
