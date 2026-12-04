/* BON / Piutang: daftar, penerimaan cicilan, bukti pembayaran dan pengaturan rangkap. */
(function () {
  'use strict';
  if (!SRB.ok) return;
  const esc = SRB.esc, $ = id => document.getElementById(id);
  const get = no => SRB.db.get().tx.find(x => x.no === no && x.metode === 'BON');
  function copies(tx) { return '<label class="f">Rangkap yang dicetak<select id="bon-copy">' + (tx.bon.copies || SRB.bonCopies()).map((c,i) => '<option value="' + i + '">' + esc(c.warna + ' — ' + c.penerima) + '</option>').join('') + '<option value="all">Semua (3 rangkap)</option></select></label>'; }
  SRB.showBon = no => {
    const tx = get(no); if (!tx) return;
    const body = document.createElement('div'), balance = SRB.bonBalance(tx);
    body.innerHTML = '<div class="note"><b>' + esc(tx.pelanggan) + '</b> · ' + esc(tx.bon.telepon) + '<br>Jatuh tempo: ' + SRB.fmtDate(tx.bon.due) + ' · <b>' + SRB.bonStatus(tx) + '</b><br>Total ' + SRB.rp(tx.total) + ' · Dibayar ' + SRB.rp(SRB.bonPaid(tx)) + ' · Sisa <b>' + SRB.rp(balance) + '</b></div>' + copies(tx) + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0"><button class="btn" id="bon-print-nota">Cetak nota BON</button>' + (!tx.batal && balance ? '<button class="btn primary" id="bon-pay">Catat pembayaran ke-' + (tx.bon.payments.length + 1) + '</button>' : '') + '</div><h3>Riwayat pembayaran</h3><div class="tbl-wrap"><table><thead><tr><th>Bukti / Waktu</th><th>Metode / Kasir</th><th>Diterima</th><th>Sisa saat itu</th><th></th></tr></thead><tbody>' + tx.bon.payments.map((p,i) => '<tr><td>' + esc(p.id) + '<br><small>' + SRB.fmtDT(p.t) + (p.late ? ' · TERLAMBAT' : '') + '</small><br>' + esc(p.catatan || '') + '</td><td>' + SRB.metodeLabel(p.metode) + ' · ' + esc(p.by) + '<br>' + esc(p.ref) + '</td><td>' + SRB.rp(p.amount) + '</td><td>' + SRB.rp(p.after) + '</td><td><button class="btn sm" data-receipt="' + i + '">Cetak ' + (p.after === 0 ? 'pelunasan' : 'cicilan') + '</button></td></tr>').join('') + '</tbody></table></div>' + (!tx.bon.payments.length ? '<p class="mut">Belum ada pembayaran.</p>' : '') + (tx.batal ? '<p class="note warn">Nota dibatalkan. Dokumen cetak diberi tanda BATAL.</p>' : '');
    const receiptCards = document.createElement('div'); receiptCards.className = 'mobile-records receipt-mobile-list';
    receiptCards.innerHTML = tx.bon.payments.map((p,i) => '<article class="record-card"><div class="record-head"><h3>Pembayaran ke-' + (i+1) + '</h3><span class="badge ' + (p.after===0?'green':'amber') + '">' + (p.after===0?'LUNAS':'CICILAN') + '</span></div><small>' + SRB.fmtDT(p.t) + ' · ' + esc(p.id) + '</small><div class="record-amount">' + SRB.rp(p.amount) + '</div><div class="record-kv"><span>Sisa setelah bayar</span><b>' + SRB.rp(p.after) + '</b></div><div class="record-kv"><span>Metode</span><b>' + SRB.metodeLabel(p.metode) + '</b></div><div class="record-actions"><button class="btn" data-receipt="' + i + '">Cetak ' + (p.after===0?'pelunasan':'cicilan') + '</button></div></article>').join('');
    const paymentTable = body.querySelector('.tbl-wrap'); paymentTable.classList.add('has-mobile-records'); paymentTable.after(receiptCards);
    const detail = document.createElement('details'); detail.innerHTML = '<summary>Rincian barang (' + tx.items.length + ' jenis)</summary><div class="tbl-wrap"><table><thead><tr><th>Barang</th><th>Qty</th><th>Harga</th><th>Jumlah</th></tr></thead><tbody>' + tx.items.map(l => '<tr><td>' + esc(l[4] || l[0]) + '</td><td>' + SRB.num(l[1]) + ' ' + esc(l[5]) + '</td><td>' + SRB.rp(l[2]) + '</td><td>' + SRB.rp(l[1]*l[2]) + '</td></tr>').join('') + '</tbody></table></div>'; body.appendChild(detail);
    const modal = SRB.modal({ title: 'BON · ' + tx.no, wide: true, body, actions: [{ label: 'Tutup', cls: 'ghost' }] });
    body.querySelector('#bon-print-nota').onclick = () => SRB.printBon(tx, null, body.querySelector('#bon-copy').value);
    body.querySelectorAll('[data-receipt]').forEach(b => b.onclick = () => SRB.printBon(tx, tx.bon.payments[+b.dataset.receipt], body.querySelector('#bon-copy').value));
    const pay = body.querySelector('#bon-pay'); if (pay) pay.onclick = () => { modal.close(); paymentDialog(tx.no); };
  };
  SRB.payBon = no => paymentDialog(no);
  function paymentDialog(no) {
    const tx = get(no), sisa = SRB.bonBalance(tx), fourth = tx.bon.payments.length === 3;
    const body = document.createElement('div');
    body.innerHTML = '<div class="note">' + esc(tx.pelanggan) + ' · Sisa <b>' + SRB.rp(sisa) + '</b><br>Pembayaran ke-' + (tx.bon.payments.length + 1) + ' dari maksimal 4.' + (fourth ? ' <b>Wajib melunasi seluruh sisa.</b>' : '') + '<br>Jatuh tempo: ' + SRB.fmtDate(tx.bon.due) + '</div><label class="f">Nominal yang benar-benar diterima (Rp)<input id="bp-amount" type="number" min="1" max="' + sisa + '" step="1" value="' + (fourth ? sisa : '') + '"' + (fourth ? ' readonly' : '') + '></label><label class="f">Metode<select id="bp-method" aria-label="Metode pembayaran cicilan"><option value="T">Tunai</option><option value="B">Transfer</option><option value="Q">QRIS</option></select></label><label class="f" id="bp-ref-field">Referensi transfer / QRIS (wajib)<input id="bp-ref"></label><label class="f">Catatan (wajib bila terlambat)<textarea id="bp-note"></textarea></label><label style="display:flex;gap:8px;margin-top:12px"><input type="checkbox" id="bp-confirm">Saya sudah menerima uang / mengecek dana masuk.</label>';
    SRB.moneyField(body.querySelector('#bp-amount'));
    const method = body.querySelector('#bp-method'), refField = body.querySelector('#bp-ref-field'); refField.hidden = true; method.onchange = () => { refField.hidden = method.value === 'T'; };
    SRB.modal({ title: 'Terima pembayaran BON', body, actions: [{ label: 'Kembali', cls: 'ghost', onClick() { setTimeout(() => SRB.showBon(no), 0); } }, { label: 'Simpan pembayaran', cls: 'primary', onClick() {
      try {
        if (!body.querySelector('#bp-confirm').checked) throw new Error('Pastikan uang / dana sudah diterima');
        const result = SRB.receiveBon(no, { amount: SRB.moneyValue(body.querySelector('#bp-amount').value), metode: body.querySelector('#bp-method').value, ref: body.querySelector('#bp-ref').value, catatan: body.querySelector('#bp-note').value });
        SRB.toast(result.tx.lunas ? 'BON lunas. Kwitansi pelunasan siap dicetak.' : 'Cicilan tersimpan. Kwitansi siap dicetak.', 'ok');
        setTimeout(() => SRB.showBon(no), 0);
      } catch (e) { SRB.toast(e.message, 'err'); return false; }
    } }] });
  }
  if (!$('bon-rows')) return;
  function list() {
    const q = $('bon-q').value.trim().toLowerCase(), f = $('bon-filter').value;
    return SRB.db.get().tx.filter(x => x.metode === 'BON' && (!q || (x.no + ' ' + x.pelanggan + ' ' + x.bon.telepon).toLowerCase().includes(q)) && (f === 'all' || !x.batal && (f === 'paid' ? !SRB.bonBalance(x) : f === 'late' ? SRB.bonStatus(x) === 'TERLAMBAT' : SRB.bonBalance(x) > 0))).slice().reverse();
  }
  function render() {
    const all = list(), valid = all.filter(x => !x.batal);
    $('bon-summary').innerHTML = [['Total penjualan BON', valid.reduce((a,x) => a + x.total,0)], ['Uang sudah diterima', valid.reduce((a,x) => a + SRB.bonPaid(x),0)], ['Sisa piutang', valid.reduce((a,x) => a + SRB.bonBalance(x),0)]].map(([label,n]) => '<div><div class="sm-t mut">' + label + '</div><b style="font-size:20px">' + SRB.rp(n) + '</b></div>').join('');
    $('bon-rows').innerHTML = all.map(x => '<tr><td><b>' + esc(x.no) + '</b><br>' + esc(x.pelanggan) + '<br><small>' + esc(x.bon.telepon) + '</small></td><td>' + SRB.fmtDate(x.bon.due) + '</td><td>' + SRB.rp(x.total) + '</td><td>' + SRB.rp(SRB.bonPaid(x)) + '</td><td><b>' + SRB.rp(SRB.bonBalance(x)) + '</b></td><td>' + x.bon.payments.length + '/4</td><td><span class="badge ' + (SRB.bonStatus(x) === 'LUNAS' ? 'green' : 'amber') + '">' + SRB.bonStatus(x) + '</span></td><td><button class="btn sm" data-no="' + esc(x.no) + '">Detail / Bayar</button></td></tr>').join('') || '<tr><td colspan="8" class="empty">Tidak ada BON sesuai filter. Buat transaksi BON melalui halaman Kasir.</td></tr>';
    $('bon-cards').innerHTML = all.map(x => '<article class="record-card"><div class="record-head"><div><h3>' + esc(x.pelanggan) + '</h3><small>' + esc(x.no) + '</small></div><span class="badge ' + (SRB.bonStatus(x)==='LUNAS'?'green':'amber') + '">' + SRB.bonStatus(x) + '</span></div><div class="record-summary">Sisa tagihan</div><div class="record-amount">' + SRB.rp(SRB.bonBalance(x)) + '</div><div class="record-kv"><span>Jatuh tempo</span><b>' + SRB.fmtDate(x.bon.due) + '</b></div><div class="record-kv"><span>Pembayaran</span><b>' + x.bon.payments.length + ' dari 4 kali</b></div><div class="record-kv"><span>Sudah dibayar</span><b>' + SRB.rp(SRB.bonPaid(x)) + '</b></div><div class="record-actions">' + (!x.batal && SRB.bonBalance(x)>0 ? '<button class="btn primary" data-bon-pay="' + esc(x.no) + '">Terima pembayaran</button>' : '') + '<button class="btn" data-no="' + esc(x.no) + '">Detail &amp; kwitansi</button></div></article>').join('') || (SRB.db.get().tx.some(x => x.metode === 'BON') ? '<p class="empty">Tidak ada piutang sesuai filter.</p>' : '<p class="empty">Belum ada piutang pelanggan.</p>');
    $('bon-config').hidden = !SRB.isOwner();
  }
  $('bon-q').addEventListener('input',render); $('bon-filter').addEventListener('change',render);
  $('bon-rows').onclick = e => { const b = e.target.closest('[data-no]'); if (b) SRB.showBon(b.dataset.no); };
  $('bon-cards').onclick = e => { const pay=e.target.closest('[data-bon-pay]'), detail=e.target.closest('[data-no]'); if(pay) paymentDialog(pay.dataset.bonPay); else if(detail) SRB.showBon(detail.dataset.no); };
  $('bon-csv').onclick = () => SRB.csv([['Nota','Pelanggan','HP','Jatuh tempo','Total','Dibayar','Sisa','Jumlah pembayaran','Status']].concat(list().map(x => [x.no,x.pelanggan,x.bon.telepon,SRB.dayKey(x.bon.due),x.total,SRB.bonPaid(x),SRB.bonBalance(x),x.bon.payments.length,SRB.bonStatus(x)])), 'daftar-bon.csv');
  $('bon-config').onclick = () => {
    if (!SRB.isOwner()) return;
    const body = document.createElement('div');
    body.innerHTML = '<p>Sesuaikan warna dan penerima menurut kebiasaan toko. Berlaku untuk nota BON baru; nota lama mempertahankan pembagian rangkap saat transaksi dibuat.</p>' + SRB.bonCopies().map((c,i) => '<div class="row"><label class="f">Warna rangkap ' + (i+1) + '<input maxlength="30" id="bc-w' + i + '" value="' + esc(c.warna) + '"></label><label class="f">Penerima<input maxlength="60" id="bc-p' + i + '" value="' + esc(c.penerima) + '"></label></div>').join('') + '<p class="sm-t mut">Label warna tercetak pada dokumen. Gunakan kertas NCR rangkap tiga untuk salinan fisik berwarna atau pilih cetak semua rangkap. Printer thermal tidak menghasilkan kertas berwarna.</p>';
    SRB.modal({ title: 'Pembagian 3 rangkap nota', body, actions: [{label:'Batal',cls:'ghost'}, {label:'Simpan pembagian',cls:'primary',onClick() {
      const result = [0,1,2].map(i => ({ warna: body.querySelector('#bc-w'+i).value.trim(), penerima: body.querySelector('#bc-p'+i).value.trim() }));
      if (result.some(c => !c.warna || !c.penerima)) { SRB.toast('Isi semua warna dan penerima','err'); return false; }
      const st = SRB.settings(), old = st.bonCopies; st.bonCopies = result;
      try { SRB.db.save(); } catch(e) { st.bonCopies = old; SRB.toast('Pengaturan gagal disimpan','err'); return false; }
    }}] });
  };
  window.addEventListener('srb:update',render); render();
})();
