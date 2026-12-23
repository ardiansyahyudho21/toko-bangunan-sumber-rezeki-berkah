/* TB SRB - stok.js : stok masuk manual, mutasi stok, rekap stok masuk vs terjual */
(function () {
  'use strict';
  if (!SRB.ok) return;
  const $ = id => document.getElementById(id);
  const label = p => p.sku + ' · ' + p.nama;
  SRB.katValue = ''; SRB.stsValue = ''; SRB.stsOf = p => p.stok <= 0 ? 'habis' : p.stok <= p.min ? 'menipis' : 'aman';
  SRB.katOk = pid => { const k = SRB.katValue, s = SRB.stsValue; if (!k && !s) return true; const p = SRB.P(pid); return !!p && (!k || (p.kategori || 'Lainnya') === k) && (!s || SRB.stsOf(p) === s); };
  /* ---------- Form stok masuk ---------- */
  function fillLists() {
    const db = SRB.db.get();
    $('dl-p').innerHTML = db.products.filter(p => p.aktif !== false).map(p => '<option value="' + SRB.esc(label(p)) + '"></option>').join('');
    $('dl-s').innerHTML = db.suppliers.map(s => '<option value="' + SRB.esc(s) + '"></option>').join('');
  }
  let priceProduct = null;
  const byLabel = () => SRB.db.get().products.find(p => label(p) === $('f-p').value);
  /* Pilihan warna (hanya untuk barang bercat): stok dicatat per warna. */
  const wLabel = document.createElement('label'); wLabel.className = 'f'; wLabel.hidden = true;
  wLabel.innerHTML = 'Warna cat<select id="f-w"></select>'; $('f-p').closest('label').after(wLabel);
  const warnaOpts = (p, keep) => '<option value="">Pilih warna…</option>' + p.warna.map(w => '<option value="' + SRB.esc(w) + '"' + (w === keep ? ' selected' : '') + '>' + SRB.esc(w) + ' · stok ' + SRB.num(SRB.stokW(p, w)) + '</option>').join('');
  function syncWarna(p) {
    const hw = !!p && SRB.hasWarna(p); wLabel.hidden = !hw; $('f-w').required = hw;
    if (hw) { const cur = $('f-w').dataset.pid === p.id ? $('f-w').value : ''; $('f-w').dataset.pid = p.id; $('f-w').innerHTML = warnaOpts(p, cur); } else $('f-w').innerHTML = '';
  }
  function showInfo() {
    const p = byLabel();
    if (typeof syncWarna === 'function') syncWarna(p);
    if (!p) { $('f-info').textContent = 'Pilih barang untuk melihat stok saat ini.'; return; }
    $('f-info').innerHTML = '<b>' + SRB.esc(p.nama) + '</b><br>Stok sekarang: <b>' + SRB.num(p.stok) + ' ' + SRB.esc(p.satuan) + '</b> (minimum ' + p.min + ') · Rak: ' + SRB.esc(p.rak) + (SRB.dusInfo(p) ? '<br>' + SRB.esc(SRB.dusInfo(p)) : '') + '<br>Harga beli rata-rata: ' + SRB.rp(p.harga_beli);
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
      SRB.addStockIn({ pid: p.id, warna: SRB.hasWarna(p) ? $('f-w').value : undefined, qty, hb, supplier: $('f-s').value, sj: $('f-sj').value, cat: $('f-c').value, t, tunggu: true, tagih: !!$('f-tagih').checked, tagihHari: $('f-tempo').value });
      if (p.harga_jual < SRB.moneyValue($('f-hb').value)) SRB.toast('Peringatan: harga beli baru (' + SRB.rp(p.harga_beli) + ') di atas harga jual (' + SRB.rp(p.harga_jual) + '). Perbarui harga jual di Produk.', 'err');
      SRB.toast('Barang Masuk tersimpan, menunggu approve: ' + p.nama + (SRB.hasWarna(p) ? ' (warna ' + $('f-w').value + ')' : '') + ' +' + $('f-q').value + ' ' + p.satuan + '. Stok bertambah setelah di-approve.');
      ['f-p', 'f-q', 'f-hb', 'f-sj', 'f-c'].forEach(id => { $(id).value = ''; }); $('f-w').dataset.pid = ''; if (packs) { packs.checked=false; packs.closest('label').hidden=true; } showInfo(); $('f-p').focus();
    } catch (err) { SRB.toast(err.message, 'err'); }
  });
  $('koreksi').addEventListener('click', () => {
    const body = document.createElement('div');
    body.innerHTML = '<div class="form-grid"><label class="f full">Barang<input id="k-p" list="dl-p" placeholder="Ketik nama / kode barang…"></label><label class="f" id="k-wl" hidden>Warna cat<select id="k-w"></select></label><label class="f">Jumlah hasil hitung fisik<input id="k-d" type="number" min="0" step="any" placeholder="Contoh: 18" required></label><div class="note" id="k-preview" role="status">Pilih barang dan isi jumlah fisik. Selisih dihitung otomatis.</div><label class="f">Alasan (wajib)<input id="k-a" required placeholder="rusak, hilang, selisih hitung…"></label></div><div class="note" style="margin-top:10px">Dipakai untuk stok opname: barang rusak/pecah/hilang atau selisih hitung fisik.</div>';
    const physical = body.querySelector('#k-d'), preview = body.querySelector('#k-preview');
    const kw = body.querySelector('#k-w'), kwl = body.querySelector('#k-wl');
    const sysOf = p => SRB.hasWarna(p) ? (kw.value ? SRB.stokW(p, kw.value) : null) : p.stok;
    const previewCount = () => {
      const p = SRB.db.get().products.find(x => label(x) === body.querySelector('#k-p').value);
      if (!p) { kwl.hidden = true; preview.textContent = 'Pilih barang dari hasil pencarian.'; return; }
      if (SRB.hasWarna(p)) { kwl.hidden = false; if (kw.dataset.pid !== p.id) { kw.dataset.pid = p.id; kw.innerHTML = warnaOpts(p, ''); } } else kwl.hidden = true;
      physical.step = SRB.qtyStep(p);
      const sys = sysOf(p); if (sys === null) { preview.textContent = 'Pilih warna yang dihitung. Stok total ' + SRB.num(p.stok) + ' ' + p.satuan + '.'; return; }
      preview.textContent = 'Stok tercatat' + (SRB.hasWarna(p) ? ' warna ' + kw.value : '') + ': ' + SRB.num(sys) + ' ' + p.satuan + (physical.value !== '' ? ' · Hasil fisik: ' + physical.value + ' · Selisih: ' + SRB.num(SRB.round2(Number(physical.value) - sys)) : '');
    };
    kw.addEventListener('change', previewCount);
    SRB.productPicker(body.querySelector('#k-p'), p => { body.querySelector('#k-p').value = label(p); physical.value = ''; kw.dataset.pid = ''; previewCount(); physical.focus(); });
    body.querySelector('#k-p').addEventListener('input', previewCount);
    physical.addEventListener('input', previewCount);
    SRB.modal({ title: 'Cocokkan Stok Fisik', body, actions: [{ label: 'Batal', cls: 'ghost' }, { label: 'Simpan koreksi', cls: 'primary', onClick() {
      const p = SRB.db.get().products.find(x => label(x) === body.querySelector('#k-p').value);
      try { if (!p) throw new Error('Pilih barang dari daftar'); if (physical.value === '' || !physical.checkValidity()) throw new Error('Isi jumlah fisik yang valid, minimal 0'); if (SRB.hasWarna(p) && !kw.value) throw new Error('Pilih warna cat yang dihitung'); SRB.adjustStock({ pid: p.id, warna: SRB.hasWarna(p) ? kw.value : undefined, delta: SRB.round2(Number(physical.value) - sysOf(p)), alasan: body.querySelector('#k-a').value }); SRB.toast('Koreksi stok tersimpan'); } catch (err) { SRB.toast(err.message, 'err'); return false; }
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
    return SRB.ledger().filter(e => e.t >= from && SRB.katOk(e.pid) && (!jenis || e.jenis === jenis || (jenis === 'koreksi' && ['batal','batal_nota'].includes(e.jenis)))).filter(e => { if (!tk.length) return true; const p = SRB.P(e.pid); return SRB.matchAll((p ? p.nama + ' ' + p.sku : '') + ' ' + e.ref + ' ' + e.ket, tk); }).reverse();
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
    return [...m.values()].filter(r => SRB.katOk(r.p.id) && (!tk.length || SRB.matchAll(r.p.nama + ' ' + r.p.sku, tk))).map(r => Object.assign(r, { awal: r.p.stok - r.masuk + r.keluar - r.koreksi })).sort((a, b) => b.keluar - a.keluar || b.masuk - a.masuk);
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

/* ===== stok-easy.js ===== */
/* TB SRB - stok-easy.js : halaman Barang Masuk & Penjualan dalam bentuk kartu.
   Barang Masuk = barang masuk dari supplier, Penjualan = barang terjual lewat kasir,
   Retur = barang yang sudah dibeli pelanggan lalu dikembalikan. Logika simpan tetap di stok.js. */
(function (S) {
  'use strict';
  if (!S.ok || document.body.dataset.page !== 'stok') return;
  const $ = id => document.getElementById(id);
  const menu = $('stock-menu'), content = $('stock-content');
  if (!menu || !content) return;
  const ic = d => '<span class="ic"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg></span>';
  const own = S.isKepala(), kepala = own;
  /* Barang & Stok adalah teknis toko: dikerjakan Kepala Toko (catat & approve barang masuk, koreksi, opname,
     retur dan pesan ke supplier). Owner memantau lewat Dashboard, Laporan, dan Daftar Barang. */
  const billLink = m => { const b = m && S.billOfMasuk ? S.billOfMasuk(m.id) : null; return b ? '<small><a href="#" class="badge blue" data-open-bill="' + S.esc(b.id) + '">Tagihan ' + S.esc(b.no || b.supplier) + ' · sisa ' + S.rp(S.billSisa(b)) + ' ›</a></small>' : ''; };
  const katBadge = p => p ? '<small class="kat-chip">' + S.esc(p.kategori || 'Lainnya') + '</small>' : '';
  const CARDS = [
    { href: 'produk.html', t: 'Daftar Barang', d: 'Semua barang toko: cari barang, ubah harga, foto, rak, dan stok minimum.', i: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>', id: 'sc-all' },
    { v: 'in', t: 'Barang Masuk', d: 'Barang masuk dari supplier. Catat di sini setiap barang datang supaya stok bertambah.', i: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>', id: 'sc-in' },
    { v: 'out', t: 'Penjualan', d: 'Barang keluar karena terjual. Tercatat otomatis dari kasir, tidak perlu diisi.', i: '<path d="M12 21V9"/><path d="m7 14 5-5 5 5"/><path d="M5 3h14"/>', id: 'sc-out' },
    { v: 'retur', t: 'Retur ke Supplier', d: 'Kembalikan barang ke supplier (rusak, salah kirim, kelebihan). Stok berkurang.', i: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>', id: 'sc-retur' },
    { v: 'history', t: 'Riwayat lengkap', d: 'Rekap Barang Masuk, Penjualan, dan Retur ke Supplier. Pilih rekap per hari, per bulan, atau per tahun.', i: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>' }
  ].map(c => c.href === 'produk.html' ? Object.assign({}, c, { d: 'Cari barang, tambah barang baru, atur harga, kode, foto, rak, dan stok minimum.' }) : c);
  menu.className = 'stock-menu card stock-cards';
  menu.innerHTML = '<div class="card-b"><p class="kasir-q">Mau mengurus apa?</p><div class="kasir-cards">' +
    CARDS.map(c => (c.href ? '<a class="kasir-card" href="' + c.href + '">' : '<button type="button" class="kasir-card" data-stock-view="' + c.v + '">') + ic(c.i) + '<b>' + c.t + '</b><small>' + c.d + '</small>' + (c.id ? '<em id="' + c.id + '"></em>' : '') + (c.href ? '</a>' : '</button>')).join('') +
    '</div></div><div class="card-b ops-today"><p class="kasir-q">Kondisi stok</p><div class="ops-stats stock-health" id="sc-health"></div></div><div class="card-b ops-today"><p class="kasir-q">Hari ini</p><div class="ops-stats" id="sc-stats"></div></div>';

  // Bagian Retur ke Supplier: barang dikembalikan ke supplier. Dicatat sebagai koreksi stok minus
  // dengan alasan berawalan "Retur ke Supplier <id>" supaya bisa ditelusuri ke catatan Barang Masuk-nya.
  const RSI = /^Retur (?:Sell In|barang masuk) (\S+)/;
  const rsiOf = k => { const m = RSI.exec(k.alasan || ''); return m && m[1]; };
  const ret = document.createElement('section');
  ret.className = 'card'; ret.id = 'stock-retur'; ret.hidden = true;
  ret.innerHTML = '<div class="card-h"><h2>Retur ke Supplier (kembalikan ke supplier)</h2></div>' +
    '<div class="card-b">'+
    '<input type="search" id="sr-q" placeholder="Cari nama barang atau supplier" aria-label="Cari Barang Masuk" style="margin:14px 0 8px">' +
    '<div class="rsi-head" aria-hidden="true"><span></span><span>Barang</span><span>Barang masuk</span><span>Jumlah</span><span>Retur</span></div><div id="sr-list"></div></div>';
  content.appendChild(ret);

  const renderRetur = (box, qv) => {
    box = box && box.nodeType ? box : $('sr-list');
    const db = S.db.get(), q = (qv != null ? qv : ($('sr-q').value || '')).trim().toLowerCase();
    const back = {}; db.koreksi.forEach(k => { const id = rsiOf(k); if (id) back[id] = (back[id] || 0) - k.delta; });
    const list = db.masuk.filter(m => !m.batal && !m.pending && S.katOk(m.pid)).slice().sort((a, b) => b.t - a.t).filter(m => { const p = S.P(m.pid); return !q || ((p ? p.nama : '') + ' ' + m.supplier).toLowerCase().includes(q); }).slice(0, 30);
    box.innerHTML = list.length ? list.map(m => {
      const p = S.P(m.pid), r = S.round2(back[m.id] || 0), sisa = S.round2(Math.min(m.qty - r, p ? p.stok : 0));
      const unit = S.esc(p ? p.satuan : '');
      return '<article class="si-item rsi-item" data-mid="' + S.esc(m.id) + '"><img class="si-img" src="' + S.esc(p ? S.img(p) : S.photoFallback()) + '" alt="" loading="lazy" onerror="this.onerror=null;this.src=SRB.photoFallback()">' +
        '<div class="rsi-main"><b>' + S.esc(p ? p.nama : '-') + '</b>' + katBadge(p) + (m.warna ? '<span class="op-w">' + S.swatch(m.warna) + ' ' + S.esc(m.warna) + '</span>' : '') + '</div>' +
        '<div class="rsi-when"><span>' + S.fmtDT(m.t) + '</span><small>' + S.esc(m.supplier || '-') + '</small>' + billLink(m) + '</div>' +
        '<div class="rsi-qty"><b class="num">' + S.num(m.qty) + ' ' + unit + '</b><small>masuk' + (r ? ' · diretur ' + S.num(r) : '') + '</small></div>' +
        '<div class="rsi-act">' + (sisa > 0 ? '<button type="button" class="btn sm ghost" data-rsi="' + S.esc(m.id) + '" data-max="' + sisa + '" data-no-icon>' + S.icon('send', 15) + ' Retur ke supplier</button>' : '<span class="badge orange">Sudah diretur seluruhnya</span>') + (r ? '<a href="#" class="rsi-go" data-go-rk="1">Lihat riwayat retur ›</a>' : '') + '</div></article>';
    }).join('') : '<p class="empty">Belum ada Barang Masuk yang bisa diretur.</p>';
  };
  $('sr-q').addEventListener('input', () => renderRetur());
  const onRsiClick = e => {
    const b = e.target.closest('[data-rsi]'); if (!b) return;
    const m = S.db.get().masuk.find(x => x.id === b.dataset.rsi), p = m && S.P(m.pid), max = Number(b.dataset.max); if (!p) return;
    const body = document.createElement('div');
    body.innerHTML = '<p style="margin:0 0 10px"><b>' + S.esc(p.nama) + (m.warna ? ' · warna ' + S.esc(m.warna) : '') + '</b><br><small>Barang Masuk ' + S.fmtDT(m.t) + ' · ' + S.esc(m.supplier || '-') + '</small></p>' +
      '<label class="f">Jumlah dikembalikan (maks ' + S.num(max) + ' ' + S.esc(p.satuan) + ')<input id="rsi-q" type="number" min="0" step="any" inputmode="decimal" value="' + max + '"></label>' +
      '<label class="f">Alasan<input id="rsi-a" placeholder="Contoh: rusak / pecah, salah kirim"></label>';
    S.modal({ title: 'Retur ke Supplier', body, actions: [{ label: 'Kembali', cls: 'ghost' }, { label: 'Retur ke supplier', cls: 'primary', onClick() {
      const qty = Number(body.querySelector('#rsi-q').value), why = body.querySelector('#rsi-a').value.trim();
      if (!(qty > 0) || qty > max) { S.toast('Jumlah harus antara 0 dan ' + S.num(max), 'err'); return false; }
      if (why.length < 3) { S.toast('Alasan wajib diisi', 'err'); return false; }
      try { S.adjustStock({ pid: p.id, warna: m.warna || undefined, delta: -qty, alasan: 'Retur barang masuk ' + m.id + ' ke ' + (m.supplier || 'supplier') + ': ' + why }); S.toast('Retur ke supplier tercatat. Stok ' + p.nama + ' −' + S.num(qty), 'ok'); } catch (err) { S.toast(err.message, 'err'); return false; }
      renderRetur(); stats(); if (window.__rkRefresh) window.__rkRefresh();
    } }] });
  };
  $('sr-list').addEventListener('click', onRsiClick);
  // Restock = barang retur penjualan (layak jual) yang masuk stok lagi
  const restockEv = () => { const db = S.db.get(), ev = []; db.returns.forEach(r => { const tx = db.tx.find(x => x.no === r.no); r.lines.forEach(l => { const it = tx && tx.items[l.index]; if (it && l.condition === 'good') ev.push({ k: 'rs', t: r.t, pid: it[0], qty: l.qty, ref: 'Retur penjualan ' + r.no }); }); }); return ev; };
  const rsiEv = () => S.db.get().koreksi.filter(rsiOf).map(k => ({ k: 'rsi', t: k.t, pid: k.pid, qty: -k.delta, ref: (k.alasan.split(' ke ')[1] || '').split(':')[0], mid: rsiOf(k), mi: rsiOf(k) }));

  const stats = () => {
    const from = S.startOfDay(Date.now()), ev = S.ledger().filter(e => e.t >= from);
    const sum = j => ev.filter(e => e.jenis === j).reduce((a, e) => a + Math.abs(e.qty), 0);
    const nIn = ev.filter(e => e.jenis === 'masuk').length, nOut = new Set(ev.filter(e => e.jenis === 'keluar').map(e => e.ref)).size;
    const rt = rsiEv().filter(e => e.t >= from), rq = rt.reduce((a, e) => a + e.qty, 0), rs = restockEv().filter(e => e.t >= from).reduce((a, e) => a + e.qty, 0);
    const tile = (l, v, sub, cls) => '<div class="ops-stat ' + cls + '"><span>' + l + '</span><b>' + v + '</b><small>' + sub + '</small></div>';
    $('sc-stats').innerHTML = tile('Barang Masuk', S.num(sum('masuk')), nIn + ' kali barang datang', 'in') + tile('Penjualan', S.num(sum('keluar')), nOut + ' nota', 'out') + ((own || kepala) ? tile('Retur ke Supplier', S.num(rq), rt.length + ' ke supplier', 'out') : '');
    const ps0 = S.db.get().products.filter(p => p.aktif !== false), tot = ps0.length;
    const habis = ps0.filter(p => p.stok <= 0).length, tipis = ps0.filter(p => p.stok > 0 && p.stok <= p.min).length, aman = tot - habis - tipis;
    const pct = n => tot ? Math.round(n * 100 / tot) : 0;
    const hl = (l, n, sub, cls, href) => '<a class="ops-stat ' + cls + '" href="' + href + '"><span>' + l + '</span><b>' + S.num(n) + ' <small class="of">dari ' + S.num(tot) + '</small></b><i class="bar"><i style="width:' + pct(n) + '%"></i></i><small>' + pct(n) + '% · ' + sub + '</small></a>';
    $('sc-health').innerHTML = hl('Aman', aman, 'stok di atas batas minimum', 'in', 'produk.html') + hl('Menipis', tipis, 'segera restok', 'warn', 'produk.html?f=menipis') + hl('Habis', habis, 'stok 0, tidak bisa dijual', 'out', 'produk.html?f=habis');
    const ps = S.db.get().products.filter(p => p.aktif !== false);
    $('sc-all').textContent = S.num(ps.length) + ' barang aktif';
    $('sc-in').textContent = 'Hari ini: ' + S.num(sum('masuk')) + ' masuk';
    $('sc-out').textContent = 'Hari ini: ' + S.num(sum('keluar')) + ' terjual';
    $('sc-retur').textContent = 'Hari ini: ' + rt.length + ' retur ke supplier';
  };

  // Tautan dua arah: Riwayat lengkap <-> Retur ke Supplier
  const openRetur = mid => {
    const c = menu.querySelector('[data-stock-view="retur"]'); if (!c) return;
    $('stock-rekap').hidden = true; c.click();
    setTimeout(() => { const a = $('sr-list').querySelector('[data-mid="' + CSS.escape(mid) + '"]'); if (a) { a.scrollIntoView({ block: 'center', behavior: 'smooth' }); a.classList.add('rk-flash'); setTimeout(() => a.classList.remove('rk-flash'), 2200); } }, 60);
  };
  $('sr-list').addEventListener('click', e => {
    if (!e.target.closest('[data-go-rk]')) return; e.preventDefault(); e.stopPropagation();
    const c = menu.querySelector('[data-stock-view="history"]'); if (!c) return;
    ret.hidden = true; c.click();
    setTimeout(() => { const y = document.querySelector('#stock-rekap [data-rk="y"]'), k = document.querySelector('#stock-rekap [data-rkk="rsi"]'); y && y.click(); k && k.click(); }, 30);
  }, true);
  // Kartu Retur ditangani di sini; kartu lain diteruskan ke stok.js.
  menu.addEventListener('click', e => {
    const b = e.target.closest('[data-stock-view]'); if (!b) return;
    ret.hidden = b.dataset.stockView !== 'retur';
    if (b.dataset.stockView !== 'retur') return;
    e.stopImmediatePropagation();
    menu.hidden = true; content.hidden = false; $('stock-in').hidden = true; $('stock-history').hidden = true;
    renderRetur(); $('stock-back').focus({ preventScroll: true }); scrollTo(0, 0);
  }, true);
  // Fokus per kartu: Barang Masuk hanya Barang Masuk, Penjualan hanya Penjualan.
  const TITLE = { in: 'Semua riwayat Barang Masuk', out: 'Penjualan (barang terjual)', history: 'Riwayat lengkap: Barang Masuk, Penjualan, koreksi' };
  menu.addEventListener('click', e => {
    const b = e.target.closest('[data-stock-view]'); if (!b) return;
    const v = b.dataset.stockView; content.dataset.mode = v;
    setTimeout(() => {
      if (v === 'in') $('stock-history').hidden = true;
      if (v === 'out') {
        $('stock-history').hidden = false;
        document.querySelector('#view-tabs [data-v="mutasi"]').click();
        document.querySelector('#tabs [data-j="' + (v === 'in' ? 'masuk' : 'keluar') + '"]').click();
      }
      if (v === 'history') document.querySelector('#tabs [data-j=""]').click();
      const mh = document.querySelector('#sec-mutasi h2'); if (mh && TITLE[v]) mh.textContent = TITLE[v];
    }, 0);
  });
  $('stock-back').textContent = '← Kembali';
  $('stock-back').addEventListener('click', () => { ret.hidden = true; stats(); });

  // Nama-nama di dalam halaman
  const h = document.querySelector('#stock-in h2'); if (h) h.textContent = 'Barang Masuk (dari supplier)';
  const sv = document.querySelector('#f button[type=submit]'); if (sv) sv.innerHTML = S.icon('save', 16) + 'Simpan Barang Masuk';
  const br = $('btn-restok'); if (br) {
    br.innerHTML = S.icon('list', 16) + 'Daftar belanja restok';
    const wa = document.createElement('button'); wa.type = 'button'; wa.className = 'btn sm wa-btn'; wa.id = 'btn-wa-restok';
    wa.innerHTML = '<img src="assets/ikon/whatsapp.png" alt="" width="20" height="20" class="wa-ic">Pesan ke supplier';
    wa.title = 'Pilih barang yang menipis atau habis, lalu kirim daftarnya lewat WhatsApp';
    wa.onclick = () => br.click(); br.before(wa);
  }
  const kr = $('koreksi'); if (kr) kr.innerHTML = S.icon('clipboard', 16) + 'Cocokkan stok fisik';
  const tl = { masuk: 'Barang Masuk', keluar: 'Penjualan (terjual)' };
  document.querySelectorAll('#tabs [data-j]').forEach(b => { if (tl[b.dataset.j]) b.textContent = tl[b.dataset.j]; });
  const vt = document.querySelector('#view-tabs [data-v="mutasi"]'); if (vt) vt.innerHTML = 'Riwayat <small>(Barang Masuk &amp; Penjualan)</small>';
  const rh = document.querySelector('#sec-rekap h2'); if (rh) rh.textContent = 'Rekap Barang Masuk vs Penjualan per Barang';

  // Riwayat lengkap: kartu rekap per hari / per bulan / per tahun
  const BL = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  const rk = document.createElement('section'); rk.className = 'card'; rk.id = 'stock-rekap'; rk.hidden = true;
  const ico = d => ic(d);
  rk.innerHTML = '<div class="card-h"><h2>Riwayat lengkap Barang Masuk, Penjualan &amp; Retur ke Supplier</h2></div><div class="card-b">' +
    '<div class="rk-seg" role="tablist" aria-label="Periode rekap"><button type="button" data-rk="d" class="on">Per hari</button><button type="button" data-rk="m">Per bulan</button><button type="button" data-rk="y">Per tahun</button></div>' +
    '<div class="rk-seg rk-kind" role="tablist" aria-label="Jenis catatan"><button type="button" data-rkk="all" class="on">Semua</button><button type="button" data-rkk="in">Barang Masuk</button><button type="button" data-rkk="out">Penjualan</button>' + (own ? '<button type="button" data-rkk="rsi">Retur ke Supplier</button>' : '') + '</div>' +
    '<div id="rk-body"><div class="rk-pick" id="rk-pick"></div><div class="ops-stats" id="rk-stats"></div><p class="kasir-q" id="rk-title" style="margin:16px 0 8px"></p><div id="rk-list"></div><div id="rk-retur" hidden><p class="kasir-q" style="margin:18px 0 8px">Barang masuk yang bisa diretur ke supplier</p><input type="search" id="rk-sr-q" placeholder="Cari nama barang atau supplier" aria-label="Cari Barang Masuk" style="margin:0 0 8px"><div id="rk-sr-list"></div></div><button type="button" class="btn ghost" id="rk-more" data-no-icon hidden style="width:100%;margin-top:6px">Tampilkan lebih banyak</button></div></div>';
  content.appendChild(rk);
  let rkMode = 'd', rkN = 30, rkK = 'all';
  const events = () => {
    const db = S.db.get(), ev = [];
    db.masuk.forEach(m => { if (!m.batal && !m.pending && S.katOk(m.pid)) ev.push({ k: 'in', t: m.t, pid: m.pid, qty: m.qty, ref: m.supplier || m.sj || '', mi: m.id }); });
    db.tx.forEach(x => { if (!x.batal) x.items.forEach(l => S.katOk(l[0]) && ev.push({ k: 'out', t: x.t, pid: l[0], qty: S.lineBase(l), ref: x.no })); });
    ev.push(...rsiEv().filter(e => S.katOk(e.pid)));
    return ev.sort((a, b) => b.t - a.t);
  };
  const years = () => { const ev = events(), now = new Date().getFullYear(), min = ev.length ? new Date(ev[ev.length - 1].t).getFullYear() : now; const ys = []; for (let y = now; y >= min; y--) ys.push(y); return ys; };
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const buildPick = () => {
    const now = new Date(), yo = years().map(y => '<option>' + y + '</option>').join('');
    $('rk-pick').innerHTML = rkMode === 'd' ? '<label class="f">Pilih tanggal<input type="date" id="rk-d" value="' + ymd(now) + '" max="' + ymd(now) + '"></label>'
      : rkMode === 'm' ? '<label class="f">Bulan<select id="rk-m">' + BL.map((b, i) => '<option value="' + i + '"' + (i === now.getMonth() ? ' selected' : '') + '>' + b + '</option>').join('') + '</select></label><label class="f">Tahun<select id="rk-y">' + yo + '</select></label>'
      : '<label class="f">Tahun<select id="rk-y">' + yo + '</select></label>';
    $('rk-pick').querySelectorAll('input,select').forEach(i => i.addEventListener('change', () => { rkN = 30; renderRk(); }));
  };
  const range = () => {
    if (rkMode === 'd') { const [y, m, d] = $('rk-d').value.split('-').map(Number); const a = new Date(y, m - 1, d); return [a.getTime(), new Date(y, m - 1, d + 1).getTime(), 'Tanggal ' + d + ' ' + BL[m - 1] + ' ' + y]; }
    const y = Number($('rk-y').value);
    if (rkMode === 'm') { const m = Number($('rk-m').value); return [new Date(y, m, 1).getTime(), new Date(y, m + 1, 1).getTime(), BL[m] + ' ' + y]; }
    return [new Date(y, 0, 1).getTime(), new Date(y + 1, 0, 1).getTime(), 'Tahun ' + y];
  };
  const KL = { in: ['Barang Masuk', 'green', '+'], out: ['Penjualan', 'blue', '−'], rs: ['Restock', 'orange', '+'], rsi: ['Retur ke Supplier', 'red', '−'] };
  const renderRk = () => {
    const [a, b, lbl] = range(), ev = events().filter(e => e.t >= a && e.t < b);
    const q = k => ev.filter(e => e.k === k).reduce((s, e) => s + e.qty, 0), n = k => ev.filter(e => e.k === k).length;
    const nota = new Set(ev.filter(e => e.k === 'out').map(e => e.ref)).size;
    const tile = (l, v, sub, cls) => '<div class="ops-stat ' + cls + '"><span>' + l + '</span><b>' + v + '</b><small>' + sub + '</small></div>';
    $('rk-stats').innerHTML = tile('Barang Masuk', S.num(q('in')), n('in') + ' kali barang datang', 'in') + tile('Penjualan', S.num(q('out')), nota + ' nota terjual', 'out') + ((own || kepala) ? tile('Retur ke Supplier', S.num(q('rsi')), n('rsi') + ' ke supplier', 'out') : '');
    const shown = rkK === 'all' ? ev : ev.filter(e => e.k === rkK);
    $('rk-title').textContent = 'Catatan ' + lbl + ' (' + shown.length + ')';
    $('rk-list').innerHTML = shown.length ? '<div class="rk-rows">' + shown.slice(0, rkN).map(e => { const p = S.P(e.pid), k = KL[e.k]; return '<div class="rk-row rk-' + e.k + '"' + (e.mid ? ' data-mid="' + S.esc(e.mid) + '" role="button" tabindex="0" title="Buka di Retur ke Supplier"' : '') + '><span class="rk-dt">' + S.fmtDT(e.t) + '</span><span class="rk-nm"><b>' + S.esc(p ? p.nama : '-') + '</b>' + (e.ref ? '<small>' + S.esc(e.ref) + '</small>' : '') + billLink(e.mi ? { id: e.mi } : null) + '</span><span class="badge ' + k[1] + '">' + k[0] + '</span><span class="rk-qt">' + k[2] + S.num(e.qty) + ' ' + S.esc(p ? p.satuan : '') + '</span></div>'; }).join('') + '</div>' : '<p class="empty">Tidak ada catatan pada ' + lbl + '.</p>';
    $('rk-more').hidden = shown.length <= rkN;
    $('rk-retur').hidden = rkK !== 'rsi';
    if (rkK === 'rsi') { renderRetur($('rk-sr-list'), $('rk-sr-q').value); $('rk-sr-list').querySelectorAll('[data-go-rk]').forEach(a => a.replaceWith(Object.assign(document.createElement('i'), { className: 'badge orange', textContent: a.textContent.replace(' · lihat riwayat ›', '') }))); }
  };
  $('rk-more').onclick = () => { rkN += 30; renderRk(); };
  $('rk-sr-q').addEventListener('input', () => renderRk());
  $('rk-sr-list').addEventListener('click', onRsiClick);
  window.__rkRefresh = () => { if (!rk.hidden) renderRk(); };
  rk.addEventListener('click', e => {
    const row = e.target.closest('.rk-row[data-mid]');
    if (row) { openRetur(row.dataset.mid); return; }
    const p = e.target.closest('[data-rk]'), k = e.target.closest('[data-rkk]');
    if (p) { rkMode = p.dataset.rk; rk.querySelectorAll('[data-rk]').forEach(x => x.classList.toggle('on', x === p)); buildPick(); }
    else if (k) { rkK = k.dataset.rkk; rk.querySelectorAll('[data-rkk]').forEach(x => x.classList.toggle('on', x === k)); }
    else return;
    rkN = 30; renderRk();
  });
  menu.addEventListener('click', e => {
    const b = e.target.closest('[data-stock-view]'); if (!b) return;
    rk.hidden = b.dataset.stockView !== 'history';
    if (rk.hidden) return;
    e.stopImmediatePropagation(); content.dataset.mode = 'history';
    menu.hidden = true; content.hidden = false; $('stock-in').hidden = true; $('stock-history').hidden = true; ret.hidden = true;
    buildPick(); renderRk(); scrollTo(0, 0);
  }, true);
  // Di dalam rekap: Kembali dulu ke pilihan rekap, baru ke menu utama
  $('stock-back').addEventListener('click', e => {
    rk.hidden = true;
  }, true);
  window.addEventListener('srb:update', () => { if (!rk.hidden && rkMode) renderRk(); });

  // Barang Masuk: alur jelas. 1) catat barang datang  2) langsung terlihat di "Baru dicatat"  3) semua riwayat di bawah
  const si = document.createElement('section'); si.className = 'card si-recent'; si.id = 'si-recent';
  si.innerHTML = '<div class="card-h"><h2>Riwayat Barang Masuk</h2></div>' +
    '<div class="card-b">' +
    '<div id="si-list" style="margin-top:14px"></div><button type="button" class="btn ghost" id="si-more" data-no-icon hidden style="width:100%;margin-top:6px">Tampilkan lebih banyak</button></div>';
  const sin = $('stock-in'); if (sin) sin.append(si);
  if (!own) {
    const ol = si.querySelector('.rt-steps');
    if (ol) ol.innerHTML = '<li>Barang datang, isi formulir di atas lalu tekan <b>Simpan Barang Masuk</b>.</li><li>Catatannya muncul paling atas dengan label kuning <b>Menunggu approve</b>.</li><li>Owner mengecek lalu meng-approve. Setelah itu label jadi hijau <b>Sudah di-approve</b> dan stok otomatis bertambah.</li><li>Salah catat? Beri tahu owner supaya dibatalkan.</li>';
  }
  let lastTop = null;
  let siN = 10;
  const renderSi = (flash) => {
    const all = SRB.db.get().masuk.filter(m => S.katOk(m.pid)).sort((a, b) => b.t - a.t), ev = all.slice(0, siN);
    $('si-more').hidden = all.length <= siN;
    const wait = all.filter(m => m.pending && !m.batal).length;
    $('si-list').innerHTML = (wait ? '<p class="si-waitnote">' + S.icon('clock', 16) + ' <b>' + wait + ' Barang Masuk menunggu approve.</b>' + (own ? '' : ' Stok bertambah setelah owner approve.') + '</p>' : '') + (ev.length ? ev.map((e, i) => {
      const p = S.P(e.pid), st = e.batal ? 'void' : e.pending ? 'wait' : 'ok';
      const badge = st === 'void' ? '<i class="si-st void">Dibatalkan</i>' : st === 'wait' ? '<i class="si-st wait">' + S.icon('clock', 13) + ' Menunggu approve</i>' : '<i class="si-st ok">' + S.icon('check', 13) + ' Sudah di-approve · masuk stok</i>';
      const btns = st === 'void' || !own ? '' : '<div class="si-acts">' + (st === 'wait' ? '<button type="button" class="btn sm green si-ok" data-si-ok="' + S.esc(e.id) + '" data-no-icon>' + S.icon('check', 15) + ' Approve, masukkan ke stok</button>' : '') + '<button type="button" class="btn sm ghost si-void" data-si-void="' + S.esc(e.id) + '" data-no-icon>Batalkan</button></div>';
      return '<article class="si-item ' + st + (flash && i === 0 ? ' new' : '') + '"><img class="si-img" src="' + S.esc(p ? S.img(p) : S.photoFallback()) + '" alt="" loading="lazy" onerror="this.onerror=null;this.src=SRB.photoFallback()"><div>' + badge + '<b>' + S.esc(p ? p.nama : '-') + '</b>' + katBadge(p) + (e.warna ? '<span class="op-w">' + S.swatch(e.warna) + ' ' + S.esc(e.warna) + '</span>' : '') + '<span class="si-qty">Masuk +' + S.num(e.qty) + ' ' + S.esc(p ? p.satuan : '') + '</span><small>' + S.fmtDT(e.t) + ' · ' + S.esc([e.supplier, e.cat].filter(Boolean).join(' · ') || '-') + '</small>' + billLink(e) + '<small>Stok sekarang: <b>' + S.num(p ? p.stok : 0) + '</b>' + (st === 'wait' ? ' → <b>' + S.num(S.round2((p ? p.stok : 0) + e.qty)) + '</b> setelah approve' : '') + (e.ok ? ' · di-approve ' + S.fmtDT(e.ok.t) : '') + '</small></div>' + btns + '</article>'; }).join('') : '<p class="empty">Belum ada Barang Masuk. Isi formulir di atas saat barang datang.</p>');
    lastTop = ev[0] && ev[0].id;
  };
  $('si-more').onclick = () => { siN += 10; renderSi(false); };
  $('si-list').addEventListener('click', e => { const ok = e.target.closest('[data-si-ok]'); if (ok) { try { const m = S.approveStockIn(ok.dataset.siOk); const p = S.P(m.pid); S.toast('Di-approve. Stok ' + (p ? p.nama : '') + ' bertambah +' + S.num(m.qty), 'ok'); } catch (err) { S.toast(err.message, 'err'); } renderSi(false); stats(); return; } const b = e.target.closest('[data-si-void]'); if (!b) return; const t = document.createElement('i'); t.dataset.void = b.dataset.siVoid; $('sec-mutasi').append(t); t.click(); t.remove(); });
  menu.addEventListener('click', e => { const b = e.target.closest('[data-stock-view="in"]'); if (b) renderSi(false); });
  window.addEventListener('srb:update', () => { if (content.dataset.mode === 'in' && !content.hidden) { const before = lastTop; renderSi(false); if (lastTop && lastTop !== before) { renderSi(true); si.scrollIntoView({ behavior: 'smooth', block: 'center' }); } } });

  content.addEventListener('click', e => { const a = e.target.closest('[data-open-bill]'); if (!a) return; e.preventDefault(); e.stopPropagation(); window.dispatchEvent(new CustomEvent('srb:open-bill', { detail: a.dataset.openBill })); }, true);
  window.addEventListener('srb:update', () => { stats(); if (!ret.hidden) renderRetur(); });
  // Dari Dashboard: stok.html#in / #out / #retur / #history langsung membuka kartunya
  const hv = location.hash.slice(1); if (['in', 'out', 'retur', 'history'].includes(hv)) setTimeout(() => { const c = menu.querySelector('[data-stock-view="' + hv + '"]'); if (c) c.click(); }, 0);
  stats();
})(window.SRB);
