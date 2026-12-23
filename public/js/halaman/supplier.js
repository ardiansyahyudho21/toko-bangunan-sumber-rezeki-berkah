/* TB SRB - supplier.js : daftar barang di Barang Masuk, filter kategori, tagihan supplier, titip jual, jadwal sales */
(function (S) {
  'use strict';
  if (!S.ok || document.body.dataset.page !== 'stok') return;
  const $ = id => document.getElementById(id);
  const menu = $('stock-menu'), content = $('stock-content');
  if (!menu || !content || !S.isKepala()) return;
  const DAY = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const esc = S.esc;
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  /* ---------- Filter kategori bersama (Barang Masuk, Penjualan, Retur, Riwayat) ---------- */
  /* Satu pilihan kategori disalin ke judul tiap daftar (daftar barang, riwayat, retur, riwayat lengkap) dan selalu sama nilainya. */
  const katHeads = [], stsHeads = [];
  const addKat = head => { if (!head) return; const l = el('div', 'kat-inline', '<label><span>Kategori</span><select class="kat-sel"></select></label><label><span>Status</span><select class="sts-sel"><option value="">Semua status</option><option value="aman">Aman</option><option value="menipis">Menipis</option><option value="habis">Habis</option></select></label>'); head.appendChild(l); katHeads.push(l.querySelector('.kat-sel')); stsHeads.push(l.querySelector('.sts-sel')); };
  const fillKat = () => {
    const ks = S.KATEGORI.slice(); if (!ks.includes(S.katValue)) S.katValue = '';
    katHeads.forEach(sel => { sel.innerHTML = '<option value="">Semua kategori</option>' + ks.map(k => '<option>' + esc(k) + '</option>').join(''); sel.value = S.katValue; });
  };
  document.addEventListener('change', e => { const c = e.target.classList; if (!c || !(c.contains('kat-sel') || c.contains('sts-sel'))) return; if (c.contains('kat-sel')) S.katValue = e.target.value; else S.stsValue = e.target.value; katHeads.forEach(s => { s.value = S.katValue; }); stsHeads.forEach(s => { s.value = S.stsValue; }); window.dispatchEvent(new Event('srb:update')); });

  /* ---------- Daftar barang + stok di dalam Barang Masuk ---------- */
  const box = el('section', 'card', '<div class="card-h"><h2>Pilih barang yang dipesan</h2><div class="grow"></div><input type="search" id="bl-q" placeholder="Cari nama / kode barang" style="max-width:240px"></div>' +
    '<div class="card-b"><div class="tbl-wrap"><table><thead><tr><th>Barang</th><th>Supplier</th><th class="r">Stok</th><th class="r">Harga modal</th><th class="r">Jumlah pesan</th></tr></thead><tbody id="bl-rows"></tbody></table></div>' +
    '<div class="po-bar" id="po-bar" hidden></div><div class="pager"><span id="bl-info"></span><button type="button" class="btn sm ghost" id="bl-more" hidden>Tampilkan lebih banyak</button></div></div>');
  box.id = 'stock-list';
  const sin = $('stock-in'); sin.insertBefore(box, $('si-recent') || null);
  addKat(box.querySelector('.card-h')); addKat(document.querySelector('#si-recent .card-h')); addKat(document.querySelector('#stock-retur .card-h')); addKat(document.querySelector('#stock-rekap .card-h'));
  let blN = 30;
  const qtys = new Map();
  /* Supplier otomatis: merek barang -> "PT <merek>" (atau supplier terdaftar yang namanya memuat merek); tanpa merek -> supplier terakhir barang/kategori itu. */
  const supplierOf = p => {
    const db = S.db.get(), m = p.merk && p.merk !== '-' ? p.merk : '';
    if (m) { const prof = S.supplierProfiles().find(x => S.custKey(x.nama).includes(S.custKey(m))); return prof ? prof.nama : 'PT ' + m; }
    const last = [...db.masuk].reverse().find(x => !x.batal && x.supplier && x.pid === p.id); if (last) return last.supplier;
    const lk = [...db.masuk].reverse().find(x => !x.batal && x.supplier && (S.P(x.pid) || {}).kategori === p.kategori); if (lk) return lk.supplier;
    return 'Supplier ' + (p.kategori || 'umum');
  };
  const groups = () => { const g = new Map(); qtys.forEach((q, key) => { const [pid, ...wr] = key.split('|'), warna = wr.join('|'), p = S.P(pid); if (!p || !(q > 0)) return; const sp = supplierOf(p), o = g.get(sp) || { supplier: sp, items: [], total: 0 }; const sub = Math.round(q * p.harga_beli); o.items.push({ pid, warna, qty: q, hb: p.harga_beli, p, sub }); o.total += sub; g.set(sp, o); }); return [...g.values()]; };
  const pill = () => '';
  function renderList() {
    const q = $('bl-q').value, tk = S.tokens(q), kat = S.katValue;
    const all = S.db.get().products.filter(p => p.aktif !== false && (!kat || (p.kategori || 'Lainnya') === kat) && (!S.stsValue || S.stsOf(p) === S.stsValue) && (!tk.length || S.matchAll(S.productHay(p) , tk))).sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    $('bl-rows').innerHTML = all.slice(0, blN).map(p => {
      const st = p.stok <= 0 ? '<span class="badge red">Habis</span>' : p.stok <= p.min ? '<span class="badge amber">Menipis</span>' : '';
      return '<tr class="bl-row" data-pid="' + esc(p.id) + '"><td><div class="pcell"><img class="thumb" src="' + esc(S.img(p)) + '" alt="" loading="lazy"><div><b>' + esc(p.nama) + '</b><small>' + esc(p.sku) + ' · ' + esc(p.kategori || 'Lainnya') + '</small></div></div></td><td>' + esc(supplierOf(p)) + '</td><td class="r"><b>' + S.num(p.stok) + '</b> ' + esc(p.satuan) + ' ' + st + '</td><td class="r">' + S.rp(p.harga_beli) + '</td><td class="r">' + (S.hasWarna(p) ? (() => { const n = [...qtys.keys()].filter(k => k.startsWith(p.id + '|')).length; return '<button type="button" class="btn sm ' + (n ? 'primary' : 'ghost') + ' bl-w" data-no-icon>' + (n ? n + ' warna dipesan' : 'Pilih warna') + '</button>'; })() : '<input class="bl-q" type="number" min="0" step="any" inputmode="decimal" placeholder="0" aria-label="Jumlah ' + esc(p.nama) + '" value="' + (qtys.get(p.id) || '') + '">') + '</td></tr>';
    }).join('') || '<tr><td colspan="5" class="empty">Tidak ada barang yang cocok.</td></tr>';
    S.stockCards && S.stockCards($('bl-rows'), ['Barang', 'Supplier', 'Stok', 'Harga modal', 'Jumlah pesan']);
    $('bl-info').textContent = S.num(all.length) + ' barang' + pill();
    $('bl-more').hidden = all.length <= blN;
  }
  $('bl-q').addEventListener('input', () => { blN = 30; renderList(); });
  $('bl-more').addEventListener('click', () => { blN += 30; renderList(); });
  /* Barang bercat: pesanan dirinci per warna lewat jendela pilih warna. */
  $('bl-rows').addEventListener('click', e => {
    const b = e.target.closest('.bl-w'); if (!b) return; const p = S.P(b.closest('.bl-row').dataset.pid); if (!p) return;
    const body = el('div', 'po-warna', '<p class="sm-t mut" style="margin:0 0 8px">Isi jumlah pesanan untuk tiap warna (' + esc(p.satuan) + '). Kosongkan jika tidak dipesan.</p><div class="pw-list">' + p.warna.map((w, i) => '<label class="pw-row"><span class="pw-n">' + S.swatch(w) + '<b>' + esc(w) + '</b></span><span class="pw-s">stok ' + S.num(S.stokW(p, w)) + '</span><input type="number" min="0" step="1" inputmode="numeric" data-i="' + i + '" placeholder="0" value="' + (qtys.get(p.id + '|' + w) || '') + '" aria-label="Jumlah warna ' + esc(w) + '"></label>').join('') + '</div>');
    S.modal({ title: 'Pesan ' + p.nama, body, wide: true, actions: [{ label: 'Batal', cls: 'ghost' }, { label: 'Simpan pesanan warna', cls: 'primary', onClick() {
      const vals = [...body.querySelectorAll('input')].map(i => [p.warna[+i.dataset.i], Number(i.value)]);
      if (vals.some(([, v]) => i0(v))) { S.toast('Jumlah harus bilangan bulat 0 atau lebih.', 'err'); return false; }
      p.warna.forEach(w => qtys.delete(p.id + '|' + w)); vals.forEach(([w, v]) => { if (v > 0) qtys.set(p.id + '|' + w, v); });
      renderList(); renderSummary();
    } }] });
  });
  const i0 = v => !Number.isFinite(v) || v < 0 || !Number.isInteger(v);
  $('bl-rows').addEventListener('input', e => { const t = e.target.closest('.bl-q'); if (!t) return; const pid = t.closest('.bl-row').dataset.pid, v = Number(t.value); if (v > 0) qtys.set(pid, v); else qtys.delete(pid); $('bl-info').textContent = $('bl-info').textContent.split(' · Dipesan')[0] + pill(); renderSummary(); });

  /* ---------- Menu: kartu Supplier + pengingat ---------- */
  const cards = menu.querySelector('.kasir-cards');
  const SVG = '<span class="ic"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/></svg></span>';
  if (cards) (cards.querySelector('[data-stock-view="history"]') || cards).insertAdjacentHTML(cards.querySelector('[data-stock-view="history"]') ? 'beforebegin' : 'beforeend', '<button type="button" class="kasir-card" data-stock-view="supplier">' + SVG + '<b>Supplier &amp; Tagihan</b><small>Tagihan dari supplier, barang titip jual, dan jadwal sales datang.</small><span class="sc-sub" id="sc-sup"></span></button>');
  const remind = el('div', 'card-b ops-today', '<div id="sup-remind"></div>');
  menu.insertBefore(remind, menu.querySelector('.card-b.ops-today'));
  const reminderHtml = () => {
    const r = S.supplierReminders(), out = [];
    r.visits.forEach(p => out.push('<li class="sup-r visit"><b>Hari ini ' + esc(DAY[new Date().getDay()]) + ': ' + esc(p.sales || 'sales') + ' dari ' + esc(p.nama) + ' biasanya datang.</b> Cek barang yang mau dipesan atau tagihan yang mau dibayar.</li>'));
    r.due.sort((a, b) => a.due - b.due).forEach(b => { const tl = S.billState(b) === 'telat'; out.push('<li class="sup-r ' + (tl ? 'late' : 'soon') + '"><b>' + esc(b.supplier) + '</b>: ' + (b.jenis === 'titip' ? 'setoran titip jual ' : 'tagihan ') + S.rp(S.billSisa(b)) + (tl ? ' sudah lewat jatuh tempo ' : ' jatuh tempo ') + S.fmtDate(b.due) + '</li>'); });
    return out.length ? '<p class="kasir-q">Pengingat supplier</p><ul class="sup-remind">' + out.join('') + '</ul>' : '';
  };
  const refreshMenu = () => {
    const html = reminderHtml(); $('sup-remind').innerHTML = html; remind.hidden = !html;
    const open = S.supplierBills().filter(b => !b.batal), owe = open.reduce((a, b) => a + S.billSisa(b), 0);
    $('sc-sup').textContent = owe ? 'Utang ke supplier: ' + S.rp(owe) : 'Tidak ada utang supplier';
  };

  /* ---------- Halaman Supplier & Tagihan ---------- */
  const sec = el('section', 'card', '<div class="card-h"><h2>Supplier &amp; Tagihan</h2></div><div class="card-b">' +
    '<div class="sup-sum" id="sup-sum"></div><div id="sup-remind2"></div>' +
    '<div class="rk-seg" id="sup-tabs" role="tablist"><button type="button" data-t="tagihan" class="on">Tagihan supplier</button><button type="button" data-t="titip">Titip jual</button><button type="button" data-t="sales">Sales &amp; jadwal</button></div>' +
    '<div class="sup-tools" id="sup-tools"></div><div id="sup-list"></div></div>');
  sec.id = 'stock-supplier'; sec.hidden = true; content.appendChild(sec);
  let tab = 'tagihan', flt = 'open';
  const stBadge = b => { const s = S.billState(b); return { lunas: '<span class="badge green">Lunas</span>', telat: '<span class="badge red">Lewat jatuh tempo</span>', segera: '<span class="badge amber">Segera jatuh tempo</span>', buka: '<span class="badge gray">Belum lunas</span>', dipesan: '<span class="badge blue">Dipesan</span>', batal: '<span class="badge gray">Dibatalkan</span>' }[s]; };
  const btn = (act, id, label, cls) => '<button type="button" class="btn sm ' + (cls || 'ghost') + '" data-act="' + act + '" data-id="' + esc(id) + '" data-no-icon>' + label + '</button>';
  const rincian = b => {
    const ls = S.billLines(b); if (!ls.length) return '';
    const g = {}; ls.forEach(l => { (g[l.merk] = g[l.merk] || []).push(l); });
    const net = l => l.sub - l.potong;
    return '<details class="sup-rinci"><summary>Rincian barang (' + ls.length + ' barang' + (b.pesan === 'dipesan' ? ', belum datang' : '') + ')</summary>' + Object.keys(g).sort().map(k => '<div class="sup-merk"><b>' + esc(k) + ' <small>· ' + g[k].length + ' barang' + (() => { const kk = [...new Set(g[k].map(l => l.p && l.p.kategori).filter(Boolean))]; return kk.length ? ' · ' + esc(kk.join(', ')) : ''; })() + '</small></b><span>' + S.rp(g[k].reduce((a, l) => a + net(l), 0)) + '</span></div><ul>' + g[k].map(l => '<li>' + esc(l.p ? l.p.nama : l.m.pid) + (l.m.warna ? ' <em class="po-w">Warna ' + esc(l.m.warna) + '</em>' : '') + ' · ' + S.num(l.qty) + ' ' + esc(l.p ? l.p.satuan : '') + ' × ' + S.rp(l.hb) + ' = ' + S.rp(l.sub) + (l.pending ? ' <i class="badge amber">menunggu approve</i>' : '') + (l.ret ? '<br><span class="sup-ret">Diretur ' + S.num(l.ret) + ' ' + esc(l.p ? l.p.satuan : '') + ' · −' + S.rp(l.potong) + '</span>' : '') + '</li>').join('') + '</ul>').join('') + '<div class="sup-merk tot"><b>Total tagihan</b><span>' + S.rp(S.billTotal(b)) + '</span></div></details>';
  };
  const terminHtml = b => {
    const tm = b.termin; if (!tm) return '';
    const label = tm.jenis === 'lunas' ? 'Lunas saat pesan' : tm.jenis === 'tempo' ? 'Tempo ' + tm.hari + ' hari (bayar sekali)' : 'Tenor ' + tm.kali + '× tiap ' + tm.interval + ' hari' + (tm.dp ? ' · DP ' + S.rp(tm.dp) : '');
    const js = S.billJadwal(b), nm = { ok: 'Terbayar', telat: 'Terlambat', next: 'Berikutnya', later: 'Menyusul' }, cl = { ok: 'green', telat: 'red', next: 'amber', later: 'gray' };
    return '<small>Pembayaran: <b>' + esc(label) + '</b> · ' + (b.pesan === 'dipesan' ? 'barang baru dipesan, belum datang' : 'barang sudah datang') + '</small>' + (js.length ? '<ul class="sup-jadwal">' + js.map(x => '<li><span class="badge ' + cl[x.state] + '">' + nm[x.state] + '</span> Cicilan ' + x.i + ' · ' + S.fmtDate(x.due) + ' · ' + S.rp(x.plan) + '</li>').join('') + '</ul>' : '');
  };
  const payRows = b => b.pays.length ? '<ul class="sup-pays">' + b.pays.map(p => '<li>' + S.fmtDT(p.t) + ' · bayar ' + S.rp(p.amount) + (p.note ? ' · ' + esc(p.note) : '') + '</li>').join('') + '</ul>' : '';
  function render() {
    sec.querySelectorAll('#sup-tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
    const bills = S.supplierBills(), open = bills.filter(b => !b.batal);
    const owe = open.reduce((a, b) => a + S.billSisa(b), 0), late = open.filter(b => S.billState(b) === 'telat').reduce((a, b) => a + S.billSisa(b), 0);
    $('sup-sum').innerHTML = '<div class="ops-stat out"><span>Total utang ke supplier</span><b>' + S.rp(owe) + '</b><small>' + open.filter(b => S.billSisa(b) > 0).length + ' tagihan belum lunas</small></div><div class="ops-stat warn"><span>Lewat jatuh tempo</span><b>' + S.rp(late) + '</b><small>segera dibayar</small></div>';
    $('sup-remind2').innerHTML = reminderHtml();
    const fsel = '<select id="sup-flt" aria-label="Filter"><option value="open"' + (flt === 'open' ? ' selected' : '') + '>Belum lunas</option><option value="lunas"' + (flt === 'lunas' ? ' selected' : '') + '>Lunas</option><option value="all"' + (flt === 'all' ? ' selected' : '') + '>Semua</option></select>';
    if (tab === 'sales') {
      $('sup-tools').innerHTML = '<button type="button" class="btn primary" data-act="sup-new" data-no-icon>+ Tambah supplier / sales</button>';
      const ps = S.supplierProfiles().slice().sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
      $('sup-list').innerHTML = ps.length ? ps.map(p => '<article class="si-item sup-item"><div><b>' + esc(p.nama) + '</b><small>' + (p.sales ? 'Sales: ' + esc(p.sales) : 'Nama sales belum diisi') + (p.telepon ? ' · ' + esc(p.telepon) : '') + '</small><small>Biasanya datang: ' + ((p.hari || []).length ? p.hari.map(d => DAY[d]).join(', ') : 'belum diatur') + '</small>' + (p.catatan ? '<small>' + esc(p.catatan) + '</small>' : '') + '</div><div class="si-acts">' + btn('sup-edit', p.id, 'Ubah') + '</div></article>').join('') : '<p class="empty">Belum ada supplier. Tambahkan supplier beserta nama sales dan hari kunjungannya supaya muncul pengingat.</p>';
      return;
    }
    $('sup-tools').innerHTML = (tab === 'tagihan' ? '<button type="button" class="btn" data-act="new-tagihan" data-no-icon>Tagihan manual</button>' : '<button type="button" class="btn primary" data-act="new-titip" data-no-icon>+ Catat barang titipan</button>') + fsel;
    const list = bills.filter(b => b.jenis === tab && !b.batal && (flt === 'all' || (flt === 'open' ? S.billState(b) !== 'lunas' : S.billState(b) === 'lunas'))).sort((a, b) => (a.due || a.t) - (b.due || b.t));
    $('sup-list').innerHTML = list.length ? list.map(b => {
      const sisa = S.billSisa(b), p = b.pid ? S.P(b.pid) : null;
      if (tab === 'tagihan') return '<article class="si-item sup-item" data-bill="' + esc(b.id) + '"><div>' + stBadge(b) + '<b>' + esc(b.supplier) + (b.no ? ' · ' + esc(b.no) : '') + '</b><small>Faktur ' + S.fmtDate(b.t) + (b.due ? ' · jatuh tempo ' + S.fmtDate(b.due) : ' · tanpa jatuh tempo') + '</small><span class="si-qty">Total ' + S.rp(S.billTotal(b)) + ' · dibayar ' + S.rp(S.billPaid(b)) + ' · <b>sisa ' + S.rp(sisa) + '</b></span>' + (b.ket ? '<small>' + esc(b.ket) + '</small>' : '') + terminHtml(b) + rincian(b) + payRows(b) + '</div><div class="si-acts">' + (b.pesan === 'dipesan' ? btn('terima', b.id, 'Barang sudah datang', 'primary') : '') + (sisa ? btn('pay', b.id, 'Bayar', 'green') : '') + (b.pays.length || b.masukIds && b.masukIds.length ? '' : btn('void', b.id, 'Batalkan')) + '</div></article>';
      const sisaT = S.round2(b.qty - b.sold - b.returned);
      return '<article class="si-item sup-item"><div>' + stBadge(b) + '<b>' + esc(p ? p.nama : b.pid) + '</b><small>Titipan dari ' + esc(b.supplier) + ' · ' + S.fmtDate(b.t) + (b.due ? ' · setor sebelum ' + S.fmtDate(b.due) : '') + '</small><span class="si-qty">Dititip ' + S.num(b.qty) + ' · terjual ' + S.num(b.sold) + ' · dikembalikan ' + S.num(b.returned) + ' · masih dititip ' + S.num(sisaT) + ' ' + esc(p ? p.satuan : '') + '</span><span class="si-qty">Harga setor ' + S.rp(b.hb) + ' / satuan · harus disetor ' + S.rp(S.billTotal(b)) + ' · dibayar ' + S.rp(S.billPaid(b)) + ' · <b>sisa ' + S.rp(sisa) + '</b></span>' + payRows(b) + '</div><div class="si-acts">' + (sisaT > 0 ? btn('sold', b.id, 'Catat terjual') + btn('ret', b.id, 'Kembalikan') : '') + (sisa ? btn('pay', b.id, 'Setor / bayar', 'green') : '') + (b.pays.length || b.sold || b.returned ? '' : btn('void', b.id, 'Batalkan')) + '</div></article>';
    }).join('') : '<p class="empty">' + (tab === 'tagihan' ? 'Belum ada tagihan supplier.' : 'Belum ada barang titip jual.') + '</p>';
  }
  const ask = (title, fields, ok, okLabel) => {
    const body = el('div', 'form-grid', fields);
    S.modal({ title, body, actions: [{ label: 'Batal', cls: 'ghost' }, { label: okLabel || 'Simpan', cls: 'primary', onClick() { try { ok(body); render(); refreshMenu(); } catch (err) { S.toast(err.message, 'err'); return false; } } }] });
    setTimeout(() => { const i = body.querySelector('input,select'); i && i.focus(); }, 60);
    return body;
  };
  const supOpts = () => '<datalist id="sf-dl">' + S.db.get().suppliers.map(s => '<option value="' + esc(s) + '"></option>').join('') + '</datalist>';
  const dt = v => v ? S.parseDate(v) : 0, v = (b, q) => b.querySelector(q).value;
  const dueFrom = (b) => { const d = v(b, '#sf-due'); return d ? S.parseDate(d) + 864e5 - 1 : 0; };
  const act = {
    'new-tagihan'() { ask('Catat tagihan supplier', '<label class="f full">Supplier<input id="sf-s" list="sf-dl" autocomplete="off"></label>' + supOpts() + '<label class="f">No. faktur<input id="sf-no"></label><label class="f">Total tagihan (Rp)<input id="sf-tot" inputmode="numeric"></label><label class="f">Tanggal faktur<input id="sf-t" type="date" value="' + S.inputDate(Date.now()) + '"></label><label class="f">Jatuh tempo<input id="sf-due" type="date" value="' + S.inputDate(Date.now() + 30 * 864e5) + '"></label><label class="f full">Catatan<input id="sf-k" placeholder="opsional"></label>', b => S.addSupplierBill({ jenis: 'tagihan', supplier: v(b, '#sf-s'), no: v(b, '#sf-no'), total: v(b, '#sf-tot'), t: dt(v(b, '#sf-t')) || Date.now(), due: dueFrom(b), ket: v(b, '#sf-k') })); },
    'new-titip'() { ask('Catat barang titipan (titip jual)', '<label class="f full">Supplier<input id="sf-s" list="sf-dl" autocomplete="off"></label>' + supOpts() + '<label class="f full">Barang<input id="sf-p" placeholder="Ketik nama barang"></label><label class="f">Jumlah dititip<input id="sf-q" type="number" min="0" step="any"></label><label class="f">Harga setor / satuan (Rp)<input id="sf-hb" inputmode="numeric"></label><label class="f">Tanggal titip<input id="sf-t" type="date" value="' + S.inputDate(Date.now()) + '"></label><label class="f">Batas setor<input id="sf-due" type="date"></label><div class="note full">Titip jual hanya dicatat sebagai kewajiban setor. Stok barang tetap diatur di Barang Masuk.</div>', b => {
      const p = S.db.get().products.find(x => (x.sku + ' · ' + x.nama) === v(b, '#sf-p') || x.nama === v(b, '#sf-p'));
      S.addSupplierBill({ jenis: 'titip', supplier: v(b, '#sf-s'), pid: p && p.id, qty: Number(v(b, '#sf-q')), hb: v(b, '#sf-hb'), t: dt(v(b, '#sf-t')) || Date.now(), due: dueFrom(b) });
    }); const pi = document.querySelector('#sf-p'); if (pi && S.productPicker) S.productPicker(pi, p => { pi.value = p.sku + ' · ' + p.nama; const hb = document.querySelector('#sf-hb'); if (hb && !hb.value) hb.value = S.moneyText(p.harga_beli); }); },
    pay(id) { const b = S.supplierBills().find(x => x.id === id); ask(b.jenis === 'titip' ? 'Setor titip jual' : 'Bayar tagihan', '<div class="note full"><b>' + esc(b.supplier) + '</b> · sisa ' + S.rp(S.billSisa(b)) + '</div><label class="f">Nominal (Rp)<input id="sf-a" inputmode="numeric" value="' + S.moneyText(S.billSisa(b)) + '"></label><label class="f">Catatan<input id="sf-n" placeholder="mis. transfer BCA"></label><label class="f">Sumber dana<select id="sf-m"><option value="T">Tunai dari laci</option><option value="B">Transfer bank</option><option value="Q">QRIS</option></select></label><label class="f">Referensi transfer / QRIS<input id="sf-r" maxlength="80" placeholder="wajib untuk transfer / QRIS, min. 4 karakter"></label><div class="note full">Pembayaran ini otomatis tercatat sebagai uang keluar (Bayar supplier) dan mengurangi utang. Tidak perlu dicatat lagi di Uang Toko.</div>', bd => S.paySupplierBill({ id, amount: v(bd, '#sf-a'), note: v(bd, '#sf-n'), method: v(bd, '#sf-m'), ref: v(bd, '#sf-r') }), 'Catat pembayaran'); },
    sold(id) { ask('Catat barang titipan terjual', '<label class="f full">Jumlah terjual<input id="sf-q" type="number" min="0" step="any"></label>', b => S.titipUpdate({ id, sold: Number(v(b, '#sf-q')) })); },
    ret(id) { ask('Kembalikan barang titipan ke supplier', '<label class="f full">Jumlah dikembalikan<input id="sf-q" type="number" min="0" step="any"></label>', b => S.titipUpdate({ id, returned: Number(v(b, '#sf-q')) })); },
    void(id) { ask('Batalkan catatan', '<label class="f full">Alasan<input id="sf-r" placeholder="mis. salah input"></label>', b => S.voidSupplierBill({ id, reason: v(b, '#sf-r') }), 'Batalkan catatan'); },
    terima(id) { ask('Barang sudah datang', '<div class="note full">Barang masuk ke stok dan harga beli diperbarui. Lanjutkan?</div>', () => S.terimaPesanan({ id }), 'Ya, masukkan ke stok'); },
    'sup-new'() { supForm(null); }, 'sup-edit'(id) { supForm(S.supplierProfiles().find(p => p.id === id)); }
  };
  /* ---------- Ringkasan pesanan + pembayaran (di bawah daftar barang) ---------- */
  const po = el('div', 'po-wrap', '<div class="po-form">' +
    '<div class="full" id="po-sum"></div>' +
    '<div class="full po-head"><b>Pembayaran</b></div><div id="po-metode" class="po-chips full"></div>' +
    '<label class="f po-tempo" hidden>Jatuh tempo (hari)<input id="po-hari" type="number" min="0" max="365" value="30"></label>' +
    '<label class="f po-ref" hidden>Referensi transfer (min. 4 karakter)<input id="po-ref" maxlength="80" placeholder="mis. nomor bukti transfer"></label>' +
    '<label class="f full">Catatan<input id="po-k" placeholder="opsional"></label>' +
    '<div class="full po-actions"><button type="button" class="btn wa-btn" id="po-wa" data-no-icon><img src="assets/ikon/whatsapp.png" alt="" width="20" height="20" class="wa-ic">Simpan &amp; pesan ke WhatsApp</button></div>' +
    '</div>');
  po.id = 'stock-po';
  const oldForm = $('f'); oldForm.hidden = true; box.querySelector('.card-b').append(po);
  const h2 = document.querySelector('#stock-in h2'); if (h2) h2.textContent = 'Pesan barang dari supplier';
  const waOld = $('btn-wa-restok'); if (waOld) waOld.remove();
  const inCard = menu.querySelector('[data-stock-view="in"]'); if (inCard) { inCard.querySelector('b').textContent = 'Pesan Barang'; const sm = inCard.querySelector('small'); if (sm) sm.textContent = 'Pilih barang, isi jumlah, supplier terisi otomatis. Tercatat di Supplier & Tagihan.'; }
  let metode = 'tunai';
  const METODE = [['tunai', 'Tunai'], ['transfer', 'Transfer'], ['tempo', 'Tempo']];
  const setMetode = m => { metode = m; po.querySelectorAll('.po-tempo').forEach(x => { x.hidden = m !== 'tempo'; }); po.querySelectorAll('.po-ref').forEach(x => { x.hidden = m !== 'transfer'; }); $('po-metode').querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.m === m)); };
  $('po-metode').innerHTML = METODE.map(([k, t]) => '<button type="button" class="po-chip" data-m="' + k + '" data-no-icon>' + t + '</button>').join('');
  $('po-metode').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) setMetode(b.dataset.m); });
  setMetode('tunai');
  function renderSummary() {
    const g = groups(), tot = g.reduce((a, x) => a + x.total, 0);
    const bar = $('po-bar'), nb = g.reduce((a, x) => a + x.items.length, 0); bar.hidden = !g.length; bar.innerHTML = g.length ? '<span>Dipesan <b>' + nb + ' barang</b> dari ' + g.length + ' supplier</span><span class="po-bar-t">Total <b>' + S.rp(tot) + '</b></span>' : '';
    $('po-sum').innerHTML = g.length ? g.map(x => '<div class="po-grp"><div class="po-grp-h"><b>' + esc(x.supplier) + '</b><b>' + S.rp(x.total) + '</b></div>' + x.items.map(i => '<div class="po-ln"><span>' + esc(i.p.nama) + (i.warna ? ' <em class="po-w">Warna ' + esc(i.warna) + '</em>' : '') + '</span><span>' + S.num(i.qty) + ' ' + esc(i.p.satuan) + ' × ' + S.rp(i.hb) + '</span></div>').join('') + '</div>').join('') + '<div class="po-total">Total <b>' + S.rp(tot) + '</b></div>' : '<p class="empty">Belum ada barang dipilih. Isi jumlah di daftar di atas.</p>';
  }
  const bayarText = () => ({ tunai: 'Tunai', transfer: 'Transfer', tempo: 'Tempo ' + ($('po-hari').value || 30) + ' hari' }[metode]);
  const poSave = () => {
    const g = groups(); if (!g.length) throw new Error('Isi jumlah minimal satu barang dulu');
    const ket = [$('po-k').value.trim(), metode === 'tempo' ? '' : 'Bayar ' + metode].filter(Boolean).join(' · ');
    g.forEach(x => S.pesanSupplier({ supplier: x.supplier, ket, items: x.items.map(i => ({ pid: i.pid, warna: i.warna || undefined, qty: i.qty, hb: i.hb })), terima: false, bayar: metode === 'tempo' ? 'tempo' : 'lunas', method: metode === 'transfer' ? 'B' : 'T', ref: $('po-ref').value, hari: $('po-hari').value }));
    qtys.clear(); $('po-k').value = ''; $('po-ref').value = ''; setMetode('tunai'); renderList(); renderSummary(); refreshMenu();
    return g;
  };
  const waUrl = x => {
    const prof = S.supplierProfiles().find(y => S.custKey(y.nama) === S.custKey(x.supplier)), tel = prof && prof.telepon ? '62' + String(prof.telepon).replace(/\D/g, '').replace(/^0/, '') : '';
    const lines = x.items.map((i, n) => (n + 1) + '. ' + i.p.nama + (i.warna ? ' (warna ' + i.warna + ')' : '') + ' – ' + S.num(i.qty) + ' ' + i.p.satuan + ' @ ' + S.rp(i.hb));
    const text = '*Pesanan ' + S.settings().toko.nama + '*\n' + S.fmtDate(Date.now()) + '\nKepada: ' + x.supplier + (prof && prof.sales ? ' (' + prof.sales + ')' : '') + '\n\n' + lines.join('\n') + '\n\nPerkiraan total: ' + S.rp(x.total) + '\nPembayaran: ' + wa.bayar + '\nMohon dikonfirmasi harga dan ketersediaan. Terima kasih.';
    return 'https://wa.me/' + tel + '?text=' + encodeURIComponent(text);
  };
  const wa = { bayar: '' };
  $('po-wa').addEventListener('click', () => {
    try {
      if (!groups().length) throw new Error('Isi jumlah minimal satu barang dulu');
      wa.bayar = bayarText();
      const one = groups().length === 1, w = one ? window.open('', '_blank') : null, g = poSave();
      if (one) { const url = waUrl(g[0]); if (w) { w.opener = null; w.location.href = url; } else window.open(url, '_blank', 'noopener'); S.toast('Pesanan tersimpan (stok masuk saat barang datang), WhatsApp dibuka ke ' + g[0].supplier + '.', 'ok'); return; }
      const body = el('div', 'po-wa-list', '<p>' + g.length + ' pesanan tersimpan. Kirim ke tiap supplier:</p>' + g.map((x, i) => '<button type="button" class="btn wa-btn" data-i="' + i + '" data-no-icon><img src="assets/ikon/whatsapp.png" alt="" width="20" height="20" class="wa-ic">' + esc(x.supplier) + ' · ' + S.rp(x.total) + '</button>').join(''));
      body.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) window.open(waUrl(g[Number(b.dataset.i)]), '_blank', 'noopener'); });
      S.modal({ title: 'Kirim ke WhatsApp', body, actions: [{ label: 'Selesai', cls: 'primary' }] });
    } catch (err) { S.toast(err.message, 'err'); }
  });
  renderSummary();
  function supForm(p) {
    const days = DAY.map((d, i) => '<label class="chip"><input type="checkbox" name="sf-d" value="' + i + '"' + (p && (p.hari || []).includes(i) ? ' checked' : '') + '> ' + d + '</label>').join('');
    ask(p ? 'Ubah supplier' : 'Tambah supplier / sales', '<label class="f full">Nama supplier / toko<input id="sf-n" value="' + esc(p ? p.nama : '') + '"></label><label class="f">Nama sales<input id="sf-sl" value="' + esc(p ? p.sales : '') + '"></label><label class="f">No. HP sales<input id="sf-hp" inputmode="tel" value="' + esc(p ? p.telepon : '') + '"></label><div class="f full">Biasanya datang hari<div class="sup-days">' + days + '</div></div><label class="f full">Catatan<input id="sf-c" value="' + esc(p ? p.catatan : '') + '"></label>', b => S.saveSupplier({ id: p && p.id, nama: v(b, '#sf-n'), sales: v(b, '#sf-sl'), telepon: v(b, '#sf-hp'), catatan: v(b, '#sf-c'), hari: [...b.querySelectorAll('[name=sf-d]:checked')].map(i => i.value) }));
  }
  sec.addEventListener('click', e => {
    const t = e.target.closest('#sup-tabs button'); if (t) { tab = t.dataset.t; render(); return; }
    const a = e.target.closest('[data-act]'); if (a && act[a.dataset.act]) act[a.dataset.act](a.dataset.id);
  });
  sec.addEventListener('change', e => { if (e.target.id === 'sup-flt') { flt = e.target.value; render(); } });

  // Buka halaman Supplier dari kartu menu (tahap capture agar tidak diteruskan ke penangan kartu lain)
  menu.addEventListener('click', e => {
    const b = e.target.closest('[data-stock-view]'); if (!b) return;
    const view = b.dataset.stockView;
    sec.hidden = view !== 'supplier';
    if (view !== 'supplier') return;
    e.stopImmediatePropagation(); content.dataset.mode = 'supplier';
    menu.hidden = true; content.hidden = false; $('stock-in').hidden = true; $('stock-history').hidden = true;
    ['stock-retur', 'stock-rekap'].forEach(i => { const x = $(i); if (x) x.hidden = true; });
    render(); $('stock-back').focus({ preventScroll: true }); scrollTo(0, 0);
  }, true);
  $('stock-back').addEventListener('click', () => { sec.hidden = true; refreshMenu(); }, true);
  window.addEventListener('srb:update', () => { fillKat(); renderList(); refreshMenu(); renderSummary(); if (!sec.hidden) render(); });
  window.addEventListener('srb:open-bill', e => {
    const c = menu.querySelector('[data-stock-view="supplier"]'); if (!c) return;
    ['stock-retur', 'stock-rekap'].forEach(i => { const x = $(i); if (x) x.hidden = true; });
    tab = 'tagihan'; flt = 'all'; c.click();
    setTimeout(() => { const a = sec.querySelector('[data-bill="' + CSS.escape(e.detail) + '"]'); if (a) { const d = a.querySelector('details'); if (d) d.open = true; a.scrollIntoView({ block: 'center', behavior: 'smooth' }); a.classList.add('rk-flash'); setTimeout(() => a.classList.remove('rk-flash'), 2200); } }, 80);
  });
  fillKat(); renderList(); refreshMenu();
  if (location.hash === '#supplier') setTimeout(() => { const c = menu.querySelector('[data-stock-view="supplier"]'); if (c) c.click(); }, 0);
})(window.SRB);
