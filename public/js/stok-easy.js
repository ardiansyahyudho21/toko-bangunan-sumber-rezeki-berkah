/* TB SRB - stok-easy.js : halaman Sell In & Sell Out dalam bentuk kartu.
   Sell In = barang masuk dari supplier, Sell Out = barang terjual lewat kasir,
   Retur = barang yang sudah dibeli pelanggan lalu dikembalikan. Logika simpan tetap di stok.js. */
(function (S) {
  'use strict';
  if (!S.ok || document.body.dataset.page !== 'stok') return;
  const $ = id => document.getElementById(id);
  const menu = $('stock-menu'), content = $('stock-content');
  if (!menu || !content) return;
  const ic = d => '<span class="ic"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg></span>';
  const CARDS = [
    { href: 'produk.html', t: 'Daftar Barang', d: 'Semua barang toko: cari barang, ubah harga, foto, rak, dan stok minimum.', i: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>', id: 'sc-all' },
    { v: 'in', t: 'Sell In', d: 'Barang masuk dari supplier. Catat di sini setiap barang datang supaya stok bertambah.', i: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>', id: 'sc-in' },
    { v: 'out', t: 'Sell Out', d: 'Barang keluar karena terjual. Tercatat otomatis dari kasir, tidak perlu diisi.', i: '<path d="M12 21V9"/><path d="m7 14 5-5 5 5"/><path d="M5 3h14"/>', id: 'sc-out' },
    { v: 'retur', t: 'Retur', d: 'Barang yang sudah dibeli pelanggan lalu dikembalikan. Layak jual masuk stok lagi.', i: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>', id: 'sc-retur' },
    { v: 'history', t: 'Riwayat lengkap', d: 'Semua catatan Sell In, Sell Out, retur, dan koreksi stok, plus rekap per barang.', i: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>' }
  ];
  menu.className = 'stock-menu card stock-cards';
  menu.innerHTML = '<div class="card-b"><p class="kasir-q">Mau mengurus apa?</p><div class="kasir-cards">' +
    CARDS.map(c => (c.href ? '<a class="kasir-card" href="' + c.href + '">' : '<button type="button" class="kasir-card" data-stock-view="' + c.v + '">') + ic(c.i) + '<b>' + c.t + '</b><small>' + c.d + '</small>' + (c.id ? '<em id="' + c.id + '"></em>' : '') + (c.href ? '</a>' : '</button>')).join('') +
    '</div></div><div class="card-b ops-today"><p class="kasir-q">Kondisi stok</p><div class="ops-stats stock-health" id="sc-health"></div><button type="button" class="wa-restok" id="sc-wa"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 1-13.5 7.8L3 21l1.2-4.5A9 9 0 1 1 21 12z"/></svg><span><b>Pesan restok ke supplier lewat WhatsApp</b><small id="sc-wa-sub">Pilih barang yang menipis atau habis, lalu kirim daftarnya.</small></span></button></div><div class="card-b ops-today"><p class="kasir-q">Hari ini</p><div class="ops-stats" id="sc-stats"></div></div>';

  // Bagian Retur
  const ret = document.createElement('section');
  ret.className = 'card'; ret.id = 'stock-retur'; ret.hidden = true;
  ret.innerHTML = '<div class="card-h"><h2>Retur barang</h2><div class="grow"></div><select id="sr-days" aria-label="Periode retur" style="width:auto"><option value="7">7 hari</option><option value="30" selected>30 hari</option><option value="0">Semua</option></select></div>' +
    '<div class="card-b"><p class="choice-hint">Barang yang dikembalikan pelanggan. <b>Layak jual</b> otomatis masuk stok lagi; <b>rusak</b> tidak menambah stok. Untuk mencatat retur baru, buka <a href="operasional.html#retur">Uang Toko &amp; Retur → Retur barang</a>.</p><div id="sr-list"></div></div>';
  content.appendChild(ret);

  const renderRetur = () => {
    const days = Number($('sr-days').value), from = days ? S.addDays(S.startOfDay(Date.now()), -(days - 1)) : 0, db = S.db.get();
    const list = db.returns.filter(r => r.t >= from).slice().reverse();
    $('sr-list').innerHTML = list.length ? list.map(r => {
      const tx = db.tx.find(x => x.no === r.no);
      const lines = r.lines.map(l => { const it = tx && tx.items[l.index], p = it && S.P(it[0]); return '<li><span>' + S.esc(p ? p.nama : '-') + '</span><b>' + S.num(l.qty) + ' ' + S.esc(p ? p.satuan : '') + '</b><i class="badge ' + (l.condition === 'good' ? 'green">Masuk stok lagi' : 'red">Rusak') + '</i></li>'; }).join('');
      return '<article class="ret-item"><header><div><b>' + S.esc(tx && tx.pelanggan || 'Umum') + '</b><small>' + S.esc(r.no) + ' · ' + S.fmtDT(r.t) + '</small></div><b>' + S.rp(r.amount) + '</b></header><ul>' + lines + '</ul><p>Alasan: ' + S.esc(r.reason) + '</p></article>';
    }).join('') : '<p class="empty">Belum ada retur pada periode ini.</p>';
  };
  $('sr-days').addEventListener('change', renderRetur);

  const stats = () => {
    const from = S.startOfDay(Date.now()), ev = S.ledger().filter(e => e.t >= from);
    const sum = j => ev.filter(e => e.jenis === j).reduce((a, e) => a + Math.abs(e.qty), 0);
    const nIn = ev.filter(e => e.jenis === 'masuk').length, nOut = new Set(ev.filter(e => e.jenis === 'keluar').map(e => e.ref)).size;
    const rt = S.db.get().returns.filter(r => r.t >= from), rq = rt.reduce((a, r) => a + r.lines.reduce((b, l) => b + l.qty, 0), 0);
    const tile = (l, v, sub, cls) => '<div class="ops-stat ' + cls + '"><span>' + l + '</span><b>' + v + '</b><small>' + sub + '</small></div>';
    $('sc-stats').innerHTML = tile('Sell In', S.num(sum('masuk')), nIn + ' kali barang datang', 'in') + tile('Sell Out', S.num(sum('keluar')), nOut + ' nota', 'out') + tile('Retur', S.num(rq), rt.length + ' retur', 'rf') ;
    const ps0 = S.db.get().products.filter(p => p.aktif !== false), tot = ps0.length;
    const habis = ps0.filter(p => p.stok <= 0).length, tipis = ps0.filter(p => p.stok > 0 && p.stok <= p.min).length, aman = tot - habis - tipis;
    const pct = n => tot ? Math.round(n * 100 / tot) : 0;
    const hl = (l, n, sub, cls, href) => '<a class="ops-stat ' + cls + '" href="' + href + '"><span>' + l + '</span><b>' + S.num(n) + ' <small class="of">dari ' + S.num(tot) + '</small></b><i class="bar"><i style="width:' + pct(n) + '%"></i></i><small>' + pct(n) + '% · ' + sub + '</small></a>';
    $('sc-wa-sub').textContent = (habis + tipis) ? (habis + tipis) + ' barang perlu dipesan (' + tipis + ' menipis, ' + habis + ' habis). Ketuk untuk memilih dan mengirim daftarnya.' : 'Semua stok aman. Tetap bisa dipakai untuk memesan barang lain.';
    $('sc-health').innerHTML = hl('Aman', aman, 'stok di atas batas minimum', 'in', 'produk.html') + hl('Menipis', tipis, 'segera restok', 'warn', 'produk.html?f=menipis') + hl('Habis', habis, 'stok 0, tidak bisa dijual', 'out', 'produk.html?f=habis');
    const ps = S.db.get().products.filter(p => p.aktif !== false);
    $('sc-all').textContent = S.num(ps.length) + ' barang aktif';
    $('sc-in').textContent = 'Hari ini: ' + S.num(sum('masuk')) + ' masuk';
    $('sc-out').textContent = 'Hari ini: ' + S.num(sum('keluar')) + ' terjual';
    $('sc-retur').textContent = 'Hari ini: ' + rt.length + ' retur';
  };

  $('sc-wa').addEventListener('click', () => $('btn-restok').click());
  // Kartu Retur ditangani di sini; kartu lain diteruskan ke stok.js.
  menu.addEventListener('click', e => {
    const b = e.target.closest('[data-stock-view]'); if (!b) return;
    ret.hidden = b.dataset.stockView !== 'retur';
    if (b.dataset.stockView !== 'retur') return;
    e.stopImmediatePropagation();
    menu.hidden = true; content.hidden = false; $('stock-in').hidden = true; $('stock-history').hidden = true;
    renderRetur(); $('stock-back').focus({ preventScroll: true }); scrollTo(0, 0);
  }, true);
  $('stock-back').textContent = '← Kembali';
  $('stock-back').addEventListener('click', () => { ret.hidden = true; stats(); });

  // Nama-nama di dalam halaman
  const h = document.querySelector('#stock-in h2'); if (h) h.textContent = 'Sell In (barang masuk dari supplier)';
  const sv = document.querySelector('#f button[type=submit]'); if (sv) sv.textContent = 'Simpan Sell In';
  const tl = { masuk: 'Sell In', keluar: 'Sell Out (terjual)' };
  document.querySelectorAll('#tabs [data-j]').forEach(b => { if (tl[b.dataset.j]) b.textContent = tl[b.dataset.j]; });
  const vt = document.querySelector('#view-tabs [data-v="mutasi"]'); if (vt) vt.innerHTML = 'Riwayat <small>(Sell In &amp; Sell Out)</small>';
  const mh = document.querySelector('#sec-mutasi h2'); if (mh) mh.textContent = 'Riwayat Sell In & Sell Out';
  const rh = document.querySelector('#sec-rekap h2'); if (rh) rh.textContent = 'Rekap Sell In vs Sell Out per Barang';

  window.addEventListener('srb:update', () => { stats(); if (!ret.hidden) renderRetur(); });
  stats();
})(window.SRB);
