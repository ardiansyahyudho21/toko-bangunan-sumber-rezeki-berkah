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
    { v: 'history', t: 'Riwayat lengkap', d: 'Riwayat lengkap Sell In, Sell Out, dan Retur. Pilih rekap per hari, per bulan, atau per tahun.', i: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>' }
  ];
  menu.className = 'stock-menu card stock-cards';
  menu.innerHTML = '<div class="card-b"><p class="kasir-q">Mau mengurus apa?</p><div class="kasir-cards">' +
    CARDS.map(c => (c.href ? '<a class="kasir-card" href="' + c.href + '">' : '<button type="button" class="kasir-card" data-stock-view="' + c.v + '">') + ic(c.i) + '<b>' + c.t + '</b><small>' + c.d + '</small>' + (c.id ? '<em id="' + c.id + '"></em>' : '') + (c.href ? '</a>' : '</button>')).join('') +
    '</div></div><div class="card-b ops-today"><p class="kasir-q">Kondisi stok</p><div class="ops-stats stock-health" id="sc-health"></div></div><div class="card-b ops-today"><p class="kasir-q">Hari ini</p><div class="ops-stats" id="sc-stats"></div></div>';

  // Bagian Retur
  const ret = document.createElement('section');
  ret.className = 'card'; ret.id = 'stock-retur'; ret.hidden = true;
  ret.innerHTML = '<div class="card-h"><h2>Retur dari pelanggan</h2><div class="grow"></div><select id="sr-days" aria-label="Periode retur" style="width:auto"><option value="7">7 hari</option><option value="30" selected>30 hari</option><option value="0">Semua</option></select></div>' +
    '<div class="card-b"><div class="rt-explain"><p><b>Apa itu retur?</b> Pelanggan sudah membeli dan membayar barang, lalu <b>mengembalikan barangnya ke toko</b> (misalnya ukuran tidak cocok, salah ambil, atau rusak). Toko menerima barangnya dan mengembalikan uangnya.</p>' +
    '<ol class="rt-steps"><li><b>Pelanggan datang</b> membawa barang dan nota pembelian.</li><li><b>Cek kondisi barang.</b> Masih bagus = <i class="badge green">Masuk stok lagi</i> (stok bertambah dan bisa dijual lagi). Rusak = <i class="badge red">Rusak</i> (tidak menambah stok).</li><li><b>Kembalikan uangnya</b> (tunai, transfer, atau QRIS), lalu catat di tombol di bawah.</li></ol>' +
    '<a class="btn primary rt-new" href="operasional.html#retur">Catat retur baru</a></div>' +
    '<p class="kasir-q" style="margin:18px 0 8px">Daftar barang yang sudah dikembalikan pelanggan</p><div id="sr-list"></div></div>';
    '<div class="card-b"><p class="choice-hint">Barang yang dikembalikan pelanggan. <b>Layak jual</b> otomatis masuk stok lagi; <b>rusak</b> tidak menambah stok. Untuk mencatat retur baru, buka <a href="operasional.html#retur">Uang Toko &amp; Retur → Retur barang</a>.</p><div id="sr-list"></div></div>';
  content.appendChild(ret);

  const renderRetur = () => {
    const days = Number($('sr-days').value), from = days ? S.addDays(S.startOfDay(Date.now()), -(days - 1)) : 0, db = S.db.get();
    const list = db.returns.filter(r => r.t >= from).slice().reverse();
    $('sr-list').innerHTML = list.length ? list.map(r => {
      const tx = db.tx.find(x => x.no === r.no);
      const lines = r.lines.map(l => { const it = tx && tx.items[l.index], p = it && S.P(it[0]); return '<li><span>' + S.esc(p ? p.nama : '-') + '</span><b>' + S.num(l.qty) + ' ' + S.esc(p ? p.satuan : '') + '</b><i class="badge ' + (l.condition === 'good' ? 'green">Masuk stok lagi' : 'red">Rusak') + '</i></li>'; }).join('');
      return '<article class="ret-item"><header><div><small>Dikembalikan oleh</small><b>' + S.esc(tx && tx.pelanggan || 'Umum') + '</b><small>Nota ' + S.esc(r.no) + ' · diretur ' + S.fmtDT(r.t) + '</small></div><div class="r"><small>Uang dikembalikan</small><b>' + S.rp(r.amount) + '</b></div></header><p class="rt-lbl">Barang yang dikembalikan:</p><ul>' + lines + '</ul><p>Alasan: ' + S.esc(r.reason) + '</p></article>';
    }).join('') : '<p class="empty">Belum ada pelanggan yang mengembalikan barang pada periode ini.</p>';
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
    $('sc-health').innerHTML = hl('Aman', aman, 'stok di atas batas minimum', 'in', 'produk.html') + hl('Menipis', tipis, 'segera restok', 'warn', 'produk.html?f=menipis') + hl('Habis', habis, 'stok 0, tidak bisa dijual', 'out', 'produk.html?f=habis');
    const ps = S.db.get().products.filter(p => p.aktif !== false);
    $('sc-all').textContent = S.num(ps.length) + ' barang aktif';
    $('sc-in').textContent = 'Hari ini: ' + S.num(sum('masuk')) + ' masuk';
    $('sc-out').textContent = 'Hari ini: ' + S.num(sum('keluar')) + ' terjual';
    $('sc-retur').textContent = 'Hari ini: ' + rt.length + ' retur';
  };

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
  rk.innerHTML = '<div class="card-h"><h2>Riwayat lengkap Sell In, Sell Out &amp; Retur</h2></div><div class="card-b">' +
    '<p class="kasir-q">Mau lihat rekap apa?</p><div class="kasir-cards rk-cards">' +
    '<button type="button" class="kasir-card" data-rk="d">' + ico('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M12 14h.01"/>') + '<b>Rekap per hari</b><small>Hanya catatan pada satu hari yang dipilih.</small></button>' +
    '<button type="button" class="kasir-card" data-rk="m">' + ico('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M7 14h10M7 17h6"/>') + '<b>Rekap per bulan</b><small>Pilih bulan dan tahunnya.</small></button>' +
    '<button type="button" class="kasir-card" data-rk="y">' + ico('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>') + '<b>Rekap per tahun</b><small>Pilih tahun ke berapa.</small></button></div>' +
    '<div id="rk-body" hidden><div class="rk-pick" id="rk-pick"></div><div class="ops-stats" id="rk-stats"></div><p class="kasir-q" id="rk-title" style="margin:16px 0 8px"></p><div id="rk-list"></div><button type="button" class="btn ghost" id="rk-more" data-no-icon hidden style="width:100%;margin-top:6px">Tampilkan lebih banyak</button></div></div>';
  content.appendChild(rk);
  let rkMode = null, rkN = 30;
  const events = () => {
    const db = S.db.get(), ev = [];
    db.masuk.forEach(m => { if (!m.batal) ev.push({ k: 'in', t: m.t, pid: m.pid, qty: m.qty, ref: m.supplier || m.sj || '' }); });
    db.tx.forEach(x => { if (!x.batal) x.items.forEach(l => ev.push({ k: 'out', t: x.t, pid: l[0], qty: l[1], ref: x.no })); });
    db.returns.forEach(r => { const tx = db.tx.find(x => x.no === r.no); r.lines.forEach(l => { const it = tx && tx.items[l.index]; if (it) ev.push({ k: 'ret', t: r.t, pid: it[0], qty: l.qty, ref: r.no + (l.condition === 'good' ? ' · masuk stok lagi' : ' · rusak') }); }); });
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
  const KL = { in: ['Sell In', 'green', '+'], out: ['Sell Out', 'blue', '−'], ret: ['Retur', 'orange', '↩ '] };
  const renderRk = () => {
    const [a, b, lbl] = range(), ev = events().filter(e => e.t >= a && e.t < b);
    const q = k => ev.filter(e => e.k === k).reduce((s, e) => s + e.qty, 0), n = k => ev.filter(e => e.k === k).length;
    const nota = new Set(ev.filter(e => e.k === 'out').map(e => e.ref)).size;
    const tile = (l, v, sub, cls) => '<div class="ops-stat ' + cls + '"><span>' + l + '</span><b>' + v + '</b><small>' + sub + '</small></div>';
    $('rk-stats').innerHTML = tile('Sell In', S.num(q('in')), n('in') + ' kali barang datang', 'in') + tile('Sell Out', S.num(q('out')), nota + ' nota terjual', 'out') + tile('Retur', S.num(q('ret')), n('ret') + ' barang dikembalikan', 'rf');
    $('rk-title').textContent = 'Catatan ' + lbl + ' (' + ev.length + ')';
    $('rk-list').innerHTML = ev.length ? ev.slice(0, rkN).map(e => { const p = S.P(e.pid), k = KL[e.k]; return '<article class="si-item rk-item rk-' + e.k + '"><img class="si-img" src="' + S.esc(p ? S.img(p) : S.photoFallback()) + '" alt="" loading="lazy" onerror="this.onerror=null;this.src=SRB.photoFallback()"><div><b>' + S.esc(p ? p.nama : '-') + '</b><span class="si-qty rk-q">' + k[0] + ' ' + k[2] + S.num(e.qty) + ' ' + S.esc(p ? p.satuan : '') + '</span><small>' + S.fmtDT(e.t) + (e.ref ? ' · ' + S.esc(e.ref) : '') + '</small></div></article>'; }).join('') : '<p class="empty">Tidak ada catatan pada ' + lbl + '.</p>';
    $('rk-more').hidden = ev.length <= rkN;
  };
  $('rk-more').onclick = () => { rkN += 30; renderRk(); };
  rk.querySelector('.rk-cards').addEventListener('click', e => { const b = e.target.closest('[data-rk]'); if (!b) return; rkMode = b.dataset.rk; rkN = 30; rk.querySelectorAll('[data-rk]').forEach(x => x.classList.toggle('on', x === b)); $('rk-body').hidden = false; buildPick(); renderRk(); $('rk-body').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  menu.addEventListener('click', e => {
    const b = e.target.closest('[data-stock-view]'); if (!b) return;
    rk.hidden = b.dataset.stockView !== 'history';
    if (rk.hidden) return;
    e.stopImmediatePropagation(); content.dataset.mode = 'history';
    menu.hidden = true; content.hidden = false; $('stock-in').hidden = true; $('stock-history').hidden = true; ret.hidden = true;
    $('rk-body').hidden = true; rk.querySelectorAll('[data-rk]').forEach(x => x.classList.remove('on')); scrollTo(0, 0);
  }, true);
  // Di dalam rekap: Kembali dulu ke pilihan rekap, baru ke menu utama
  $('stock-back').addEventListener('click', e => {
    if (!rk.hidden && !$('rk-body').hidden) { e.stopImmediatePropagation(); e.preventDefault(); $('rk-body').hidden = true; rk.querySelectorAll('[data-rk]').forEach(x => x.classList.remove('on')); scrollTo(0, 0); return; }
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
  let lastTop = null;
  let siN = 10;
  const renderSi = (flash) => {
    const all = SRB.db.get().masuk.slice().sort((a, b) => b.t - a.t), ev = all.slice(0, siN);
    $('si-more').hidden = all.length <= siN;
    const wait = all.filter(m => m.pending && !m.batal).length;
    $('si-list').innerHTML = (wait ? '<p class="si-waitnote">' + S.icon('clock', 16) + ' <b>' + wait + ' Sell In menunggu approve.</b> Stoknya belum bertambah sampai di-approve.</p>' : '') + (ev.length ? ev.map((e, i) => {
      const p = S.P(e.pid), st = e.batal ? 'void' : e.pending ? 'wait' : 'ok';
      const badge = st === 'void' ? '<i class="si-st void">Dibatalkan</i>' : st === 'wait' ? '<i class="si-st wait">' + S.icon('clock', 13) + ' Menunggu approve</i>' : '<i class="si-st ok">' + S.icon('check', 13) + ' Sudah di-approve · masuk stok</i>';
      const btns = st === 'void' ? '' : '<div class="si-acts">' + (st === 'wait' ? '<button type="button" class="btn sm green si-ok" data-si-ok="' + S.esc(e.id) + '" data-no-icon>' + S.icon('check', 15) + ' Approve, masukkan ke stok</button>' : '') + '<button type="button" class="btn sm ghost si-void" data-si-void="' + S.esc(e.id) + '" data-no-icon>Batalkan</button></div>';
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
