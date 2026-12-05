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
  const own = S.isOwner();
  if (!own) document.body.classList.add('stok-kasir');
  const CARDS = [
    { href: 'produk.html', t: 'Daftar Barang', d: 'Semua barang toko: cari barang, ubah harga, foto, rak, dan stok minimum.', i: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>', id: 'sc-all' },
    { v: 'in', t: 'Sell In', d: 'Barang masuk dari supplier. Catat di sini setiap barang datang supaya stok bertambah.', i: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>', id: 'sc-in' },
    { v: 'out', t: 'Sell Out', d: 'Barang keluar karena terjual. Tercatat otomatis dari kasir, tidak perlu diisi.', i: '<path d="M12 21V9"/><path d="m7 14 5-5 5 5"/><path d="M5 3h14"/>', id: 'sc-out' },
    { v: 'retur', t: 'Retur Sell In', d: 'Kembalikan barang ke supplier (rusak, salah kirim, kelebihan). Stok berkurang.', i: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>', id: 'sc-retur' },
    { v: 'history', t: 'Riwayat lengkap', d: 'Rekap Sell In, Sell Out, dan Retur Sell In. Pilih rekap per hari, per bulan, atau per tahun.', i: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>' }
  ].filter(c => own || c.v !== 'retur').map(c => own || c.href !== 'produk.html' ? c : Object.assign({}, c, { d: 'Cari barang, lihat harga jual, stok, dan letak rak.' }));
  menu.className = 'stock-menu card stock-cards';
  menu.innerHTML = '<div class="card-b"><p class="kasir-q">Mau mengurus apa?</p><div class="kasir-cards">' +
    CARDS.map(c => (c.href ? '<a class="kasir-card" href="' + c.href + '">' : '<button type="button" class="kasir-card" data-stock-view="' + c.v + '">') + ic(c.i) + '<b>' + c.t + '</b><small>' + c.d + '</small>' + (c.id ? '<em id="' + c.id + '"></em>' : '') + (c.href ? '</a>' : '</button>')).join('') +
    '</div></div><div class="card-b ops-today"><p class="kasir-q">Kondisi stok</p><div class="ops-stats stock-health" id="sc-health"></div></div><div class="card-b ops-today"><p class="kasir-q">Hari ini</p><div class="ops-stats" id="sc-stats"></div></div>';

  // Bagian Retur Sell In: barang dikembalikan ke supplier. Dicatat sebagai koreksi stok minus
  // dengan alasan berawalan "Retur Sell In <id>" supaya bisa ditelusuri ke catatan Sell In-nya.
  const RSI = /^Retur Sell In (\S+)/;
  const rsiOf = k => { const m = RSI.exec(k.alasan || ''); return m && m[1]; };
  const ret = document.createElement('section');
  ret.className = 'card'; ret.id = 'stock-retur'; ret.hidden = true;
  ret.innerHTML = '<div class="card-h"><h2>Retur Sell In (kembalikan ke supplier)</h2></div>' +
    '<div class="card-b"><div class="rt-explain"><p><b>Apa itu Retur Sell In?</b> Barang yang <b>sudah datang dari supplier</b> ternyata rusak, salah kirim, atau kelebihan, lalu <b>dikembalikan ke supplier</b>. Stok barang itu otomatis <b>berkurang</b>.</p>' +
    '<ol class="rt-steps"><li>Pilih catatan Sell In di bawah (yang sudah di-approve).</li><li>Isi jumlah yang dikembalikan dan alasannya.</li><li>Tekan <b>Retur ke supplier</b>. Stok langsung dikurangi.</li></ol>' +
    '<p class="choice-hint" style="margin-top:8px">Retur dari <b>pelanggan</b> dicatat di <a href="operasional.html#retur">Uang Toko → Retur penjualan</a>.</p></div>' +
    '<input type="search" id="sr-q" placeholder="Cari nama barang atau supplier" aria-label="Cari Sell In" style="margin:14px 0 8px">' +
    '<div id="sr-list"></div></div>';
  content.appendChild(ret);

  const renderRetur = (box, qv) => {
    box = box && box.nodeType ? box : $('sr-list');
    const db = S.db.get(), q = (qv != null ? qv : ($('sr-q').value || '')).trim().toLowerCase();
    const back = {}; db.koreksi.forEach(k => { const id = rsiOf(k); if (id) back[id] = (back[id] || 0) - k.delta; });
    const list = db.masuk.filter(m => !m.batal && !m.pending).slice().sort((a, b) => b.t - a.t).filter(m => { const p = S.P(m.pid); return !q || ((p ? p.nama : '') + ' ' + m.supplier).toLowerCase().includes(q); }).slice(0, 30);
    box.innerHTML = list.length ? list.map(m => {
      const p = S.P(m.pid), r = S.round2(back[m.id] || 0), sisa = S.round2(Math.min(m.qty - r, p ? p.stok : 0));
      return '<article class="si-item rsi-item" data-mid="' + S.esc(m.id) + '"><img class="si-img" src="' + S.esc(p ? S.img(p) : S.photoFallback()) + '" alt="" loading="lazy" onerror="this.onerror=null;this.src=SRB.photoFallback()"><div><b>' + S.esc(p ? p.nama : '-') + '</b><small>' + S.fmtDT(m.t) + ' · ' + S.esc(m.supplier || '-') + '</small>' + (r ? '<small><a href="#" class="badge orange rsi-go" data-go-rk="1">Sudah diretur ' + S.num(r) + ' ' + S.esc(p ? p.satuan : '') + ' · lihat riwayat ›</a></small>' : '') + '</div>' +
        (sisa > 0 ? '<div class="si-acts"><button type="button" class="btn sm ghost" data-rsi="' + S.esc(m.id) + '" data-max="' + sisa + '" data-no-icon>' + S.icon('send', 15) + ' Retur ke supplier</button></div>' : '') + '</article>';
    }).join('') : '<p class="empty">Belum ada Sell In yang bisa diretur.</p>';
  };
  $('sr-q').addEventListener('input', () => renderRetur());
  const onRsiClick = e => {
    const b = e.target.closest('[data-rsi]'); if (!b) return;
    const m = S.db.get().masuk.find(x => x.id === b.dataset.rsi), p = m && S.P(m.pid), max = Number(b.dataset.max); if (!p) return;
    const body = document.createElement('div');
    body.innerHTML = '<p style="margin:0 0 10px"><b>' + S.esc(p.nama) + '</b><br><small>Sell In ' + S.fmtDT(m.t) + ' · ' + S.esc(m.supplier || '-') + '</small></p>' +
      '<label class="f">Jumlah dikembalikan (maks ' + S.num(max) + ' ' + S.esc(p.satuan) + ')<input id="rsi-q" type="number" min="0" step="any" inputmode="decimal" value="' + max + '"></label>' +
      '<label class="f">Alasan<input id="rsi-a" placeholder="Contoh: rusak / pecah, salah kirim"></label>';
    S.modal({ title: 'Retur Sell In ke supplier', body, actions: [{ label: 'Kembali', cls: 'ghost' }, { label: 'Retur ke supplier', cls: 'primary', onClick() {
      const qty = Number(body.querySelector('#rsi-q').value), why = body.querySelector('#rsi-a').value.trim();
      if (!(qty > 0) || qty > max) { S.toast('Jumlah harus antara 0 dan ' + S.num(max), 'err'); return false; }
      if (why.length < 3) { S.toast('Alasan wajib diisi', 'err'); return false; }
      try { S.adjustStock({ pid: p.id, delta: -qty, alasan: 'Retur Sell In ' + m.id + ' ke ' + (m.supplier || 'supplier') + ': ' + why }); S.toast('Retur ke supplier tercatat. Stok ' + p.nama + ' −' + S.num(qty), 'ok'); } catch (err) { S.toast(err.message, 'err'); return false; }
      renderRetur(); stats(); if (window.__rkRefresh) window.__rkRefresh();
    } }] });
  };
  $('sr-list').addEventListener('click', onRsiClick);
  // Restock = barang retur penjualan (layak jual) yang masuk stok lagi
  const restockEv = () => { const db = S.db.get(), ev = []; db.returns.forEach(r => { const tx = db.tx.find(x => x.no === r.no); r.lines.forEach(l => { const it = tx && tx.items[l.index]; if (it && l.condition === 'good') ev.push({ k: 'rs', t: r.t, pid: it[0], qty: l.qty, ref: 'Retur penjualan ' + r.no }); }); }); return ev; };
  const rsiEv = () => S.db.get().koreksi.filter(rsiOf).map(k => ({ k: 'rsi', t: k.t, pid: k.pid, qty: -k.delta, ref: (k.alasan.split(' ke ')[1] || '').split(':')[0], mid: rsiOf(k) }));

  const stats = () => {
    const from = S.startOfDay(Date.now()), ev = S.ledger().filter(e => e.t >= from);
    const sum = j => ev.filter(e => e.jenis === j).reduce((a, e) => a + Math.abs(e.qty), 0);
    const nIn = ev.filter(e => e.jenis === 'masuk').length, nOut = new Set(ev.filter(e => e.jenis === 'keluar').map(e => e.ref)).size;
    const rt = rsiEv().filter(e => e.t >= from), rq = rt.reduce((a, e) => a + e.qty, 0), rs = restockEv().filter(e => e.t >= from).reduce((a, e) => a + e.qty, 0);
    const tile = (l, v, sub, cls) => '<div class="ops-stat ' + cls + '"><span>' + l + '</span><b>' + v + '</b><small>' + sub + '</small></div>';
    $('sc-stats').innerHTML = tile('Sell In', S.num(sum('masuk')), nIn + ' kali barang datang', 'in') + tile('Sell Out', S.num(sum('keluar')), nOut + ' nota', 'out') + (own ? tile('Retur Sell In', S.num(rq), rt.length + ' ke supplier', 'out') : '');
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

  // Tautan dua arah: Riwayat lengkap <-> Retur Sell In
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
  // Fokus per kartu: Sell In hanya Sell In, Sell Out hanya Sell Out.
  const TITLE = { in: 'Semua riwayat Sell In', out: 'Sell Out (barang terjual)', history: 'Riwayat lengkap: Sell In, Sell Out, koreksi' };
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
  const h = document.querySelector('#stock-in h2'); if (h) h.textContent = 'Sell In (barang masuk dari supplier)';
  const sv = document.querySelector('#f button[type=submit]'); if (sv) sv.innerHTML = S.icon('save', 16) + 'Simpan Sell In';
  const br = $('btn-restok'); if (br) {
    br.innerHTML = S.icon('list', 16) + 'Daftar belanja restok';
    const wa = document.createElement('button'); wa.type = 'button'; wa.className = 'btn sm wa-btn'; wa.id = 'btn-wa-restok';
    wa.innerHTML = '<img src="assets/whatsapp.png" alt="" width="20" height="20" class="wa-ic">Pesan ke supplier';
    wa.title = 'Pilih barang yang menipis atau habis, lalu kirim daftarnya lewat WhatsApp';
    wa.onclick = () => br.click(); br.before(wa);
  }
  const kr = $('koreksi'); if (kr) kr.innerHTML = S.icon('clipboard', 16) + 'Cocokkan stok fisik';
  const tl = { masuk: 'Sell In', keluar: 'Sell Out (terjual)' };
  document.querySelectorAll('#tabs [data-j]').forEach(b => { if (tl[b.dataset.j]) b.textContent = tl[b.dataset.j]; });
  const vt = document.querySelector('#view-tabs [data-v="mutasi"]'); if (vt) vt.innerHTML = 'Riwayat <small>(Sell In &amp; Sell Out)</small>';
  const rh = document.querySelector('#sec-rekap h2'); if (rh) rh.textContent = 'Rekap Sell In vs Sell Out per Barang';

  // Riwayat lengkap: kartu rekap per hari / per bulan / per tahun
  const BL = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  const rk = document.createElement('section'); rk.className = 'card'; rk.id = 'stock-rekap'; rk.hidden = true;
  const ico = d => ic(d);
  rk.innerHTML = '<div class="card-h"><h2>Riwayat lengkap Sell In, Sell Out &amp; Retur Sell In</h2></div><div class="card-b">' +
    '<div class="rk-seg" role="tablist" aria-label="Periode rekap"><button type="button" data-rk="d" class="on">Per hari</button><button type="button" data-rk="m">Per bulan</button><button type="button" data-rk="y">Per tahun</button></div>' +
    '<div class="rk-seg rk-kind" role="tablist" aria-label="Jenis catatan"><button type="button" data-rkk="all" class="on">Semua</button><button type="button" data-rkk="in">Sell In</button><button type="button" data-rkk="out">Sell Out</button>' + (own ? '<button type="button" data-rkk="rsi">Retur Sell In</button>' : '') + '</div>' +
    '<div id="rk-body"><div class="rk-pick" id="rk-pick"></div><div class="ops-stats" id="rk-stats"></div><p class="kasir-q" id="rk-title" style="margin:16px 0 8px"></p><div id="rk-list"></div><div id="rk-retur" hidden><p class="kasir-q" style="margin:18px 0 8px">Barang Sell In yang bisa diretur ke supplier</p><input type="search" id="rk-sr-q" placeholder="Cari nama barang atau supplier" aria-label="Cari Sell In" style="margin:0 0 8px"><div id="rk-sr-list"></div></div><button type="button" class="btn ghost" id="rk-more" data-no-icon hidden style="width:100%;margin-top:6px">Tampilkan lebih banyak</button></div></div>';
  content.appendChild(rk);
  let rkMode = 'd', rkN = 30, rkK = 'all';
  const events = () => {
    const db = S.db.get(), ev = [];
    db.masuk.forEach(m => { if (!m.batal && !m.pending) ev.push({ k: 'in', t: m.t, pid: m.pid, qty: m.qty, ref: m.supplier || m.sj || '' }); });
    db.tx.forEach(x => { if (!x.batal) x.items.forEach(l => ev.push({ k: 'out', t: x.t, pid: l[0], qty: l[1], ref: x.no })); });
    ev.push(...rsiEv());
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
  const KL = { in: ['Sell In', 'green', '+'], out: ['Sell Out', 'blue', '−'], rs: ['Restock', 'orange', '+'], rsi: ['Retur Sell In', 'red', '−'] };
  const renderRk = () => {
    const [a, b, lbl] = range(), ev = events().filter(e => e.t >= a && e.t < b);
    const q = k => ev.filter(e => e.k === k).reduce((s, e) => s + e.qty, 0), n = k => ev.filter(e => e.k === k).length;
    const nota = new Set(ev.filter(e => e.k === 'out').map(e => e.ref)).size;
    const tile = (l, v, sub, cls) => '<div class="ops-stat ' + cls + '"><span>' + l + '</span><b>' + v + '</b><small>' + sub + '</small></div>';
    $('rk-stats').innerHTML = tile('Sell In', S.num(q('in')), n('in') + ' kali barang datang', 'in') + tile('Sell Out', S.num(q('out')), nota + ' nota terjual', 'out') + (own ? tile('Retur Sell In', S.num(q('rsi')), n('rsi') + ' ke supplier', 'out') : '');
    const shown = rkK === 'all' ? ev : ev.filter(e => e.k === rkK);
    $('rk-title').textContent = 'Catatan ' + lbl + ' (' + shown.length + ')';
    $('rk-list').innerHTML = shown.length ? '<div class="rk-rows">' + shown.slice(0, rkN).map(e => { const p = S.P(e.pid), k = KL[e.k]; return '<div class="rk-row rk-' + e.k + '"' + (e.mid ? ' data-mid="' + S.esc(e.mid) + '" role="button" tabindex="0" title="Buka di Retur Sell In"' : '') + '><span class="rk-dt">' + S.fmtDT(e.t) + '</span><span class="rk-nm"><b>' + S.esc(p ? p.nama : '-') + '</b>' + (e.ref ? '<small>' + S.esc(e.ref) + '</small>' : '') + '</span><span class="badge ' + k[1] + '">' + k[0] + '</span><span class="rk-qt">' + k[2] + S.num(e.qty) + ' ' + S.esc(p ? p.satuan : '') + '</span></div>'; }).join('') + '</div>' : '<p class="empty">Tidak ada catatan pada ' + lbl + '.</p>';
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

  // Sell In: alur jelas. 1) catat barang datang  2) langsung terlihat di "Baru dicatat"  3) semua riwayat di bawah
  const si = document.createElement('section'); si.className = 'card si-recent'; si.id = 'si-recent';
  si.innerHTML = '<div class="card-h"><h2>Riwayat Sell In</h2></div>' +
    '<div class="card-b"><div class="rt-explain si-explain"><p><b>Apa itu Sell In?</b> Catatan <b>barang yang datang dari supplier</b> ke toko. Sell In yang disimpan berstatus <b>Menunggu approve</b>. Setelah di-approve, stok barang itu <b>otomatis bertambah</b> dan kasir langsung bisa menjualnya.</p>' +
    '<ol class="rt-steps"><li>Barang datang, isi formulir di atas lalu tekan <b>Simpan Sell In</b>.</li><li>Catatannya muncul <b>paling atas</b> dengan label kuning <b>Menunggu approve</b>. Cek barangnya, lalu tekan <b>Approve, masukkan ke stok</b>.</li><li>Label berubah hijau <b>Sudah di-approve</b> dan stok bertambah.</li><li>Salah catat? Tekan <b>Batalkan</b> pada catatan itu, dan stoknya dikurangi lagi.</li></ol></div>' +
    '<div id="si-list" style="margin-top:14px"></div><button type="button" class="btn ghost" id="si-more" data-no-icon hidden style="width:100%;margin-top:6px">Tampilkan lebih banyak</button></div>';
  const sin = $('stock-in'); if (sin) sin.append(si);
  if (!own) {
    const ol = si.querySelector('.rt-steps');
    if (ol) ol.innerHTML = '<li>Barang datang, isi formulir di atas lalu tekan <b>Simpan Sell In</b>.</li><li>Catatannya muncul paling atas dengan label kuning <b>Menunggu approve</b>.</li><li>Owner mengecek lalu meng-approve. Setelah itu label jadi hijau <b>Sudah di-approve</b> dan stok otomatis bertambah.</li><li>Salah catat? Beri tahu owner supaya dibatalkan.</li>';
  }
  let lastTop = null;
  let siN = 10;
  const renderSi = (flash) => {
    const all = SRB.db.get().masuk.slice().sort((a, b) => b.t - a.t), ev = all.slice(0, siN);
    $('si-more').hidden = all.length <= siN;
    const wait = all.filter(m => m.pending && !m.batal).length;
    $('si-list').innerHTML = (wait ? '<p class="si-waitnote">' + S.icon('clock', 16) + ' <b>' + wait + ' Sell In menunggu approve.</b> Stoknya belum bertambah sampai di-approve' + (own ? '' : ' oleh owner') + '.</p>' : '') + (ev.length ? ev.map((e, i) => {
      const p = S.P(e.pid), st = e.batal ? 'void' : e.pending ? 'wait' : 'ok';
      const badge = st === 'void' ? '<i class="si-st void">Dibatalkan</i>' : st === 'wait' ? '<i class="si-st wait">' + S.icon('clock', 13) + ' Menunggu approve</i>' : '<i class="si-st ok">' + S.icon('check', 13) + ' Sudah di-approve · masuk stok</i>';
      const btns = st === 'void' || !own ? '' : '<div class="si-acts">' + (st === 'wait' ? '<button type="button" class="btn sm green si-ok" data-si-ok="' + S.esc(e.id) + '" data-no-icon>' + S.icon('check', 15) + ' Approve, masukkan ke stok</button>' : '') + '<button type="button" class="btn sm ghost si-void" data-si-void="' + S.esc(e.id) + '" data-no-icon>Batalkan</button></div>';
      return '<article class="si-item ' + st + (flash && i === 0 ? ' new' : '') + '"><img class="si-img" src="' + S.esc(p ? S.img(p) : S.photoFallback()) + '" alt="" loading="lazy" onerror="this.onerror=null;this.src=SRB.photoFallback()"><div>' + badge + '<b>' + S.esc(p ? p.nama : '-') + '</b><span class="si-qty">Masuk +' + S.num(e.qty) + ' ' + S.esc(p ? p.satuan : '') + '</span><small>' + S.fmtDT(e.t) + ' · ' + S.esc([e.supplier, e.cat].filter(Boolean).join(' · ') || '-') + '</small><small>Stok sekarang: <b>' + S.num(p ? p.stok : 0) + '</b>' + (st === 'wait' ? ' → <b>' + S.num(S.round2((p ? p.stok : 0) + e.qty)) + '</b> setelah approve' : '') + (e.ok ? ' · di-approve ' + S.fmtDT(e.ok.t) : '') + '</small></div>' + btns + '</article>'; }).join('') : '<p class="empty">Belum ada Sell In. Isi formulir di atas saat barang datang.</p>');
    lastTop = ev[0] && ev[0].id;
  };
  $('si-more').onclick = () => { siN += 10; renderSi(false); };
  $('si-list').addEventListener('click', e => { const ok = e.target.closest('[data-si-ok]'); if (ok) { try { const m = S.approveStockIn(ok.dataset.siOk); const p = S.P(m.pid); S.toast('Di-approve. Stok ' + (p ? p.nama : '') + ' bertambah +' + S.num(m.qty), 'ok'); } catch (err) { S.toast(err.message, 'err'); } renderSi(false); stats(); return; } const b = e.target.closest('[data-si-void]'); if (!b) return; const t = document.createElement('i'); t.dataset.void = b.dataset.siVoid; $('sec-mutasi').append(t); t.click(); t.remove(); });
  const step1 = document.querySelector('#stock-in .card-h'); if (step1) step1.insertAdjacentHTML('afterend', '<p class="choice-hint si-hint" style="margin:0 16px">Barang datang dari supplier? Pilih barang, isi jumlah, lalu tekan <b>Simpan Sell In</b>. Hasilnya langsung muncul di <b>Riwayat Sell In</b> di bawah formulir.</p>');
  menu.addEventListener('click', e => { const b = e.target.closest('[data-stock-view="in"]'); if (b) renderSi(false); });
  window.addEventListener('srb:update', () => { if (content.dataset.mode === 'in' && !content.hidden) { const before = lastTop; renderSi(false); if (lastTop && lastTop !== before) { renderSi(true); si.scrollIntoView({ behavior: 'smooth', block: 'center' }); } } });

  window.addEventListener('srb:update', () => { stats(); if (!ret.hidden) renderRetur(); });
  // Dari Dashboard: stok.html#in / #out / #retur / #history langsung membuka kartunya
  const hv = location.hash.slice(1); if (['in', 'out', 'retur', 'history'].includes(hv)) setTimeout(() => { const c = menu.querySelector('[data-stock-view="' + hv + '"]'); if (c) c.click(); }, 0);
  stats();
})(window.SRB);
