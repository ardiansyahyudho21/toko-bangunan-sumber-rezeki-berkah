/* TB SRB - stok.js : stok masuk manual, mutasi stok, rekap stok masuk vs terjual */
(function () {
  'use strict';
  if (!SRB.ok) return;
  const $ = id => document.getElementById(id);
  const label = p => p.sku + ' · ' + p.nama;
  /* ---------- Form stok masuk ---------- */
  function fillLists() {
    const db = SRB.db.get();
    $('dl-p').innerHTML = db.products.filter(p => p.aktif !== false).map(p => '<option value="' + SRB.esc(label(p)) + '"></option>').join('');
    $('dl-s').innerHTML = db.suppliers.map(s => '<option value="' + SRB.esc(s) + '"></option>').join('');
  }
  let priceProduct = null;
  const byLabel = () => SRB.db.get().products.find(p => label(p) === $('f-p').value);
  function showInfo() {
    const p = byLabel();
    if (!p) { $('f-info').textContent = 'Pilih barang untuk melihat stok saat ini.'; return; }
    $('f-info').innerHTML = '<b>' + SRB.esc(p.nama) + '</b><br>Stok sekarang: <b>' + SRB.num(p.stok) + ' ' + SRB.esc(p.satuan) + '</b> (minimum ' + p.min + ') · Rak: ' + SRB.esc(p.rak) + (SRB.dusInfo(p) ? '<br>' + SRB.esc(SRB.dusInfo(p)) : '') + '<br>Harga pokok rata-rata: ' + SRB.rp(p.harga_beli);
    $('f-q').step = SRB.qtyStep(p); $('f-q').min = SRB.isDecimalUnit(p) ? '0.01' : '1';
    if (priceProduct !== p.id || !$('f-hb').value) {
      $('f-hb').value = SRB.moneyText(p.harga_beli);
      priceProduct = p.id;
    }
    if (!$('f-s').value) $('f-s').value = '';
  }
  $('f-p').addEventListener('input', showInfo);
  SRB.productPicker($('f-p'), p => { $('f-p').value = label(p); showInfo(); $('f-q').focus(); });
  $('f-t').value = SRB.inputDate(Date.now());
  $('f').addEventListener('submit', e => {
    e.preventDefault();
    const p = byLabel(); if (!p) { SRB.toast('Pilih barang dari daftar yang muncul', 'err'); return; }
    const day = SRB.parseDate($('f-t').value), today = SRB.startOfDay(Date.now());
    const t = day === today ? Date.now() : day + 12 * 36e5;
    const packs = document.getElementById('stock-pack');
    const qty = packs && packs.checked ? SRB.round2(Number($('f-q').value) * p.isi_dus) : Number($('f-q').value);
    const hb = $('f-hb').value.trim()==='' ? p.harga_beli : packs && packs.checked ? Math.round(SRB.moneyValue($('f-hb').value) / p.isi_dus) : SRB.moneyValue($('f-hb').value);
    if (packs && packs.checked && (!Number.isInteger(Number($('f-q').value)) || Number($('f-q').value)<=0)) { SRB.fieldError($('f-q'),'Jumlah dus harus bilangan bulat lebih dari 0'); $('f-q').focus(); return; }
    try {
      SRB.addStockIn({ pid: p.id, qty, hb, supplier: $('f-s').value, sj: $('f-sj').value, cat: $('f-c').value, t, tunggu: true });
      if (p.harga_jual < SRB.moneyValue($('f-hb').value)) SRB.toast('Peringatan: harga beli baru (' + SRB.rp(p.harga_beli) + ') di atas harga jual (' + SRB.rp(p.harga_jual) + '). Perbarui harga jual di Produk.', 'err');
      SRB.toast('Sell In tersimpan, menunggu approve: ' + p.nama + ' +' + $('f-q').value + ' ' + p.satuan + '. Stok bertambah setelah di-approve.');
      ['f-p', 'f-q', 'f-hb', 'f-sj', 'f-c'].forEach(id => { $(id).value = ''; }); if (packs) { packs.checked=false; packs.closest('label').hidden=true; } showInfo(); $('f-p').focus();
    } catch (err) { SRB.toast(err.message, 'err'); }
  });
  $('koreksi').addEventListener('click', () => {
    const body = document.createElement('div');
    body.innerHTML = '<div class="form-grid"><label class="f full">Barang<input id="k-p" list="dl-p" placeholder="Ketik nama / kode barang…"></label><label class="f">Jumlah hasil hitung fisik<input id="k-d" type="number" min="0" step="any" placeholder="Contoh: 18" required></label><div class="note" id="k-preview" role="status">Pilih barang dan isi jumlah fisik. Selisih dihitung otomatis.</div><label class="f">Alasan (wajib)<input id="k-a" required placeholder="rusak, hilang, selisih hitung…"></label></div><div class="note" style="margin-top:10px">Dipakai untuk stok opname: barang rusak/pecah/hilang atau selisih hitung fisik.</div>';
    const physical = body.querySelector('#k-d'), preview = body.querySelector('#k-preview');
    const previewCount = () => {
      const p = SRB.db.get().products.find(x => label(x) === body.querySelector('#k-p').value);
      if (!p) { preview.textContent = 'Pilih barang dari hasil pencarian.'; return; }
      physical.step = SRB.qtyStep(p);
      preview.textContent = 'Stok tercatat: ' + SRB.num(p.stok) + ' ' + p.satuan + (physical.value !== '' ? ' · Hasil fisik: ' + physical.value + ' · Selisih: ' + SRB.num(SRB.round2(Number(physical.value) - p.stok)) : '');
    };
    SRB.productPicker(body.querySelector('#k-p'), p => { body.querySelector('#k-p').value = label(p); physical.value = ''; previewCount(); physical.focus(); });
    body.querySelector('#k-p').addEventListener('input', previewCount);
    physical.addEventListener('input', previewCount);
    SRB.modal({ title: 'Cocokkan Stok Fisik', body, actions: [{ label: 'Batal', cls: 'ghost' }, { label: 'Simpan koreksi', cls: 'primary', onClick() {
      const p = SRB.db.get().products.find(x => label(x) === body.querySelector('#k-p').value);
      try { if (!p) throw new Error('Pilih barang dari daftar'); if (physical.value === '' || !physical.checkValidity()) throw new Error('Isi jumlah fisik yang valid, minimal 0'); SRB.adjustStock({ pid: p.id, delta: SRB.round2(Number(physical.value) - p.stok), alasan: body.querySelector('#k-a').value }); SRB.toast('Koreksi stok tersimpan'); } catch (err) { SRB.toast(err.message, 'err'); return false; }
    } }] });
  });

  /* ---------- Mutasi stok ---------- */
  let jenis = '', mpage = 0; const MP = 25;
  $('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; jenis = b.dataset.j; mpage = 0; document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x === b)); renderM(); });
  ['mq', 'mr'].forEach(id => $(id).addEventListener('input', () => { mpage = 0; renderM(); }));
  $('mprev').addEventListener('click', () => { mpage--; renderM(); }); $('mnext').addEventListener('click', () => { mpage++; renderM(); });
  const jb = { masuk: ['green', 'Masuk'], keluar: ['red', 'Keluar'], koreksi: ['amber', 'Koreksi'], batal: ['gray', 'Batal masuk'], batal_nota: ['gray', 'Pembalik nota batal'] };
  function mutasiAll() {
    const days = +$('mr').value, from = days ? SRB.addDays(SRB.startOfDay(Date.now()), -(days - 1)) : 0, tk = SRB.tokens($('mq').value);
    return SRB.ledger().filter(e => e.t >= from && (!jenis || e.jenis === jenis || (jenis === 'koreksi' && ['batal','batal_nota'].includes(e.jenis)))).filter(e => { if (!tk.length) return true; const p = SRB.P(e.pid); return SRB.matchAll((p ? p.nama + ' ' + p.sku : '') + ' ' + e.ref + ' ' + e.ket, tk); }).reverse();
  }
  function renderM() {
    const all = mutasiAll();
    const pages = Math.max(1, Math.ceil(all.length / MP)); mpage = Math.max(0, Math.min(mpage, pages - 1));
    $('mrows').innerHTML = all.slice(mpage * MP, mpage * MP + MP).map(e => { const p = SRB.P(e.pid), j = jb[e.jenis]; return '<tr><td class="nowrap">' + SRB.fmtDT(e.t) + '</td><td><span class="badge ' + j[0] + '">' + j[1] + '</span></td><td>' + SRB.esc(p ? p.nama : e.pid) + '</td><td class="r num ' + (e.qty > 0 ? 'up' : 'down') + '">' + (e.qty > 0 ? '+' : '') + SRB.num(e.qty) + ' ' + SRB.esc(p ? p.satuan : '') + '</td><td class="r num">' + SRB.num(e.after) + '</td><td class="nowrap">' + SRB.esc(e.ref) + '</td><td class="sm-t mut">' + SRB.esc(e.ket) + '</td><td class="r">' + (e.jenis === 'masuk' && !e.batal ? '<button type="button" class="btn sm ghost" data-void="' + SRB.esc(e.id) + '">Batalkan</button>' : '') + '</td></tr>'; }).join('') || '<tr><td colspan="8" class="empty">Belum ada mutasi pada filter ini.</td></tr>';
    SRB.stockCards($('mrows'), ['Waktu','Jenis','Barang','Jumlah','Stok sesudah','Nomor referensi','Keterangan','Tindakan']);
    $('minfo').textContent = SRB.num(all.length) + ' mutasi · hal. ' + (mpage + 1) + '/' + pages; $('mprev').disabled = mpage === 0; $('mnext').disabled = mpage >= pages - 1;
  }

  /* ---------- Batalkan stok masuk (salah input) ---------- */
  $('sec-mutasi').addEventListener('click', e => { const b = e.target.closest('[data-void]'); if (b) voidIn(b.dataset.void); });
  function voidIn(id) {
    const m = SRB.db.get().masuk.find(x => x.id === id); if (!m) return; const p = SRB.P(m.pid);
    const body = document.createElement('div');
    body.innerHTML = '<div class="note warn" style="margin-bottom:10px">Stok masuk <b>' + SRB.esc(p ? p.nama : m.pid) + '</b> sebanyak <b>' + SRB.num(m.qty) + ' ' + SRB.esc(p ? p.satuan : '') + '</b> (' + SRB.fmtDT(m.t) + (m.sj ? ', ' + SRB.esc(m.sj) : '') + ') akan dibatalkan dan stok <b>dikurangi</b> sebanyak itu. Catatannya tetap tersimpan sebagai jejak. Jika sebagian barang sudah terjual, pembatalan ditolak; pakai Koreksi stok.</div><label class="f">Alasan pembatalan (wajib)<input id="v-a" placeholder="mis. salah input jumlah / salah barang" autocomplete="off"></label>';
    SRB.modal({ title: 'Batalkan Stok Masuk', body, actions: [{ label: 'Kembali', cls: 'ghost' }, { label: 'Batalkan stok masuk', cls: 'danger', onClick() {
      try { SRB.voidStockIn(id, body.querySelector('#v-a').value); SRB.toast('Stok masuk dibatalkan, stok dikurangi', 'ok'); } catch (err) { SRB.toast(err.message, 'err'); return false; }
    } }] });
    setTimeout(() => { const i = body.querySelector('#v-a'); if (i) i.focus(); }, 60);
  }
  $('btn-restok').addEventListener('click', () => SRB.restokDialog());
  $('mxlsx').addEventListener('click', () => { const tab = document.querySelector('#tabs button.on'), q = $('mq').value.trim(); SRB.excel.mutasi(mutasiAll(), { label: $('mr').selectedOptions[0].textContent + ' · ' + tab.textContent.trim() + (q ? ' · cari "' + q + '"' : '') }); });

  /* ---------- Tab Mutasi / Rekap ---------- */
  $('view-tabs').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    document.querySelectorAll('#view-tabs button').forEach(x => x.classList.toggle('on', x === b));
    $('sec-mutasi').classList.toggle('hide', b.dataset.v !== 'mutasi'); $('sec-rekap').classList.toggle('hide', b.dataset.v !== 'rekap');
  });

  const stockMenu = $('stock-menu');
  stockMenu.addEventListener('click', event => {
    const button = event.target.closest('[data-stock-view]');
    if (!button) return;
    const view = button.dataset.stockView;
    stockMenu.hidden = true;
    $('stock-content').hidden = false;
    $('stock-in').hidden = view !== 'in';
    $('stock-history').hidden = view === 'in';
    if (view !== 'in') {
      document.querySelector('#view-tabs [data-v="mutasi"]').click();
      document.querySelector(view === 'out' ? '#tabs [data-j="keluar"]' : '#tabs [data-j=""]').click();
    }
    $('stock-back').focus({ preventScroll: true });
  });
  $('stock-back').addEventListener('click', () => {
    $('stock-content').hidden = true;
    stockMenu.hidden = false;
    stockMenu.querySelector('button').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  });

  /* ---------- Rekap stok masuk vs terjual ---------- */
  let rpage = 0; const RP = 20; let rekapCache = [];
  ['rq', 'rr'].forEach(id => $(id).addEventListener('input', () => { rpage = 0; renderR(); }));
  $('rprev').addEventListener('click', () => { rpage--; renderR(); }); $('rnext').addEventListener('click', () => { rpage++; renderR(); });
  function rekap() {
    const v = $('rr').value, now = Date.now(), from = v === 'month' ? SRB.startOfMonth(now) : v === 'year' ? SRB.startOfYear(now) : SRB.addDays(SRB.startOfDay(now), -(+v - 1)), tk = SRB.tokens($('rq').value);
    const m = new Map(SRB.db.get().products.filter(p => p.aktif !== false).map(p => [p.id, { p, masuk: 0, keluar: 0, koreksi: 0 }]));
    SRB.ledger().forEach(e => { if (e.t < from) return; const r = m.get(e.pid); if (!r) return; if (e.jenis === 'masuk') r.masuk += e.qty; else if (e.jenis === 'keluar') r.keluar -= e.qty; else r.koreksi += e.qty; });
    return [...m.values()].filter(r => !tk.length || SRB.matchAll(r.p.nama + ' ' + r.p.sku, tk)).map(r => Object.assign(r, { awal: r.p.stok - r.masuk + r.keluar - r.koreksi })).sort((a, b) => b.keluar - a.keluar || b.masuk - a.masuk);
  }
  function renderR() {
    rekapCache = rekap(); const pages = Math.max(1, Math.ceil(rekapCache.length / RP)); rpage = Math.max(0, Math.min(rpage, pages - 1));
    $('rrows').innerHTML = rekapCache.slice(rpage * RP, rpage * RP + RP).map(r => '<tr><td><div class="pcell"><img class="thumb" src="' + SRB.img(r.p) + '" alt=""><div><b>' + SRB.esc(r.p.nama) + '</b><small>' + SRB.esc(r.p.sku) + ' · ' + SRB.esc(r.p.satuan) + '</small></div></div></td><td>' + SRB.esc(r.p.kategori) + '</td><td class="r num">' + SRB.num(r.awal) + '</td><td class="r num up">' + (r.masuk ? '+' + SRB.num(r.masuk) : '–') + '</td><td class="r num down">' + (r.keluar ? '−' + SRB.num(r.keluar) : '–') + '</td><td class="r num">' + (r.koreksi ? (r.koreksi > 0 ? '+' : '') + SRB.num(r.koreksi) : '–') + '</td><td class="r num"><b>' + SRB.num(r.p.stok) + '</b></td><td>' + SRB.stockBadge(r.p) + '</td></tr>').join('') || '<tr><td colspan="8" class="empty">Tidak ada data.</td></tr>';
    SRB.stockCards($('rrows'), ['Barang','Kategori','Stok awal','Masuk','Terjual','Koreksi','Stok akhir','Status']);
    $('rinfo').textContent = rekapCache.length + ' barang · hal. ' + (rpage + 1) + '/' + pages; $('rprev').disabled = rpage === 0; $('rnext').disabled = rpage >= pages - 1;
  }
  $('rxlsx').addEventListener('click', () => SRB.excel.rekap(rekap(), { label: 'Periode: ' + $('rr').selectedOptions[0].textContent + ($('rq').value.trim() ? ' · cari "' + $('rq').value.trim() + '"' : '') }));
  $('rcsv').addEventListener('click', () => SRB.csv([['Kode', 'Barang', 'Kategori', 'Satuan', 'Stok awal', 'Masuk', 'Terjual', 'Koreksi', 'Stok akhir']].concat(rekapCache.map(r => [r.p.sku, r.p.nama, r.p.kategori, r.p.satuan, r.awal, r.masuk, r.keluar, r.koreksi, r.p.stok])), 'rekap-stok-masuk-terjual.csv'));

  window.addEventListener('srb:update', () => { fillLists(); showInfo(); renderM(); renderR(); });
  fillLists(); renderM(); renderR();
})();
