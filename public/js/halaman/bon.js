/* BON Pelanggan: daftar, penerimaan cicilan, bukti pembayaran dan pengaturan rangkap. */
(function () {
  'use strict';
  if (!SRB.ok) return;
  const esc = SRB.esc, $ = id => document.getElementById(id);
  const get = no => SRB.db.get().tx.find(x => x.no === no && x.metode === 'BON');
  function timelineHtml(tx) {
    const c = SRB.bonCredit(SRB.custOf(tx));
    const head = '<div class="bon-credit ' + (c.k === 'A' || c.k === 'B' ? 'good' : c.k === 'C' ? 'mid' : c.k === 'D' ? 'bad' : 'good') + '"><div><small>Catatan kredit pelanggan</small><b>Kategori ' + c.k + ' · ' + c.label + ' · skor ' + c.score + '/100</b></div><div class="bon-credit-kv"><span>' + c.nota + ' nota BON, ' + c.lunas + ' lunas</span><span>Tepat waktu ' + c.ontime + ' · Terlambat ' + (c.late + c.overdue) + (c.lateDays ? ' (total ' + c.lateDays + ' hari)' : '') + '</span></div></div>';
    const rows = SRB.bonSlots(tx).map(sl => {
      const when = SRB.fmtDate(sl.due), name = sl.i === 0 ? 'Pembayaran awal' : sl.i === 3 ? 'Pembayaran ke-4 (lunas)' : 'Pembayaran ke-' + (sl.i + 1);
      let sub, amt, cls;
      if (sl.state === 'ok') { sub = (sl.i === 0 ? 'Dibayar ' : 'Dibayar tepat waktu ') + SRB.fmtDate(sl.p.t); amt = SRB.rp(sl.p.amount); cls = 'ok'; }
      else if (sl.state === 'late') { sub = 'Terlambat bayar pada tanggal ' + SRB.fmtDate(sl.p.t) + ' (' + sl.daysLate + ' hari)'; amt = SRB.rp(sl.p.amount); cls = 'late'; }
      else if (sl.state === 'overdue') { sub = 'Belum dibayar, terlambat ' + sl.daysLate + ' hari'; amt = SRB.rp(sl.plan); cls = 'late'; }
      else { sub = 'Belum dibayar · perkiraan'; amt = SRB.rp(sl.plan); cls = 'next'; }
      return '<div class="bon-tl ' + cls + '"><i class="bon-tl-dot"></i><div class="bon-tl-main"><b>' + name + '</b><small>Jatuh tempo ' + when + '</small><small class="bon-tl-sub">' + esc(sub) + '</small></div><div class="bon-tl-amt">' + amt + '</div></div>';
    }).join('');
    return head + '<h3 class="bon-tl-h">Timeline tenor</h3><div class="bon-tl-list">' + rows + '</div>';
  }
  function copies(tx) { return '<label class="f">Rangkap yang dicetak<select id="bon-copy">' + (tx.bon.copies || SRB.bonCopies()).map((c,i) => '<option value="' + i + '">' + esc(c.warna + ' — ' + c.penerima) + '</option>').join('') + '<option value="all">Semua (3 rangkap)</option></select></label>'; }
  SRB.showBon = no => {
    const tx = get(no); if (!tx) return;
    const body = document.createElement('div'), balance = SRB.bonBalance(tx);
    body.innerHTML = '<div class="note"><b>' + esc(tx.pelanggan) + '</b> · ' + esc(tx.bon.telepon) + '<br>Jatuh tempo: ' + SRB.fmtDate(tx.bon.due) + ' · <b>' + SRB.bonStatus(tx) + '</b><br>Total ' + SRB.rp(tx.total) + ' · Dibayar ' + SRB.rp(SRB.bonPaid(tx)) + ' · Sisa <b>' + SRB.rp(balance) + '</b></div>' + timelineHtml(tx) + copies(tx) + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0"><button class="btn" id="bon-print-nota">Cetak nota BON</button>' + (!tx.batal && balance ? '<button class="btn primary" id="bon-pay">Catat pembayaran ke-' + (tx.bon.payments.length + 1) + '</button>' : '') + '</div><h3>Riwayat pembayaran</h3><div class="tbl-wrap"><table><thead><tr><th>Bukti / Waktu</th><th>Metode / Kasir</th><th>Diterima</th><th>Sisa saat itu</th><th></th></tr></thead><tbody>' + tx.bon.payments.map((p,i) => '<tr><td>' + esc(p.id) + '<br><small>' + SRB.fmtDT(p.t) + (p.late ? ' · TERLAMBAT' : '') + '</small><br>' + esc(p.catatan || '') + '</td><td>' + SRB.metodeLabel(p.metode) + ' · ' + esc(p.by) + '<br>' + esc(p.ref) + '</td><td>' + SRB.rp(p.amount) + '</td><td>' + SRB.rp(p.after) + '</td><td><button class="btn sm" data-receipt="' + i + '">Cetak ' + (p.after === 0 ? 'pelunasan' : 'cicilan') + '</button></td></tr>').join('') + '</tbody></table></div>' + (!tx.bon.payments.length ? '<p class="mut">Belum ada pembayaran.</p>' : '') + (tx.batal ? '<p class="note warn">Nota dibatalkan. Dokumen cetak diberi tanda BATAL.</p>' : '');
    const receiptCards = document.createElement('div'); receiptCards.className = 'mobile-records receipt-mobile-list';
    receiptCards.innerHTML = tx.bon.payments.map((p,i) => '<article class="record-card"><div class="record-head"><h3>Pembayaran ke-' + (i+1) + '</h3><span class="badge ' + (p.after===0?'green':'amber') + '">' + (p.after===0?'LUNAS':'CICILAN') + '</span></div><small>' + SRB.fmtDT(p.t) + ' · ' + esc(p.id) + '</small><div class="record-amount">' + SRB.rp(p.amount) + '</div><div class="record-kv"><span>Sisa setelah bayar</span><b>' + SRB.rp(p.after) + '</b></div><div class="record-kv"><span>Metode</span><b>' + SRB.metodeLabel(p.metode) + '</b></div><div class="record-actions"><button class="btn" data-receipt="' + i + '">Cetak ' + (p.after===0?'pelunasan':'cicilan') + '</button></div></article>').join('');
    const paymentTable = body.querySelector('.tbl-wrap'); paymentTable.classList.add('has-mobile-records'); paymentTable.after(receiptCards);
    const detail = document.createElement('details'); detail.innerHTML = '<summary>Rincian barang (' + tx.items.length + ' jenis)</summary><div class="tbl-wrap"><table><thead><tr><th>Barang</th><th>Qty</th><th>Harga</th><th>Jumlah</th></tr></thead><tbody>' + tx.items.map(l => '<tr><td>' + esc(l[4] || l[0]) + '</td><td>' + SRB.num(l[1]) + ' ' + esc(l[5]) + '</td><td>' + SRB.rp(l[2]) + '</td><td>' + SRB.rp(l[1]*l[2]) + '</td></tr>').join('') + '</tbody></table></div>'; body.appendChild(detail);
    const modal = SRB.modal({ title: 'BON · ' + tx.no, wide: true, body, actions: [{ label: 'Tutup', cls: 'ghost' }].concat(!tx.batal && balance > 0 ? [{ label: 'Tagih via WhatsApp', cls: 'primary', close: false, onClick() { SRB.tagihBon(tx.no); } }] : []) });
    body.querySelector('#bon-print-nota').onclick = () => SRB.printBon(tx, null, body.querySelector('#bon-copy').value);
    body.querySelectorAll('[data-receipt]').forEach(b => b.onclick = () => SRB.printBon(tx, tx.bon.payments[+b.dataset.receipt], body.querySelector('#bon-copy').value));
    const pay = body.querySelector('#bon-pay'); if (pay) pay.onclick = () => { modal.close(); paymentDialog(tx.no); };
  };
  SRB.payBon = no => paymentDialog(no);
  function paymentDialog(no) {
    const tx = get(no), sisa = SRB.bonBalance(tx), fourth = tx.bon.payments.length === 3;
    const others = SRB.bonOpenFor(tx).filter(x => x.no !== tx.no), semua = others.reduce((a, x) => a + SRB.bonBalance(x), sisa);
    const body = document.createElement('div');
    body.innerHTML = '<div class="note">' + esc(tx.pelanggan) + ' · Sisa <b>' + SRB.rp(sisa) + '</b><br>Pembayaran ke-' + (tx.bon.payments.length + 1) + ' dari maksimal 4.' + (fourth ? ' <b>Wajib melunasi seluruh sisa' + (others.length ? ' (boleh lebih, kelebihannya masuk ke nota berikutnya)' : '') + '.</b>' : '') + '<br>Jatuh tempo: ' + SRB.fmtDate(tx.bon.due) + (others.length ? '<br>Pelanggan ini masih punya ' + others.length + ' nota BON lain (' + others.map(x => esc(x.no) + ' sisa ' + SRB.rp(SRB.bonBalance(x))).join(', ') + '). Total sisa semua nota <b>' + SRB.rp(semua) + '</b>. <b>Kelebihan bayar otomatis masuk ke nota berikutnya.</b>' : '') + '</div><label class="f">Nominal yang benar-benar diterima (Rp)<input id="bp-amount" type="number" min="1" max="' + semua + '" step="1" value="' + (fourth ? sisa : '') + '"></label><div class="sm-t" id="bp-alloc" aria-live="polite"></div><label class="f">Metode<select id="bp-method" aria-label="Metode pembayaran cicilan"><option value="T">Tunai</option><option value="B">Transfer</option><option value="Q">QRIS</option></select></label><label class="f" id="bp-ref-field">Referensi transfer / QRIS (wajib)<input id="bp-ref"></label><label class="f">Catatan (wajib bila terlambat)<textarea id="bp-note"></textarea></label><label style="display:flex;gap:8px;margin-top:12px"><input type="checkbox" id="bp-confirm">Saya sudah menerima uang / mengecek dana masuk.</label>';
    SRB.moneyField(body.querySelector('#bp-amount'));
    const alloc = () => {
      let rest = SRB.moneyValue(body.querySelector('#bp-amount').value) || 0; const out = [];
      if (rest > sisa) { out.push(esc(tx.no) + ': ' + SRB.rp(sisa) + ' (lunas)'); rest -= sisa; for (const x of others) { if (rest <= 0) break; const b = SRB.bonBalance(x), part = Math.min(rest, b); out.push(esc(x.no) + ': ' + SRB.rp(part) + (part === b ? ' (lunas)' : ' · sisa ' + SRB.rp(b - part))); rest -= part; } }
      body.querySelector('#bp-alloc').innerHTML = out.length ? '<b>Pembagian pembayaran:</b> ' + out.join(' · ') + (rest > 0 ? ' · <span style="color:var(--red)">lebih ' + SRB.rp(rest) + ' dari total sisa BON</span>' : '') : '';
    };
    body.querySelector('#bp-amount').addEventListener('input', alloc);
    const method = body.querySelector('#bp-method'), refField = body.querySelector('#bp-ref-field'); refField.hidden = true; method.onchange = () => { refField.hidden = method.value === 'T'; };
    SRB.modal({ title: 'Terima pembayaran BON', body, actions: [{ label: 'Kembali', cls: 'ghost', onClick() { setTimeout(() => SRB.showBon(no), 0); } }, { label: 'Simpan pembayaran', cls: 'primary', onClick() {
      try {
        if (!body.querySelector('#bp-confirm').checked) throw new Error('Pastikan uang / dana sudah diterima');
        const result = SRB.receiveBon(no, { amount: SRB.moneyValue(body.querySelector('#bp-amount').value), metode: body.querySelector('#bp-method').value, ref: body.querySelector('#bp-ref').value, catatan: body.querySelector('#bp-note').value });
        const moved = result.alokasi && result.alokasi.length ? ' Kelebihan ' + result.alokasi.map(a => SRB.rp(a.amount) + ' masuk ke ' + a.no).join(', ') + '.' : '';
        SRB.toast((result.tx.lunas ? 'BON lunas. Kwitansi pelunasan siap dicetak.' : 'Cicilan tersimpan. Kwitansi siap dicetak.') + moved, 'ok');
        setTimeout(() => SRB.showBon(no), 0);
      } catch (e) { SRB.toast(e.message, 'err'); return false; }
    } }] });
  }
  if (!$('bon-rows')) return;

  /* ---- Jatuh tempo, kalender, dan tagihan WhatsApp ---- */
  const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const open = x => !x.batal && SRB.bonBalance(x) > 0;
  const unpaid = x => SRB.bonSlots(x).filter(sl => !sl.p && sl.i > 0);          // cicilan yang belum dibayar beserta tanggal jatuh temponya
  const nextDue = x => { const u = unpaid(x)[0]; return u ? u.due : x.bon.due; };
  const today = SRB.dayKey(Date.now());
  // Filter tanggal jatuh tempo (kolom Dari / s/d, sama seperti Riwayat Nota)
  const inRange = x => { const d1 = $('bon-d1').value, d2 = $('bon-d2').value; if (!d1 && !d2) return true; return open(x) && unpaid(x).some(sl => { const k = SRB.dayKey(sl.due); return (!d1 || k >= d1) && (!d2 || k <= d2); }); };
  const rangeNote = () => {
    const d1 = $('bon-d1').value, d2 = $('bon-d2').value, el = $('bon-due-note'); if (!el) return;
    if (!d1 && !d2) { el.hidden = true; return; }
    const rows = SRB.db.get().tx.filter(x => x.metode === 'BON' && inRange(x)), total = rows.reduce((a, x) => a + SRB.bonBalance(x), 0), lbl = d1 === d2 ? 'pada ' + SRB.fmtDate(new Date(d1 + 'T00:00')) + (d1 === today ? ' (hari ini)' : '') : 'pada periode ini';
    el.hidden = false; el.className = 'note' + (rows.length ? ' warn' : ''); el.innerHTML = rows.length ? '<b>' + rows.length + ' BON jatuh tempo ' + lbl + '</b> · sisa tagihan ' + SRB.rp(total) + '. Tekan <b>Tagih</b> untuk mengirim pengingat lewat WhatsApp.' : 'Tidak ada BON yang jatuh tempo ' + lbl + '.';
  };
  // Pesan tagihan WhatsApp: sopan dan lengkap (rincian barang, total, sisa, jatuh tempo, cara bayar)
  const waPhone = t => { const d = String(t || '').replace(/\D/g, ''); return d ? (d.startsWith('62') ? d : '62' + d.replace(/^0/, '')) : ''; };
  function tagihText(x) {
    const st = SRB.settings(), toko = 'TB Sumber Rezeki Berkah', bal = SRB.bonBalance(x), bank = st.bank || {}, nd = nextDue(x), tel = Date.now() > nd + 864e5 - 1;
    const late = tel ? Math.max(1, Math.round((Date.now() - nd) / 864e5)) : 0;
    const items = x.items.map((l, i) => { const p = SRB.P(l[0]); return (i + 1) + '. ' + String(l[4] || (p ? p.nama : l[0])).replace(/ · Warna .*$/, '') + ' – ' + SRB.num(l[1]) + ' ' + (l[5] || (p ? p.satuan : '')) + ' x ' + SRB.rp(l[2]) + ' = ' + SRB.rp(Math.round(l[1] * l[2])); });
    return 'Yth. Bapak/Ibu ' + x.pelanggan + ',\n\nSalam dari *' + toko + '*. Terima kasih atas kepercayaan Bapak/Ibu berbelanja di toko kami.\n\n' +
      (tel ? 'Dengan hormat, kami mengingatkan bahwa tagihan BON berikut telah melewati jatuh tempo ' + late + ' hari.' : 'Dengan hormat, kami mengingatkan tagihan BON berikut akan / sedang jatuh tempo.') + '\n\n*RINCIAN TAGIHAN*\nNo. Nota: ' + x.no + '\nTanggal belanja: ' + SRB.fmtDate(x.t) + '\n\n*Barang yang dibeli:*\n' + items.join('\n') +
      '\n\nTotal belanja: ' + SRB.rp(x.total) + '\nSudah dibayar: ' + SRB.rp(SRB.bonPaid(x)) + ' (' + x.bon.payments.length + ' kali bayar)\n*Sisa tagihan: ' + SRB.rp(bal) + '*\nJatuh tempo: ' + SRB.fmtDate(nd) + (tel ? ' (terlambat ' + late + ' hari)' : '') + '\nBatas lunas: ' + SRB.fmtDate(x.bon.due) +
      '\n\nPembayaran dapat dilakukan tunai di toko' + (bank.nama && bank.rek ? ' atau transfer ke ' + bank.nama + ' ' + bank.rek + (bank.an ? ' a.n. ' + bank.an : '') : '') + '.\nMohon konfirmasi apabila Bapak/Ibu sudah melakukan pembayaran, dan abaikan pesan ini bila sudah dibayar.\n\nAtas perhatian dan kerja samanya kami ucapkan terima kasih.\nHormat kami,\n*' + toko + '*' + (st.toko.telp ? '\nTelp. ' + st.toko.telp : '');
  }
  SRB.tagihBon = no => {
    const x = get(no); if (!x) return; if (!open(x)) { SRB.toast('BON ini sudah lunas atau dibatalkan', 'err'); return; }
    const tel = waPhone(x.bon.telepon);
    window.open('https://wa.me/' + tel + '?text=' + encodeURIComponent(tagihText(x)), '_blank', 'noopener');
    SRB.toast('WhatsApp dibuka dengan pesan tagihan untuk ' + x.pelanggan + '. Periksa pesannya lalu tekan Kirim.', 'ok');
  };
  function list() {
    const q = $('bon-q').value.trim().toLowerCase(), f = $('bon-filter').value;
    return SRB.db.get().tx.filter(x => x.metode === 'BON' && (!q || (x.no + ' ' + x.pelanggan + ' ' + x.bon.telepon).toLowerCase().includes(q)) && inRange(x) && (f === 'all' || !x.batal && (f === 'paid' ? !SRB.bonBalance(x) : f === 'late' ? SRB.bonStatus(x) === 'TERLAMBAT' : SRB.bonBalance(x) > 0))).slice().reverse();
  }
  function render() {
    const all = list(), valid = all.filter(x => !x.batal);
    $('bon-summary').innerHTML = [['Total penjualan BON', valid.reduce((a,x) => a + x.total,0)], ['Uang sudah diterima', valid.reduce((a,x) => a + SRB.bonPaid(x),0)], ['Sisa tagihan', valid.reduce((a,x) => a + SRB.bonBalance(x),0)]].map(([label,n]) => '<div><div class="sm-t mut">' + label + '</div><b style="font-size:20px">' + SRB.rp(n) + '</b></div>').join('');
    $('bon-rows').innerHTML = all.map(x => '<tr><td><b>' + esc(x.no) + '</b><br>' + esc(x.pelanggan) + '<br><small>' + esc(x.bon.telepon) + '</small></td><td>' + (open(x) ? SRB.fmtDate(nextDue(x)) + '<br><small class="mut">lunas paling lambat ' + SRB.fmtDate(x.bon.due) + '</small>' : SRB.fmtDate(x.bon.due)) + '</td><td>' + SRB.rp(x.total) + '</td><td>' + SRB.rp(SRB.bonPaid(x)) + '</td><td><b>' + SRB.rp(SRB.bonBalance(x)) + '</b></td><td>' + x.bon.payments.length + '/4</td><td><span class="badge ' + (SRB.bonStatus(x) === 'LUNAS' ? 'green' : 'amber') + '">' + SRB.bonStatus(x) + '</span></td><td class="nowrap"><button class="btn sm" data-no="' + esc(x.no) + '">Detail / Bayar</button>' + (open(x) ? ' <button class="btn sm wa-btn" data-wa="' + esc(x.no) + '" data-no-icon><img src="assets/ikon/whatsapp.png" alt="" width="16" height="16" class="wa-ic">Tagih</button>' : '') + '</td></tr>').join('') || '<tr><td colspan="8" class="empty">Tidak ada BON sesuai filter. Buat transaksi BON melalui halaman Kasir.</td></tr>';
    $('bon-cards').innerHTML = all.map(x => '<article class="record-card"><div class="record-head"><div><h3>' + esc(x.pelanggan) + '</h3><small>' + esc(x.no) + '</small></div><span class="badge ' + (SRB.bonStatus(x)==='LUNAS'?'green':'amber') + '">' + SRB.bonStatus(x) + '</span></div><div class="record-summary">Sisa tagihan</div><div class="record-amount">' + SRB.rp(SRB.bonBalance(x)) + '</div><div class="record-kv"><span>Jatuh tempo</span><b>' + SRB.fmtDate(x.bon.due) + '</b></div><div class="record-kv"><span>Pembayaran</span><b>' + x.bon.payments.length + ' dari 4 kali</b></div><div class="record-kv"><span>Sudah dibayar</span><b>' + SRB.rp(SRB.bonPaid(x)) + '</b></div><div class="record-actions">' + (!x.batal && SRB.bonBalance(x)>0 ? '<button class="btn primary" data-bon-pay="' + esc(x.no) + '">Terima pembayaran</button><button class="btn wa-btn" data-wa="' + esc(x.no) + '" data-no-icon><img src="assets/ikon/whatsapp.png" alt="" width="18" height="18" class="wa-ic">Tagih via WhatsApp</button>' : '') + '<button class="btn" data-no="' + esc(x.no) + '">Detail &amp; kwitansi</button></div></article>').join('') || (SRB.db.get().tx.some(x => x.metode === 'BON') ? '<p class="empty">Tidak ada tagihan sesuai filter.</p>' : '<p class="empty">Belum ada tagihan pelanggan.</p>');
    $('bon-config').hidden = !SRB.isKepala();
    rangeNote();
  }
  ['bon-d1', 'bon-d2'].forEach(id => $(id).addEventListener('change', render));
  $('bon-hari').onclick = () => { $('bon-d1').value = today; $('bon-d2').value = today; render(); };
  $('bon-semua').onclick = () => { $('bon-d1').value = ''; $('bon-d2').value = ''; render(); };
  $('bon-q').addEventListener('input',render); $('bon-filter').addEventListener('change',render);
  $('bon-rows').onclick = e => { const w = e.target.closest('[data-wa]'); if (w) return SRB.tagihBon(w.dataset.wa); const b = e.target.closest('[data-no]'); if (b) SRB.showBon(b.dataset.no); };
  $('bon-cards').onclick = e => { const w = e.target.closest('[data-wa]'); if (w) return SRB.tagihBon(w.dataset.wa); const pay=e.target.closest('[data-bon-pay]'), detail=e.target.closest('[data-no]'); if(pay) paymentDialog(pay.dataset.bonPay); else if(detail) SRB.showBon(detail.dataset.no); };
  $('bon-csv').onclick = () => SRB.csv([['Nota','Pelanggan','HP','Jatuh tempo','Total','Dibayar','Sisa','Jumlah pembayaran','Status']].concat(list().map(x => [x.no,x.pelanggan,x.bon.telepon,SRB.dayKey(x.bon.due),x.total,SRB.bonPaid(x),SRB.bonBalance(x),x.bon.payments.length,SRB.bonStatus(x)])), 'daftar-bon.csv');
  $('bon-config').onclick = () => {
    if (!SRB.isKepala()) return;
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
