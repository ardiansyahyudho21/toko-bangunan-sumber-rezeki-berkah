/* TB SRB - riwayat.js : daftar nota, detail, cetak ulang */
(function () {
  'use strict';
  if (!SRB.ok) return;
  const $ = id => document.getElementById(id), PER = 25, owner = SRB.isKepala(), bayarOk = SRB.isKepala();   // Kepala Toko mengurus nota (batal, konfirmasi uang); owner hanya memantau
  let page = 0;
  $('d2').value = SRB.inputDate(Date.now()); $('d1').value = SRB.inputDate(SRB.addDays(Date.now(), -6));
  const periode = new URLSearchParams(location.search).get('periode');
  if (periode === 'hari') $('d1').value = SRB.inputDate(Date.now());
  if (periode === 'bulan') $('d1').value = SRB.inputDate(SRB.startOfMonth(Date.now()));
  /* Dibuka dari klik batang diagram: ?dari=YYYY-MM-DD&sampai=YYYY-MM-DD */
  const qs = new URLSearchParams(location.search), okD = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
  if (okD(qs.get('dari'))) { $('d1').value = qs.get('dari'); $('d2').value = okD(qs.get('sampai')) ? qs.get('sampai') : qs.get('dari'); const md = $('d1').closest('details'); if (md) md.open = true; }
  if (qs.get('q')) { $('q').value = qs.get('q'); $('d1').value = ''; $('d2').value = ''; }   // dari tautan nomor nota
  if (new URLSearchParams(location.search).get('status') === 'pending') {
    $('status').value = 'pending';
    $('d1').value = '';
  }
  ['q', 'd1', 'd2', 'm', 'status'].forEach(id => $(id).addEventListener('input', () => { page = 0; render(); }));
  $('prev').addEventListener('click', () => { page--; render(); }); $('next').addEventListener('click', () => { page++; render(); });
  const mb = { T: 'green', B: 'blue', Q: 'amber', BON: 'amber' };
  const rwSvg = d => '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  const RW = { lunas: rwSvg('<path d="M12 4v10"/><path d="m8 10.5 4 4 4-4"/><path d="M4.5 13a7.5 7.5 0 0 0 15 0"/>'), tunggu: rwSvg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'), batal: rwSvg('<path d="M6 6l12 12M18 6 6 18"/>') };
  /* Pilihan cepat di HP: isinya sama dengan saringan Status. */
  const pil = document.createElement('div'); pil.className = 'rw-pil'; pil.setAttribute('role', 'group'); pil.setAttribute('aria-label', 'Saring status nota');
  pil.innerHTML = [...$('status').options].map(o => '<button type="button" data-v="' + o.value + '" data-no-icon data-no-save-fx>' + o.textContent + '</button>').join('');
  $('xlsx').closest('.card-h').after(pil);
  pil.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $('status').value = b.dataset.v; $('status').dispatchEvent(new Event('input')); });
  function list() {
    const from = $('d1').value ? SRB.parseDate($('d1').value) : 0, to = $('d2').value ? SRB.addDays(SRB.parseDate($('d2').value), 1) : Infinity, tk = SRB.tokens($('q').value), m = $('m').value;
    return SRB.db.get().tx.filter(x => SRB.matchesStatus(x, $('status').value)).filter(x => x.t >= from && x.t < to && (!m || x.metode === m) && (!tk.length || SRB.matchAll(x.no + ' ' + x.pelanggan, tk))).reverse();
  }
  function render() {
    pil.querySelectorAll('button').forEach(b => { const on = b.dataset.v === $('status').value; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    const all = list(), pages = Math.max(1, Math.ceil(all.length / PER)); page = Math.max(0, Math.min(page, pages - 1));
    const valid = all.filter(SRB.counted), nb = all.filter(x => x.batal).length, np = all.filter(x => !x.batal && x.metode !== 'BON' && x.lunas === false).length;
    $('s-n').textContent = SRB.num(valid.length) + (nb ? ' (+' + nb + ' batal)' : '') + (np ? ' (+' + np + ' menunggu)' : ''); $('s-t').textContent = SRB.rp(valid.reduce((a, x) => a + x.total, 0));
    $('rows').innerHTML = all.slice(page * PER, page * PER + PER).map(x => {
      const v = !!x.batal;
      return '<tr' + (v ? ' class="void"' : '') + '><td class="nowrap"><b class="hc-link" data-hc="nota" data-no="' + SRB.esc(x.no) + '">' + SRB.esc(x.no) + '</b>' + (v ? ' <span class="badge red">BATAL</span>' : '') + (!v && x.lunas === false ? ' <span class="badge amber">' + (x.metode === 'BON' ? SRB.bonStatus(x) : 'MENUNGGU') + '</span>' : '') + '</td><td class="nowrap">' + SRB.fmtDT(x.t) + '</td><td>' + SRB.esc(x.pelanggan) + '</td><td class="c">' + x.items.length + '</td><td><span class="badge ' + mb[x.metode] + '">' + SRB.metodeLabel(x.metode) + '</span></td><td>' + SRB.esc(x.kasir) + '</td><td class="r num"><b>' + SRB.rp(x.total) + '</b></td><td class="r nowrap"><button class="btn sm" data-a="det" data-n="' + x.no + '">Detail</button>' + (v ? '' : ' <button class="btn sm" data-a="prt" data-n="' + x.no + '" title="Cetak ulang">' + SRB.icon('printer', 14) + '</button>') + (bayarOk && !v && x.metode !== 'BON' && x.lunas === false ? ' <button class="btn sm green" data-a="pay" data-n="' + x.no + '">' + (x.metode === 'T' ? 'Terima uang' : 'Cek uang masuk') + '</button>' : '') + (owner && !v && !x.lunas && !(x.metode === 'BON' && SRB.bonPaid(x)>0) ? ' <button class="btn sm danger" data-a="void" data-n="' + x.no + '" title="Batalkan transaksi yang belum dibayar">Batalkan</button>' : '') + '</td></tr>';
    }).join('') || '<tr><td colspan="8" class="empty">Tidak ada nota pada filter ini.</td></tr>';
    $('history-cards').innerHTML = all.slice(page * PER,page * PER + PER).map(x => { const k = x.batal ? 'batal' : x.lunas === false ? 'tunggu' : 'lunas'; return '<details class="record-card audit-history rw-' + k + '"><summary class="record-head"><i class="rw-ic" aria-hidden="true">' + RW[k] + '</i><div><h3>' + SRB.esc(x.pelanggan) + '</h3><small>' + SRB.metodeLabel(x.metode).replace(' Bank', '') + ' · ' + SRB.esc(x.no) + '</small></div><span class="badge ' + (x.batal?'red':x.lunas===false?'amber':'green') + '">' + (x.batal?'BATAL':x.metode==='BON'?SRB.bonStatus(x):x.lunas===false?'MENUNGGU':'LUNAS') + '</span><strong>' + SRB.rp(x.total) + '</strong><time>' + SRB.fmtDT(x.t).replace(' ' + new Date().getFullYear(), '') + '</time></summary><div class="record-kv"><span>' + SRB.fmtDT(x.t) + '</span><b>' + SRB.metodeLabel(x.metode) + '</b></div><div class="record-kv"><span>Barang</span><b>' + x.items.length + ' jenis</b></div><div class="record-actions"><button class="btn" data-a="det" data-n="' + SRB.esc(x.no) + '">Lihat detail</button>' + (!x.batal ? '<button class="btn" data-a="prt" data-n="' + SRB.esc(x.no) + '">Cetak nota</button>' : '') + (bayarOk && !x.batal && x.metode!=='BON' && x.lunas===false ? '<button class="btn green" data-a="pay" data-n="' + SRB.esc(x.no) + '">' + (x.metode === 'T' ? 'Terima uang' : 'Cek uang masuk') + '</button>' : '') + (owner && !x.batal && x.lunas && x.metode!=='BON' ? '<button class="btn" data-a="return" data-n="'+SRB.esc(x.no)+'">Retur barang</button>':'') + '</div>' + (owner && !x.batal && !x.lunas && !(x.metode === 'BON' && SRB.bonPaid(x)>0) ? '<details><summary>Tindakan lainnya</summary><button class="btn danger" data-a="void" data-n="' + SRB.esc(x.no) + '">Batalkan nota</button></details>' : '') + '</details>'; }).join('') || '<p class="empty">Tidak ada nota sesuai filter.</p>';
    let pb = $('pay-banner'); if (!pb) { pb = document.createElement('div'); pb.id = 'pay-banner'; pb.className = 'pay-banner'; $('history-cards').closest('section, .card, main').before(pb); pb.addEventListener('click', e => { if (e.target.closest('button')) { ['q', 'd1', 'd2', 'm'].forEach(id => { $(id).value = ''; }); $('status').value = 'pending'; page = 0; render(); } }); }
    const pend = SRB.db.get().tx.filter(x => !x.batal && x.metode !== 'BON' && x.lunas === false);
    pb.hidden = !pend.length || !bayarOk; pb.innerHTML = '<div><b>' + pend.length + ' nota menunggu pembayaran</b><small>Tandai lunas setelah uangnya diterima.</small></div><button type="button" class="btn sm" data-no-icon>Lihat nota</button>';
    $('info').textContent = 'Halaman ' + (page + 1) + ' dari ' + pages; $('prev').disabled = page === 0; $('next').disabled = page >= pages - 1;
  }
  const handleRecord = e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const tx = SRB.db.get().tx.find(x => x.no === b.dataset.n); if (!tx) return;
    if (b.dataset.a === 'prt') return SRB.printNota(tx);
    if (b.dataset.a === 'void') return voidDialog(tx);
    if (b.dataset.a === 'pay') return tx.metode === 'T' ? SRB.terimaTunai(tx) : payDialog(tx);
    if (b.dataset.a === 'return') { location.href='operasional.html?nota='+encodeURIComponent(tx.no); return; }
    if (tx.metode === 'BON') return SRB.showBon(tx.no);
    const rows = tx.items.map(l => { const p = SRB.P(l[0]); return '<tr><td>' + SRB.esc(l[4] || (p ? p.nama : l[0])) + '</td><td class="r num">' + SRB.num(l[1]) + ' ' + SRB.esc(l[5] || (p ? p.satuan : '')) + '</td><td class="r num">' + SRB.rp(l[2]) + '</td><td class="r num">' + SRB.rp(l[1] * l[2]) + '</td></tr>'; }).join('');
    SRB.modal({ title: 'Nota ' + tx.no, wide: true, body: (tx.batal ? '<div class="note warn" style="margin-bottom:10px"><b>NOTA DIBATALKAN</b> · ' + SRB.fmtDT(tx.batal.t) + ' oleh ' + SRB.esc(tx.batal.by) + '<br>Alasan: ' + SRB.esc(tx.batal.alasan) + '<br>Stok sudah dikembalikan; nota ini tidak dihitung di laporan.</div>' : '') + '<div class="note mb">' + SRB.esc(SRB.paymentDescription(tx)) + '</div>' + (tx.bukti ? '<div class="pay-proof-show"><b>Bukti transfer / mutasi</b><a href="#" data-zoom><img src="' + tx.bukti + '" alt="Bukti transfer"></a><small>Dicek ' + (tx.lunasInfo ? SRB.fmtDT(tx.lunasInfo.t) + ' oleh ' + SRB.esc(tx.lunasInfo.by) : '') + ' · Ref: ' + SRB.esc(tx.ref || '-') + '</small></div>' : '') + '<div class="sm-t mut" style="margin-bottom:8px">' + SRB.fmtDT(tx.t) + ' · Kasir: ' + SRB.esc(tx.kasir) + ' · Pelanggan: ' + SRB.esc(tx.pelanggan) + ' · ' + SRB.metodeLabel(tx.metode) + (tx.ref ? ' (' + SRB.esc(tx.ref) + ')' : '') + '</div><div class="tbl-wrap"><table><thead><tr><th>Barang</th><th class="r">Qty</th><th class="r">Harga</th><th class="r">Jumlah</th></tr></thead><tbody>' + rows + '</tbody></table></div><div style="text-align:right;margin-top:10px">' + (tx.diskon ? 'Diskon: -' + SRB.rp(tx.diskon) + '<br>' : '') + (tx.ongkir ? 'Ongkir: ' + SRB.rp(tx.ongkir) + (tx.alamat ? ' (' + SRB.esc(tx.alamat) + ')' : '') + '<br>' : '') + '<b style="font-size:18px">Total: ' + SRB.rp(tx.total) + '</b></div>', actions: (owner && !tx.batal && tx.lunas && tx.metode !== 'BON' ? [{label:'Retur barang', cls:'danger', onClick() { location.href='operasional.html?nota='+encodeURIComponent(tx.no); }}] : []).concat(tx.batal ? [] : [{ label: SRB.icon('printer', 16) + ' Cetak ulang', cls: 'primary', close: false, onClick() { SRB.printNota(tx); } }]).concat([{ label: 'Tutup', cls: 'ghost' }]) });
  };
  $('rows').addEventListener('click',handleRecord); $('history-cards').addEventListener('click',handleRecord);
  function payDialog(tx) {
    const body = document.createElement('div'), via = tx.metode === 'Q' ? 'QRIS' : 'transfer bank', app = tx.metode === 'Q' ? 'aplikasi / notifikasi QRIS' : 'm-banking / mutasi rekening toko';
    body.innerHTML = '<div class="pay-amt"><small>Uang yang harus masuk (' + via + ')</small><b>' + SRB.rp(tx.total) + '</b><span>' + SRB.esc(tx.pelanggan || 'Umum') + ' · Nota ' + SRB.esc(tx.no) + ' · ' + SRB.fmtDT(tx.t) + '</span></div>' +
      '<ol class="pay-steps"><li><b>Buka ' + app + '.</b></li><li><b>Cari uang masuk ' + SRB.rp(tx.total) + '</b> sekitar jam ' + SRB.fmtDT(tx.t).split(' ').pop() + '.</li><li><b>Sudah ketemu?</b> Tulis nama pengirim atau 4 angka terakhir nomor referensinya di bawah, lalu tekan <b>Ya, uangnya sudah masuk</b>.</li></ol>' +
      '<p class="pay-warn">Belum ketemu? Tekan <b>Belum masuk</b>. Nota tetap menunggu dan bisa dikonfirmasi nanti. Jangan konfirmasi sebelum uangnya benar-benar masuk.</p>' +
      '<label class="f">Nama pengirim / 4 angka referensi<input id="p-r" placeholder="Contoh: Budi Santoso atau 8812" autocomplete="off"></label>' +
      (tx.pelanggan && tx.pelanggan !== 'Umum' ? '<button type="button" class="choice-chip pay-fill" id="p-fill">Pengirim: ' + SRB.esc(tx.pelanggan) + '</button>' : '') +
      '<div class="pay-proof"><b>Foto bukti transfer / mutasi asli</b><small>Foto atau screenshot layar m-banking yang menunjukkan uang masuk. Disimpan di nota sebagai bukti.</small>' +
      '<div class="pay-proof-row"><label class="pay-up"><input type="file" accept="image/*" id="p-f" hidden><span id="p-prev">' + SRB.icon('image', 22) + '<em>Ketuk untuk pilih foto</em></span></label>' +
      '<figure class="pay-ex"><img src="assets/ilustrasi/contoh-bukti.png" alt="Contoh bukti transfer"><figcaption>Contoh foto yang benar</figcaption></figure></div></div>';
    let bukti = '';
    body.querySelector('#p-f').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { let q = 0.7, d = await SRB.resizeImage(f, 1000, q); while (d.length > 210000 && q > 0.3) { q -= 0.15; d = await SRB.resizeImage(f, 800, q); } if (d.length > 210000) throw new Error(); bukti = d; body.querySelector('#p-prev').innerHTML = '<img src="' + d + '" alt="Bukti"><em>Ganti foto</em>'; } catch (_) { SRB.toast('Foto tidak bisa dipakai, coba foto lain', 'err'); } };
    const fill = body.querySelector('#p-fill'); if (fill) fill.onclick = () => { body.querySelector('#p-r').value = tx.pelanggan; fill.classList.add('on'); };
    SRB.modal({ title: 'Cek uang masuk', body, actions: [{ label: 'Belum masuk', cls: 'ghost' }, { label: SRB.icon('check', 16) + ' Ya, uangnya sudah masuk', cls: 'primary', onClick() {
      try { SRB.confirmPayment(tx.no, body.querySelector('#p-r').value, bukti || undefined); SRB.toast('Nota ' + tx.no + ' lunas', 'ok'); } catch (err) { SRB.toast(err.message.replace(/referensi/i, 'nama pengirim / 4 angka referensi'), 'err'); body.querySelector('#p-r').focus(); return false; }
    } }] });
    setTimeout(() => body.querySelector('#p-r').focus(), 60);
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

document.addEventListener('click', e => { const z = e.target.closest('[data-zoom]'); if (!z) return; e.preventDefault(); const w = document.createElement('div'); w.className = 'pay-zoom'; w.innerHTML = '<img src="' + z.querySelector('img').src + '" alt="">'; w.onclick = () => w.remove(); document.body.append(w); });
