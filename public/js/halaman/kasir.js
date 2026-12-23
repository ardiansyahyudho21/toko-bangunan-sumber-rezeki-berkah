/* TB SRB - kasir.js : halaman Kasir (penjualan otomatis) */
(function () {
  'use strict';
  if (!SRB.ok) return;
  const $ = id => document.getElementById(id);
  const st = SRB.settings();
  const mobile = window.matchMedia('(max-width:1100px)');
  const pageSize = () => mobile.matches ? 12 : 48;
  let step = 'barang', tahap = 'metode', draftPaused = false, draftWarning = false;
  const draftKey = 'tbsrb.cartDraft.v1.' + (SRB.session() || {}).username;
  let cart = [];            // [{pid, qty, unit, warna, harga}] - unit = satuan jual (roll / meter / sak / kg ...), warna untuk cat
  let cat = 'all', q = '', shown = pageSize(), metode = 'T';
  const state = { dmode: 'rp', custId: '', bayar: 0, konfirmasi: false, ref: '', bonAwal: 0, bonTel: '', bonMetode: 'T', bonRef: '', bonTenor: 'bulan' };
  let prevQty = {};         // qty tiap barang di keranjang pada render sebelumnya (untuk animasi)
  const removing = new Set(); // barang yang sedang dianimasikan keluar dari keranjang

  // Stok tersedia mengurangi jumlah yang sedang dipilih, tanpa membukukan penjualan dua kali.
  const keyOf = l => l.pid + '|' + (l.unit || '') + '|' + (l.warna || '');
  const uOf = l => { const p = SRB.P(l.pid); return SRB.unitOf(p, l.unit) || SRB.unitOf(p); };
  // Jumlah di keranjang dalam satuan dasar (mis. 1 roll = 100 meter).
  function selectedQty(pid, exceptKey) { return SRB.round2(cart.filter(l => l.pid === pid && keyOf(l) !== exceptKey).reduce((a, l) => a + l.qty * uOf(l).isi, 0)); }
  function selectedQtyW(pid, warna, exceptKey) { return SRB.round2(cart.filter(l => l.pid === pid && l.warna === warna && keyOf(l) !== exceptKey).reduce((a, l) => a + l.qty * uOf(l).isi, 0)); }
  function availableW(p, w) { return SRB.round2(Math.max(0, SRB.stokW(p, w) - selectedQtyW(p.id, w))); }
  function availableStock(p) { return SRB.round2(Math.max(0, p.stok - selectedQty(p.id))); }
  function maxFor(l) { const p = SRB.P(l.pid), u = uOf(l); let room = Math.max(0, p.stok - selectedQty(l.pid, keyOf(l))); if (l.warna && SRB.hasWarna(p)) room = Math.min(room, Math.max(0, SRB.stokW(p, l.warna) - selectedQtyW(l.pid, l.warna, keyOf(l)))); return SRB.isDecimalName(u.satuan) ? Math.floor(room / u.isi * 100 + 1e-6) / 100 : Math.floor(room / u.isi + 1e-9); }
  const needsPick = p => SRB.units(p).length > 1 || (Array.isArray(p.warna) && p.warna.length > 0);

  /* Kartu hover pada barang: detail lengkap tanpa membuka katalog */
  SRB.hc.register('pcard', el => {
    const p = SRB.P(el.dataset.id); if (!p) return '';
    const dus = SRB.dusInfo(p), inCart = selectedQty(p.id) > 0 ? { qty: selectedQty(p.id) } : null, remaining = availableStock(p), more = SRB.units(p).slice(1);
    return '<div class="hc-pc"><img data-product-photo src="' + SRB.esc(SRB.img(p)) + '" alt=""><div style="min-width:0"><div class="hc-t">' + SRB.esc(p.nama) + '</div><div class="hc-s">' + SRB.esc(SRB.productSpec(p)) + '</div></div></div>' +
      '<div class="hc-r"><span>Harga</span><b class="num">' + SRB.rp(p.harga_jual) + ' / ' + SRB.esc(p.satuan) + '</b></div>' +
      more.map(u => '<div class="hc-r"><span>Per ' + SRB.esc(u.satuan) + ' (isi ' + SRB.num(u.isi) + ' ' + SRB.esc(p.satuan) + ')</span><b class="num">' + SRB.rp(u.harga) + '</b></div>').join('') +
      (Array.isArray(p.warna) && p.warna.length ? '<div class="hc-r"><span>Katalog warna</span><b>' + p.warna.length + ' warna</b></div><div class="sw-strip">' + p.warna.map(w => SRB.swatch(w)).join('') + '</div>' : '') +
      (dus ? '<div class="hc-r"><span>Kemasan</span><b>' + SRB.esc(dus) + '</b></div>' : '') +
      '<div class="hc-r"><span>Sisa stok tersedia</span>' + (remaining <= 0 ? '<b style="color:var(--red)">Habis</b>' : '<b class="num"' + (remaining <= p.min ? ' style="color:var(--amber)"' : '') + '>' + SRB.num(remaining) + ' ' + SRB.esc(p.satuan) + (remaining <= p.min ? ' (menipis)' : '') + '</b>') + '</div>' +
      '<div class="hc-r"><span>Kategori</span><b>' + SRB.esc(p.kategori) + '</b></div><div class="hc-r"><span>Lokasi rak</span><b>' + SRB.esc(p.rak || '-') + '</b></div>' +
      '<div class="hc-s" style="margin-top:6px">Kode: ' + SRB.esc(p.sku) + (inCart ? ' · di keranjang: ' + SRB.num(inCart.qty) : '') + '</div>';
  }, { delay: 450 });

  const pandu = SRB.panduAlamat($('alamat'));

  /* ---------- Daftar barang ---------- */
  function renderChips() {
    if (cat !== 'all' && !SRB.KATEGORI.includes(cat)) cat = 'all';
    $('cat-chips').innerHTML = ['all'].concat(SRB.KATEGORI).map(k => '<button type="button" class="chip' + (k === cat ? ' on selected-category' : '') + '" data-k="' + SRB.esc(k) + '">' + (k === 'all' ? '<span class="cat-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/></svg></span>Semua' : SRB.catIcon(k) + SRB.esc(k)) + '</button>').join('');
  }
  renderChips();
  $('cat-chips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; cat = b.dataset.k; shown = pageSize(); document.querySelectorAll('#cat-chips .chip').forEach(c => c.classList.toggle('on', c === b)); renderList(); });
  $('all-categories').addEventListener('click', () => {
    const body = document.createElement('div'); body.className = 'category-dialog';
    body.innerHTML = ['all'].concat(SRB.KATEGORI).map(k => '<button type="button" class="btn" data-category="' + SRB.esc(k) + '">' + SRB.esc(k === 'all' ? 'Semua barang' : k) + '</button>').join('');
    const dialog = SRB.modal({ title: 'Pilih kategori barang', body, actions: [{label:'Tutup',cls:'ghost'}] });
    body.onclick = e => { const b = e.target.closest('[data-category]'); if (!b) return; cat = b.dataset.category; shown = pageSize(); renderChips(); renderList(); dialog.close(); };
  });
  $('q').srbCalon = filtered;   // teks bayangan hanya dari barang yang sedang tampil
  $('q').srbSaran = { semua: () => SRB.db.get().products.filter(p => p.aktif !== false), buka: () => bukaHasil() };
  /* Enter di pencarian: kartu hasil yang hanya berisi barang yang dicari, dari semua kategori. */
  let hasil = false, katLama = 'all';
  function bukaHasil() { if (!hasil) katLama = cat; hasil = true; cat = 'all'; shown = pageSize(); renderChips(); renderList(); if (mobile.matches) { SRB.layarCari.tutup(); $('q').blur(); window.scrollTo({ top: 0 }); } }
  function tutupHasil(kosongkan) { if (!hasil) return; hasil = false; cat = katLama; if (kosongkan) { $('q').value = ''; q = ''; } shown = pageSize(); renderChips(); renderList(); }
  $('hasil-tutup').addEventListener('click', () => tutupHasil(true));
  $('q').addEventListener('input', e => { q = e.target.value; shown = pageSize(); if (hasil) tutupHasil(); else renderList(); });
  $('q').addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    // Ketik kode lalu Enter: CTN-5, ctn5, atau "ctn 5" sama saja
    const s = SRB.skuCompact(q), p = s && SRB.db.get().products.find(x => x.aktif !== false && SRB.skuCompact(x.sku) === s);
    if (p) { if (SRB.layarCari.terbuka() && !needsPick(p) && availableStock(p) > 0) SRB.toast(p.nama + ' masuk keranjang', 'ok'); addToCart(p.id); $('q').value = ''; $('q').dispatchEvent(new Event('input', { bubbles: true })); q = ''; if (hasil) tutupHasil(); else renderList(); }
    else if (q.trim()) bukaHasil();
  });
  $('more').addEventListener('click', () => { shown += pageSize(); renderList(); });
  /* Setelah halaman selesai dibuka: foto teratas tiap kategori dahulu, lalu sisanya. */
  const siapkanFoto = () => setTimeout(() => {
    const ps = SRB.db.get().products.filter(p => p.aktif !== false), n = pageSize(), per = {};
    const depan = ps.filter(p => (per[p.kategori] = (per[p.kategori] || 0) + 1) <= n);
    SRB.foto.hangat(campur(ps).slice(0, n).concat(depan, ps));
  }, 300);
  if (document.readyState === 'complete') siapkanFoto(); else window.addEventListener('load', siapkanFoto, { once: true });
  function filtered() {
    const tk = SRB.tokens(q);   // pencarian multi-kata: semua kata harus ada, urutan bebas
    const hasil = SRB.db.get().products.filter(p => p.aktif !== false && (cat === 'all' || p.kategori === cat) && SRB.matchProduct(p, tk));
    const persis = tk.length ? hasil.filter(p => p.nama.toLowerCase() === q.trim().toLowerCase()) : [];   // nama lengkap: barang itu saja ("5 kg" tidak ikut membawa "25 kg")
    if (persis.length) return persis;
    return cat === 'all' && !tk.length ? campur(hasil) : hasil;
  }
  /* "Semua": satu barang dari tiap kategori bergantian. Pilihan kategori dan hasil pencarian memakai urutan biasa. */
  function campur(ps) {
    const per = new Map(SRB.KATEGORI.map(k => [k, []]));
    ps.forEach(p => { if (!per.has(p.kategori)) per.set(p.kategori, []); per.get(p.kategori).push(p); });
    const baris = [...per.values()].filter(x => x.length), hasil = [];
    for (let i = 0; hasil.length < ps.length; i++) baris.forEach(x => { if (i < x.length) hasil.push(x[i]); });
    return hasil;
  }
  /* Daftar lama tetap terlihat sampai foto daftar baru siap (paling lama 0,5 detik), lalu ditukar sekaligus. */
  let giliran = 0, tampil = '';
  function renderList() {
    const all = filtered(), list = all.slice(0, shown), awal = list.slice(0, mobile.matches ? 12 : 20);
    const kunci = awal.map(p => p.id).join(), no = ++giliran;
    const tunggu = tampil && kunci !== tampil ? SRB.foto.tunggu(awal, 500) : null;
    if (tunggu) tunggu.then(() => { if (no === giliran) gambarList(all, list, kunci); }); else gambarList(all, list, kunci);
  }
  function gambarList(all, list, kunci) {
    tampil = kunci;
    document.body.toggleAttribute('data-hasil', hasil); $('hasil-cari').hidden = !hasil;
    if (hasil) $('hasil-cari').querySelector('small').textContent = all.length + ' barang \u00b7 \u201c' + q.trim() + '\u201d';
    $('plist').innerHTML = list.length ? list.map((p, i) => {
      const remaining = availableStock(p), picked = selectedQty(p.id), out = remaining <= 0, dus = SRB.dusInfo(p);
      return '<button type="button" aria-label="' + SRB.esc((out ? (p.stok > 0 ? 'Semua stok di keranjang: ' : 'Stok habis: ') : 'Tambah ') + p.nama) + '"' + (out ? ' disabled' : '') + (picked ? ' data-dipilih="' + SRB.esc(SRB.num(picked)) + '"' : '') + ' class="pcard' + (out ? ' out' : '') + '" data-id="' + p.id + '" data-hc="pcard"><img data-product-photo ' + SRB.foto.attr(p, i < 8) + ' alt=""><div class="pi"><div class="n">' + SRB.esc(p.nama) + '</div>' + '<div class="sp">' + SRB.esc(SRB.units(p).length > 1 ? 'Bisa per ' + SRB.units(p).map(u => u.satuan).join(' / ') : dus || SRB.productSpec(p)) + (Array.isArray(p.warna) && p.warna.length ? ' · ' + p.warna.length + ' warna' : '') + '</div>' + (Array.isArray(p.warna) && p.warna.length ? '<div class="sw-strip" aria-hidden="true">' + p.warna.slice(0, 7).map(w => SRB.swatch(w)).join('') + (p.warna.length > 7 ? '<small>+' + (p.warna.length - 7) + '</small>' : '') + '</div>' : '') + '<div class="pr"><b class="num">' + SRB.rp(p.harga_jual) + ' <small class="mut" style="font-weight:500">/' + SRB.esc(p.satuan) + '</small></b><span class="sm-t" style="' + (out ? 'color:var(--red);font-weight:700' : remaining <= p.min ? 'color:var(--amber);font-weight:600' : 'color:var(--mut)') + '">' + (out ? (picked ? 'Sisa stok 0' : 'Habis') : 'Sisa stok ' + SRB.num(remaining)) + '</span></div><span class="product-add">' + (out ? (picked ? 'Semua stok di keranjang' : 'Stok habis') : '+ Tambah') + '</span></div></button>';
    }).join('') : '<div class="empty" style="grid-column:1/-1">Barang tidak ditemukan.</div>';
    $('plist-info').textContent = 'Menampilkan ' + list.length + ' dari ' + all.length + ' barang';
    $('more').classList.toggle('hide', all.length <= shown);
  }
  $('plist').addEventListener('click', e => {
    const c = e.target.closest('.pcard'); if (!c) return;
    if (e.target.matches('img') && matchMedia('(max-width:860px)').matches) { detailBarang(SRB.P(c.dataset.id)); return; }   // HP: ketuk foto = lihat detail
    addToCart(c.dataset.id);

  });

  /* HP: lembar detail barang. Menambah tetap lewat addToCart, jadi aturan stok dan satuannya sama. */
  function detailBarang(p) {
    if (!p) return; const pilih = needsPick(p), esc = SRB.esc, dus = SRB.dusInfo(p), warna = Array.isArray(p.warna) ? p.warna : [];
    const baris = [['Kode barang', p.sku], ['Kategori', p.kategori], ['Lokasi rak', p.rak || '-'], ['Dijual per', SRB.units(p).map(u => u.satuan).join(', ')], dus && ['Kemasan', dus], warna.length && ['Pilihan warna', warna.length + ' warna']].filter(Boolean);
    const h = SRB.modal({ title: 'Detail barang', body: '<div class="kd"><div class="kd-foto"><img src="' + esc(SRB.img(p)) + '" alt="Foto ' + esc(p.nama) + '"></div><div class="kd-atas"><div><h4>' + esc(p.nama) + '</h4><small>' + esc(SRB.productSpec(p)) + '</small></div><div class="kd-hrg"><b class="num">' + SRB.rp(p.harga_jual) + '</b><small>per ' + esc(p.satuan) + '</small></div></div>' +
      '<div class="kd-stok"><span>Sisa stok</span><b>' + esc(SRB.stokText(p, availableStock(p))) + '</b>' + SRB.stockBadge(p) + '</div><dl>' + baris.map(x => '<div><dt>' + x[0] + '</dt><dd>' + esc(x[1]) + '</dd></div>').join('') + '</dl>' + (p.ket ? '<h5>Keterangan</h5><p>' + esc(p.ket) + '</p>' : '') +
      (pilih ? '' : '<div class="kd-jml"><span>Jumlah</span><div class="step"><button type="button" data-kd="-1" aria-label="Kurangi jumlah">' + SRB.icon('minus', 16) + '</button><input id="kd-n" type="number" inputmode="decimal" min="0.01" step="any" value="1" aria-label="Jumlah"><button type="button" data-kd="1" aria-label="Tambah jumlah">' + SRB.icon('plus', 16) + '</button></div></div>') + '</div>',
      actions: [{ label: pilih ? 'Pilih ' + (warna.length ? 'warna' : 'satuan') : 'Tambah ke keranjang', cls: 'primary', onClick() { if (pilih) { setTimeout(() => pickUnit(p), 0); return; } const n = +h.el.querySelector('#kd-n').value; if (!(n > 0)) { SRB.toast('Isi jumlah lebih dari 0.', 'err'); return false; } addToCart(p.id, n); } }] });
    h.el.classList.add('kasir-detail');
    h.el.addEventListener('click', e => { const b = e.target.closest('[data-kd]'); if (!b) return; const i = h.el.querySelector('#kd-n'); i.value = Math.max(1, Math.floor(+i.value || 0) + +b.dataset.kd); });
  }

  /* ---------- Keranjang ---------- */
  let lastAdded = null;
  /* Barang dengan beberapa satuan jual (roll / meter, sak / kg, dus / pak / pcs) atau pilihan warna: pilih dulu sebelum masuk keranjang. */
  /* Katalog warna: kotak warna besar, nama di kiri bawah, tanda C/L dan kode di kanan bawah (meniru kartu warna cetak).
   * Warna dikelompokkan menurut katalog sumbernya (SRB.WARNA_INFO) dengan jumlah kolom seperti kartu aslinya. */
  function warnaCatalog(list, p) {
    const tile = w => { const st = availableW(p, w), off = st <= 0; const inf = SRB.WARNA_INFO[w], pt = SRB.warnaParts(w), tags = inf && inf.tag ? inf.tag.split('').map(x => '<b class="wt-tag">' + x + '</b>').join('') : '', hex = SRB.warnaHex(w);
      return '<label class="wt' + (off ? ' off' : '') + '" title="' + SRB.esc(w + (off ? ' · stok habis' : ' · stok ' + SRB.num(st) + ' ' + p.satuan)) + '"><input type="radio" name="pu-warna" value="' + SRB.esc(w) + '"' + (off ? ' disabled' : '') + '><span class="wt-c' + (hex ? '' : ' clear') + '" style="' + (hex ? 'background:' + hex : '') + '"></span><span class="wt-f"><span class="wt-n">' + SRB.esc(pt.nama) + '</span><span class="wt-k">' + tags + (pt.kode ? '<span>' + SRB.esc(pt.kode) + '</span>' : '') + '</span></span><span class="wt-s">' + (off ? 'Habis' : 'Stok ' + SRB.num(st)) + '</span></label>'; };
    const groups = []; list.forEach(w => { const inf = SRB.WARNA_INFO[w], key = inf ? inf.g : 'lain', last = groups[groups.length - 1]; if (last && last.key === key) last.items.push(w); else groups.push({ key, cols: inf ? inf.cols : 4, judul: inf ? inf.judul : '', items: [w] }); });
    const legend = list.some(w => (SRB.WARNA_INFO[w] || {}).kat === 'propan');
    return '<fieldset class="warna-cat"><legend>Katalog warna <span class="mut" id="pu-wname">· pilih satu warna</span></legend>' +
      groups.map(g => (g.judul ? '<h4 class="wt-h">' + SRB.esc(g.judul) + '</h4>' : '') + '<div class="wt-grid g' + g.cols + '">' + g.items.map(tile).join('') + '</div>').join('') +
      (legend ? '<div class="wt-legend"><span><b class="wt-tag">C</b> Ready mix untuk produk Decorcryl</span><span><b class="wt-tag">L</b> Ready mix untuk produk Decorlotus</span></div>' : '') + '</fieldset>';
  }
  function pickUnit(p) {
    const units = SRB.units(p), warna = Array.isArray(p.warna) ? p.warna : [];
    const body = '<div class="unit-pick"><div><b>' + SRB.esc(p.nama) + '</b><div class="sm-t mut">Stok tersedia: ' + SRB.esc(SRB.stokText(p, availableStock(p))) + '</div></div>' +
      (units.length > 1 ? '<fieldset class="unit-opts"><legend>Jual per</legend>' + units.map((u, i) => '<label class="unit-opt"><input type="radio" name="pu-unit" value="' + SRB.esc(u.satuan) + '"' + (i === 0 ? ' checked' : '') + '><span><b>' + SRB.esc(u.satuan) + '</b>' + (u.dasar ? '' : ' <small>isi ' + SRB.num(u.isi) + ' ' + SRB.esc(p.satuan) + '</small>') + '</span><b class="num">' + SRB.rp(u.harga) + '</b></label>').join('') + '</fieldset>' : '') +
      (warna.length ? '<label class="f">Jumlah<input id="pu-qty" type="number" inputmode="decimal" min="0.01" step="any" value="1"></label><div class="sm-t mut" id="pu-info"></div>' + warnaCatalog(warna, p) : '') +
      (warna.length ? '' : '<label class="f">Jumlah<input id="pu-qty" type="number" inputmode="decimal" min="0.01" step="any" value="1"></label><div class="sm-t mut" id="pu-info"></div>') + '</div>';
    const root = document.documentElement, wasDark = warna.length && root.dataset.theme === 'black';
    if (wasDark) root.dataset.theme = 'blue';   // filter mode gelap mengubah warna; katalog ditampilkan dengan tema terang agar warna tetap persis
    const h = SRB.modal({ onClose() { if (wasDark && root.dataset.theme === 'blue') root.dataset.theme = 'black'; }, title: warna.length ? 'Pilih warna' + (units.length > 1 ? ' dan satuan' : '') : 'Pilih satuan', compact: !warna.length, wide: !!warna.length, body, actions: [{ label: 'Batal', cls: 'ghost' }, { label: 'Tambah ke keranjang', cls: 'primary', onClick() {
      const unit = (h.el.querySelector('input[name="pu-unit"]:checked') || {}).value || p.satuan, w = warna.length ? ((h.el.querySelector('input[name="pu-warna"]:checked') || {}).value || '') : '';
      if (warna.length && !w) { SRB.toast('Pilih warna dahulu.', 'err'); return false; }
      const q = +h.el.querySelector('#pu-qty').value; if (!(q > 0)) { SRB.toast('Isi jumlah lebih dari 0.', 'err'); return false; }
      addToCart(p.id, q, { unit, warna: w });
    } }] });
    const info = () => { const unit = (h.el.querySelector('input[name="pu-unit"]:checked') || {}).value || p.satuan, u = SRB.unitOf(p, unit), q = +h.el.querySelector('#pu-qty').value || 0; h.el.querySelector('#pu-qty').step = SRB.isDecimalName(unit) ? 'any' : '1'; h.el.querySelector('#pu-info').textContent = q > 0 ? SRB.num(q) + ' ' + unit + (u.dasar ? '' : ' = ' + SRB.num(SRB.round2(q * u.isi)) + ' ' + p.satuan) + ' · ' + SRB.rp(Math.round(q * u.harga)) : ''; };
    h.el.addEventListener('input', info); h.el.addEventListener('change', info); info();
    h.el.addEventListener('change', e => { if (e.target.name === 'pu-warna') h.el.querySelector('#pu-wname').textContent = '· ' + e.target.value; });
    const first = h.el.querySelector('input[name="pu-warna"]') || h.el.querySelector('#pu-qty'); if (first) first.focus();
  }
  function addToCart(pid, n, opt) {
    const p = SRB.P(pid);
    if (!p || p.aktif === false || p.stok <= 0) { SRB.toast('Stok barang habis atau tidak aktif', 'err'); return; }
    if (availableStock(p) <= 0) { SRB.toast('Semua stok barang ini sudah ada di keranjang.', 'err'); return; }
    if (!opt && needsPick(p)) { pickUnit(p); return; }
    opt = opt || {}; const unit = opt.unit || p.satuan, warna = opt.warna || '', key = pid + '|' + unit + '|' + warna;
    removing.delete(key);
    let line = cart.find(l => keyOf(l) === key);
    const probe = line || { pid, unit, warna, qty: 0 }, u = uOf(probe), max = maxFor(probe), dec = SRB.isDecimalName(u.satuan);
    let want = SRB.round2((line ? line.qty : 0) + (n || 1)); if (!dec) want = Math.floor(want);
    if (want <= 0) { SRB.toast('Jumlah per ' + u.satuan + ' harus bilangan bulat.', 'err'); return; }
    if (want > max) { if (max <= 0) { SRB.toast('Stok tidak cukup untuk 1 ' + u.satuan + ' (sisa ' + SRB.stokText(p, availableStock(p)) + ')', 'err'); return; } SRB.toast('Stok tersisa hanya cukup untuk ' + SRB.num(max) + ' ' + u.satuan, 'err'); want = max; }
    if (line) line.qty = want; else { line = { pid, qty: want, unit, warna }; if (!warna) delete line.warna; cart.push(line); }
    // v77: barang yang baru ditambah naik ke paling atas keranjang dan diberi border kuning
    const at = cart.indexOf(line); if (at > 0) cart.unshift(cart.splice(at, 1)[0]);
    lastAdded = key;
    renderCart();
    $('cart-items').scrollTop = 0;
    SRB.hc.hide();
    $('catalog-feedback').textContent = p.nama + (warna ? ' (' + warna + ')' : '') + ' · ' + SRB.num(line.qty) + ' ' + u.satuan + ' di keranjang';
  }
  function setQty(i, v) {
    const l = cart[i], u = uOf(l); v = +v || 0; v = SRB.isDecimalName(u.satuan) ? Math.round(v * 100) / 100 : Math.floor(v);
    const max = maxFor(l);
    if (v > max) { v = max; SRB.toast('Stok tersisa hanya cukup untuk ' + SRB.num(max) + ' ' + u.satuan, 'err'); }
    if (v <= 0) { removeLine(keyOf(l)); return; }
    l.qty = v;
    renderCart();
  }
  $('cart-items').addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const i = +b.dataset.i;
    if (b.dataset.a === 'del') removeLine(keyOf(cart[i]));
    if (b.dataset.a === 'price') editPrice(i);
    if (b.dataset.a === 'inc') setQty(i, cart[i].qty + 1);
    if (b.dataset.a === 'dec') setQty(i, cart[i].qty - 1);
  });
  $('cart-items').addEventListener('change', e => { if (e.target.matches('input[data-i]')) setQty(+e.target.dataset.i, e.target.value); });
  $('cart-clear').addEventListener('click', async () => {
    if (cart.length && !await SRB.confirm('Hapus semua barang dari keranjang? Transaksi belum disimpan.', 'Kosongkan keranjang')) return;
    const els = $('cart-items').querySelectorAll('.ci');
    if (!els.length || SRB.reduceMotion()) { cart = []; removing.clear(); renderCart(); return; }
    els.forEach(el => el.classList.add('out'));
    setTimeout(() => { cart = []; removing.clear(); renderCart(); }, 220);
  });
  function removeLine(key) { // item menciut & hilang dulu, baru dihapus dari keranjang
    const i = cart.findIndex(l => keyOf(l) === key); if (i < 0 || removing.has(key)) return;
    const el = $('cart-items').querySelectorAll('.ci')[i];
    const go = () => { if (!removing.has(key)) return; removing.delete(key); cart = cart.filter(l => keyOf(l) !== key); renderCart(); };
    removing.add(key);
    if (!el || SRB.reduceMotion()) { go(); return; }
    el.classList.add('out'); setTimeout(go, 220);
  }

  /* ---------- Izin owner untuk harga tawar & potongan nota (khusus kasir) ---------- */
  const izinOf = id => id ? SRB.izinById(id) : null;
  function lepasIzin(l) { const z = izinOf(l.izin); if (z && ['menunggu', 'disetujui'].includes(z.status)) { try { SRB.batalIzin(z.id); } catch (_) {} } delete l.izin; }
  // Status izin satu baris keranjang: 'ok' (tidak perlu / disetujui), 'menunggu', atau 'ditolak'
  function izinState(l) {
    if (SRB.isOwner() || l.harga === undefined) return 'ok';
    const z = izinOf(l.izin);
    if (!z) return 'hilang';
    if (z.status === 'disetujui' && z.harga === l.harga && z.pid === l.pid && z.unit === l.unit) return 'ok';
    return z.status === 'menunggu' ? 'menunggu' : 'ditolak';
  }
  function diskonState(t) {
    t = t || totals(); if (SRB.isOwner() || !t.diskon) return 'ok';
    const z = izinOf(state.izinDiskon); if (!z) return 'belum';
    if (z.status === 'disetujui') return z.diskon === t.diskon && z.sub === t.sub ? 'ok' : 'berubah';
    return z.status === 'menunggu' && z.diskon === t.diskon && z.sub === t.sub ? 'menunggu' : z.status === 'ditolak' ? 'ditolak' : 'belum';
  }
  // Jawaban owner datang (lewat sinkron server): harga yang ditolak dikembalikan ke harga normal
  function terapkanJawaban() {
    cart.forEach(l => { const st = izinState(l); if (st === 'ditolak' || st === 'hilang') { const z = izinOf(l.izin), p = SRB.P(l.pid); if (z && z.status === 'ditolak') SRB.toast('Kepala Toko MENOLAK harga ' + SRB.rp(z.harga) + ' untuk ' + (p ? p.nama : 'barang') + '. Harga kembali normal.', 'err'); delete l.harga; delete l.izin; } else if (st === 'ok' && l.izin && !l._ok) { l._ok = true; const p = SRB.P(l.pid); SRB.toast('Kepala Toko menyetujui harga ' + SRB.rp(l.harga) + ' untuk ' + (p ? p.nama : 'barang') + '.', 'ok'); } });
    const z = izinOf(state.izinDiskon);
    if (z && z.status === 'ditolak' && !state._tolakDiskon) { state._tolakDiskon = true; SRB.toast('Kepala Toko MENOLAK potongan ' + SRB.rp(z.diskon) + '. Potongan dikosongkan.', 'err'); $('diskon').value = 0; $('diskon-pct').value = ''; state.izinDiskon = ''; }
    if (z && z.status === 'disetujui' && !state._okDiskon) { state._okDiskon = true; SRB.toast('Kepala Toko menyetujui potongan ' + SRB.rp(z.diskon) + '.', 'ok'); }
  }
  function mintaIzinDiskon() {
    const t = totals(); if (!t.diskon) return;
    try { const z = SRB.mintaIzinHarga({ jenis: 'diskon', sub: t.sub, diskon: t.diskon }); state.izinDiskon = z.id; state._tolakDiskon = false; state._okDiskon = false; SRB.toast('Permintaan potongan ' + SRB.rp(t.diskon) + ' terkirim ke Kepala Toko.', 'ok'); }
    catch (e) { SRB.toast(e.message, 'err'); }
    updateTotals();
  }
  $('cust-note').addEventListener('click', e => { if (e.target.closest('[data-izin-bon]')) mintaIzinBon(); });
  $('diskon-note').addEventListener('click', e => { if (e.target.closest('[data-izin-diskon]')) mintaIzinDiskon(); });
  const izinBadge = l => { const st = izinState(l); if (SRB.isOwner() || l.harga === undefined) return ''; return st === 'ok' ? ' <span class="badge green" title="Disetujui Kepala Toko">Disetujui Kepala Toko</span>' : st === 'menunggu' ? ' <span class="badge amber izin-wait">Menunggu persetujuan Kepala Toko…</span>' : ''; };

  /* Ubah harga satuan satu barang (tawar-menawar): isi harga langsung atau persen diskon */
  function editPrice(i) {
    const l = cart[i], p = l && SRB.P(l.pid); if (!p) return;
    const u = uOf(l), normal = u.harga, min = SRB.minHargaUnit(p, u), cur = SRB.unitPrice(l, p);
    const h = SRB.modal({ title: 'Ubah harga', compact: true,
      body: '<div class="uh"><b class="uh-nama">' + SRB.esc(p.nama) + '</b><div class="uh-normal"><span>Harga normal</span><b class="num">' + SRB.rp(normal) + ' / ' + SRB.esc(u.satuan) + '</b></div>' +
        '<div class="uh-dua"><label>Harga baru (Rp)<input id="pe-h" type="number" inputmode="numeric" min="' + min + '" max="' + normal + '" step="100" value="' + cur + '"></label>' +
        '<label>Diskon (%)<input id="pe-d" type="number" inputmode="decimal" min="0" max="100" step="0.5" value="' + (Math.round((1 - cur / normal) * 1000) / 10) + '"></label></div>' +
        (SRB.isOwner() ? '' : '<label>Alasan <small>boleh dikosongkan</small><input id="pe-a" maxlength="120" placeholder="Contoh: langganan"></label>') +
        '<p class="uh-info" id="pe-i" role="status"></p></div>',
      actions: [
        ...(l.harga === undefined ? [] : [{ label: 'Pakai harga normal', cls: 'ghost', onClick() { lepasIzin(l); delete l.harga; renderCart(); } }]),
        { label: 'Batal', cls: 'ghost' },
        { label: 'Simpan', cls: 'primary', onClick() {
          const v = Math.round(+h.el.querySelector('#pe-h').value);
          if (!Number.isSafeInteger(v) || v <= 0) { SRB.toast('Isi harga satuan dengan rupiah bulat.', 'err'); return false; }
          if (v > normal) { SRB.toast('Harga tidak boleh melebihi harga normal ' + SRB.rp(normal) + '.', 'err'); return false; }
          if (v < min) { SRB.toast('Harga terendah ' + SRB.rp(min) + '.', 'err'); return false; }
          if (v === normal) { lepasIzin(l); delete l.harga; renderCart(); return; }
          if (SRB.isOwner()) { l.harga = v; renderCart(); return; }
          if (l.izin && l.harga === v) { const z = SRB.izinById(l.izin); if (z && ['menunggu', 'disetujui'].includes(z.status)) { renderCart(); return; } }
          try { const z = SRB.mintaIzinHarga({ pid: p.id, unit: u.satuan, harga: v, qty: l.qty, alasan: (h.el.querySelector('#pe-a') || {}).value }); l.harga = v; l.izin = z.id; }
          catch (e) { SRB.toast(e.message, 'err'); return false; }
          SRB.toast('Permintaan harga ' + SRB.rp(v) + ' terkirim ke Kepala Toko. Tunggu persetujuan.', 'ok');
          renderCart();
        } }] });
    const hi = h.el.querySelector('#pe-h'), di = h.el.querySelector('#pe-d');
    const info = h.el.querySelector('#pe-i'), simpan = h.el.querySelector('.modal-f .btn.primary');
    const jelaskan = () => {
      const v = Math.round(+hi.value), murah = v > 0 && v < normal, izin = murah && !SRB.isOwner();
      info.textContent = (murah ? 'Lebih murah ' + SRB.rp(normal - v) + '. ' : '') + (SRB.isOwner() ? (murah ? '' : 'Owner bebas mengubah harga.') : (murah ? 'Harus' : 'Harga di bawah normal harus') + ' disetujui Kepala Toko dulu, baru nota bisa dibayar.');
      info.toggleAttribute('data-izin', izin); simpan.textContent = izin ? 'Minta persetujuan' : 'Simpan';
    };
    hi.addEventListener('input', () => { const v = +hi.value; di.value = v > 0 ? Math.round((1 - v / normal) * 1000) / 10 : ''; jelaskan(); });
    di.addEventListener('input', () => { const v = +di.value; hi.value = Math.round(normal * (1 - Math.min(100, Math.max(0, v)) / 100)); jelaskan(); });
    jelaskan(); hi.focus(); hi.select();
  }

  const num = id => SRB.moneyValue($(id).value);
  const subtotal = () => cart.reduce((a, l) => a + Math.round(l.qty * SRB.unitPrice(l, SRB.P(l.pid))), 0);
  const hemat = () => cart.reduce((a, l) => { const p = SRB.P(l.pid); return a + Math.round(l.qty * uOf(l).harga) - Math.round(l.qty * SRB.unitPrice(l, p)); }, 0);
  function totals() {
    const sub = subtotal();
    const diskon = Math.min(num('diskon'), SRB.maxDiskon(sub)), ongkir = $('kirim').checked ? num('ongkir') : 0;
    return { sub, diskon, ongkir, total: sub - diskon + ongkir };
  }
  function renderCart() {
    terapkanJawaban(); if (typeof custNote === 'function' && custSel()) custNote();
    cart = cart.filter(l => { const p = SRB.P(l.pid); if (!p) return false; if (!l.unit) l.unit = p.satuan; const w = Array.isArray(p.warna) ? p.warna : []; return !!SRB.unitOf(p, l.unit) && (w.length ? w.includes(l.warna) : !l.warna); });
    cart.forEach(l => { const p = SRB.P(l.pid), u = uOf(l), max = maxFor(l); if (l.qty > max) l.qty = max; if (l.harga !== undefined && !(Number.isSafeInteger(l.harga) && l.harga >= SRB.minHargaUnit(p, u) && l.harga < u.harga)) delete l.harga; }); cart = cart.filter(l => l.qty > 0);
    const cc = cart.length + ' jenis'; if ($('cart-count').textContent !== cc) { $('cart-count').textContent = cc; SRB.pop($('cart-count')); }
    $('cart-items').innerHTML = cart.length ? cart.map((l, i) => {
      const p = SRB.P(l.pid), u = uOf(l), dus = u.dasar ? SRB.dusInfo(p) : '1 ' + u.satuan + ' = ' + SRB.num(u.isi) + ' ' + p.satuan, unit = SRB.unitPrice(l, p), cut = unit < u.harga;
      return '<div class="ci"><img class="ci-img" data-product-photo src="' + SRB.esc(SRB.img(p)) + '" alt="" width="56" height="56"><div class="ci-body"><div class="ci-top"><b>' + SRB.esc(p.nama) + (l.warna ? ' <span class="badge blue">Warna ' + SRB.esc(l.warna) + '</span>' : '') + '</b><button class="icon-btn" data-a="del" data-i="' + i + '" aria-label="Hapus barang" title="Hapus">' + SRB.icon('x', 16) + '</button></div><div class="sm-t mut ci-price">' + (cut ? '<s>' + SRB.rp(u.harga) + '</s> <b>' + SRB.rp(unit) + '</b>' : SRB.rp(u.harga)) + ' / ' + SRB.esc(u.satuan) + (dus ? ' · ' + SRB.esc(dus) : '') + (cut ? ' <span class="badge red">Diskon ' + (Math.round((1 - unit / u.harga) * 1000) / 10) + '%</span>' + izinBadge(l) : '') + '</div><div class="ci-stok"><div class="cart-stock sm-t" role="status">Stok tercatat: ' + SRB.esc(SRB.stokText(p)) + ' · Di keranjang: ' + SRB.num(l.qty) + ' ' + SRB.esc(u.satuan) + '<br>Tersedia: <b>' + SRB.esc(SRB.stokText(p, availableStock(p))) + '</b></div><button type="button" class="btn sm ghost" data-a="price" data-i="' + i + '">Ubah harga</button></div><div style="display:flex;justify-content:space-between;align-items:center"><div class="step"><button aria-label="Kurangi jumlah" data-a="dec" data-i="' + i + '" type="button">' + SRB.icon('minus', 14) + '</button><input type="number" min="' + (SRB.isDecimalName(u.satuan) ? '0.01' : '1') + '" step="' + (SRB.isDecimalName(u.satuan) ? 'any' : '1') + '" max="' + maxFor(l) + '" value="' + l.qty + '" data-i="' + i + '" aria-label="Jumlah ' + SRB.esc(u.satuan) + '"><button aria-label="Tambah jumlah" data-a="inc" data-i="' + i + '" type="button">' + SRB.icon('plus', 14) + '</button></div><b class="num ci-sum">' + SRB.rp(l.qty * unit) + '</b></div></div></div>';
    }).join('') : '<div class="empty">Keranjang masih kosong.<br>Pilih barang untuk mulai berbelanja.</div>';
    const els = $('cart-items').querySelectorAll('.ci');
    cart.forEach((l, i) => { // animasi: item baru meluncur masuk, qty/harga berubah "pop"
      const el = els[i]; if (!el) return;
      const k = keyOf(l);
      if (k === lastAdded) el.classList.add('ci-last');
      if (!(k in prevQty)) el.classList.add('new');
      else if (prevQty[k] !== l.qty) { SRB.pop(el.querySelector('.step input')); SRB.pop(el.querySelector('.ci-sum')); }
    });
    prevQty = {}; cart.forEach(l => { prevQty[keyOf(l)] = l.qty; });
    renderList();
    updateTotals();
  }
  function updateHint(t) {
    t = t || totals(); const h = [];
    if ($('pelanggan').value.trim()) h.push($('pelanggan').value.trim());
    if (t.diskon) h.push('Diskon ' + SRB.rp(t.diskon));
    if (t.ongkir) h.push('Ongkir ' + SRB.rp(t.ongkir));
    $('more-hint').textContent = h.join(' · ') || 'opsional';
  }
  /* Potongan harga: mode Rupiah (ketik nominal) atau Persen (dihitung dari subtotal, hasilnya selalu dibulatkan ke rupiah). */
  function applyPct() {
    const sub = subtotal(), raw = $('diskon-pct').value.replace(',', '.').replace(/[^0-9.]/g, '');
    let p = parseFloat(raw); if (!Number.isFinite(p) || p < 0) p = 0; if (p > 100) p = 100;
    let v = Math.round(sub * p / 100); const m = SRB.maxDiskon(sub);
    if (v > m) { v = m; if (sub) $('diskon-pct').value = String(Math.floor(m / sub * 10000) / 100).replace('.', ','); }
    $('diskon').value = SRB.moneyText(v); $('diskon-calc').textContent = p > 0 ? p.toLocaleString('id-ID') + '% dari ' + SRB.rp(sub) + ' = potongan ' + SRB.rp(v) : '';
  }
  function setDiskonMode(mode) {
    state.dmode = mode; document.querySelectorAll('#diskon-mode button').forEach(b => b.classList.toggle('on', b.dataset.dm === mode));
    $('diskon').hidden = mode === 'pct'; $('diskon-pct').hidden = mode !== 'pct'; $('diskon-label').textContent = mode === 'pct' ? 'Potongan (%)' : 'Potongan (Rp)';
    if (mode === 'pct') { const sub = subtotal(), v = num('diskon'); $('diskon-pct').value = sub && v ? String(Math.round(v / sub * 10000) / 100).replace('.', ',') : ''; applyPct(); } else $('diskon-calc').textContent = '';
    updateTotals();
  }
  $('diskon-mode').addEventListener('click', e => { const b = e.target.closest('[data-dm]'); if (b && b.dataset.dm !== state.dmode) setDiskonMode(b.dataset.dm); });
  $('diskon-pct').addEventListener('input', () => { applyPct(); updateTotals(); });
  function updateTotals() {
    if (state.dmode === 'pct') applyPct();
    const t = totals();
    if (num('diskon') > t.diskon) $('diskon').value = SRB.moneyText(t.diskon); // diskon yang tampil = diskon yang dipakai
    $('s-sub').textContent = SRB.rp(t.sub); $('s-ongkir').textContent = SRB.rp(t.ongkir); $('row-ongkir').classList.toggle('hide', !t.ongkir);
    const hm = hemat(); $('row-hemat').classList.toggle('hide', !hm); $('s-hemat').textContent = SRB.rp(hm);
    updateHint(t);
    const tt = SRB.rp(t.total); if ($('s-total').textContent !== tt) { $('s-total').textContent = tt; SRB.pop($('s-total')); }
    if (SRB.isOwner()) $('diskon-note').textContent = 'Owner: diskon maksimal sebesar subtotal.';
    else { const ds = diskonState(t); $('diskon-note').innerHTML = !t.diskon ? 'Potongan harga perlu persetujuan Kepala Toko.' : ds === 'ok' ? '<span class="badge green">Potongan disetujui Kepala Toko</span>' : ds === 'menunggu' ? '<span class="badge amber izin-wait">Menunggu persetujuan Kepala Toko…</span>' : (ds === 'berubah' ? 'Nominal/belanja berubah setelah disetujui. ' : ds === 'ditolak' ? 'Kepala Toko menolak potongan sebelumnya. ' : 'Potongan ini perlu persetujuan Kepala Toko. ') + '<button type="button" class="btn sm primary" data-izin-diskon>Minta persetujuan Kepala Toko</button>'; }
    /* HP: ringkasan pesanan di langkah pembayaran */
    const kr = (n, v, c) => '<div class="kr-b' + (c || '') + '"><span>' + n + '</span><b class="num">' + v + '</b></div>';
    $('kh-ringkas').innerHTML = '<h3>Ringkasan pesanan</h3>' + cart.map(l => { const p = SRB.P(l.pid); return p ? '<div class="kr-i"><img src="' + SRB.esc(SRB.img(p)) + '" alt=""><span><b>' + SRB.esc(p.nama) + '</b><small>' + SRB.num(l.qty) + ' ' + SRB.esc(uOf(l).satuan) + (l.warna ? ' · ' + SRB.esc(l.warna) : '') + '</small></span><b class="num">' + SRB.rp(l.qty * SRB.unitPrice(l, p)) + '</b></div>' : ''; }).join('') +
      kr('Subtotal', SRB.rp(t.sub)) + (t.diskon ? kr('Potongan', '−' + SRB.rp(t.diskon), ' pot') : '') + (t.ongkir ? kr('Ongkir', SRB.rp(t.ongkir)) : '');
    $('desktop-submit-slot').dataset.total = SRB.rp(t.total);
    syncFlow(t);
    renderPayDetail(true); validate();
  }

  /* Mobile: hanya satu tahap terlihat; semua input tetap berada pada DOM yang sama. */
  function saveDraft() {
    if (draftPaused) return;
    try {
      if (!cart.length) { localStorage.removeItem(draftKey); return; }
      localStorage.setItem(draftKey, JSON.stringify({v:1,t:Date.now(),cart,metode,state:Object.assign({},state,{konfirmasi:false}),step,fields:Object.fromEntries(['pelanggan','diskon','ongkir','alamat','radius','sales','po'].map(id => [id,$(id).value])),kirim:$('kirim').checked,faktur:faktur()}));
    } catch(e) { if (!draftWarning) { draftWarning = true; SRB.toast('Penyimpanan draf tidak tersedia. Jangan tutup halaman sebelum transaksi selesai.', 'err'); } }
  }
  function restoreDraft() {
    let o; try { o = JSON.parse(localStorage.getItem(draftKey)); } catch(e) { return; }
    if (!o || o.v !== 1 || !Array.isArray(o.cart) || !Number.isFinite(o.t) || Date.now()-o.t > 7*86400000) return;
    cart = o.cart.filter(l => l && typeof l.pid === 'string' && Number.isFinite(l.qty) && l.qty>0 && SRB.P(l.pid));
    metode = ['T','B','Q','BON'].includes(o.metode) ? o.metode : 'T';
    const raw = o.state || {};
    ['bayar','bonAwal'].forEach(k => { if (Number.isSafeInteger(raw[k]) && raw[k]>=0) state[k] = raw[k]; });
    if (typeof raw.custId === 'string' && SRB.customers().some(c => c.id === raw.custId)) state.custId = raw.custId;
    ['ref','bonTel','bonRef'].forEach(k => { if (typeof raw[k] === 'string') state[k] = raw[k]; });
    state.bonMetode = ['T','B','Q'].includes(raw.bonMetode) ? raw.bonMetode : 'T'; state.konfirmasi = false;
    state.bonTenor = ['bulan','1','2','3','4'].includes(String(raw.bonTenor)) ? String(raw.bonTenor) : 'bulan';
    ['pelanggan','diskon','ongkir','alamat','radius','sales','po'].forEach(id => { if (o.fields && typeof o.fields[id] === 'string') $(id).value = o.fields[id]; });
    ['diskon','ongkir'].forEach(id => SRB.formatMoneyInput($(id)));
    $('kirim').checked = !!o.kirim; $('kirim-box').classList.toggle('hide',!o.kirim); syncShip(); pandu.gambar();
    document.querySelectorAll('input[name="faktur"]').forEach(r => { r.checked = r.value === (o.faktur === 'pajak' ? 'pajak' : 'non'); });
    step = ['barang','keranjang','bayar'].includes(o.step) ? o.step : 'barang';
    document.querySelectorAll('#pay-m button').forEach(b => b.classList.toggle('on',b.dataset.m === metode));
  }
  function syncFlow(t) {
    t = t || totals();
    document.body.dataset.checkoutStep = step; document.body.dataset.tahap = tahap;
    $('mobile-step-title').textContent = {barang:'Pilih barang',keranjang:'Periksa keranjang',metode:'Metode bayar',bayar:'Bayar',bukti:'Bukti bayar'}[kini()];
    $('mobile-count').textContent = cart.length ? cart.length + ' jenis barang' : 'Pilih barang dahulu';
    $('mobile-total').textContent = SRB.rp(t.total);
    $('mobile-next').textContent = step === 'barang' ? 'Lihat keranjang' : 'Lanjut ke metode bayar';
    $('mobile-next').disabled = !cart.length || t.total<=0;
    $('mobile-back').hidden = step === 'barang';
    $('mobile-next').hidden = step === 'bayar';
    const slot = $('desktop-submit-slot');
    if ($('pay').parentElement !== slot) slot.appendChild($('pay'));

    saveDraft();
  }
  /* Di HP pembayaran dibagi per kartu: metode, bayar, lalu bukti. Di komputer semua kartu tampil berurutan. */
  const nonTunai = () => metode === 'B' || metode === 'Q';
  const kini = () => step === 'bayar' ? tahap : step;
  const terakhir = () => !mobile.matches || tahap === 'bukti' || (tahap === 'bayar' && !(nonTunai() && state.konfirmasi));
  function goTahap(t) {
    const dari = kini(); step = 'bayar'; tahap = t; syncFlow(); validate();
    if (SRB.motionStage) SRB.motionStage(dari, t);
    if (mobile.matches) { document.activeElement.blur(); window.scrollTo({top:0,behavior:'instant'}); $('mobile-step-title').focus({preventScroll:true}); }
  }
  const mundur = () => step === 'bayar' && tahap !== 'metode' ? goTahap(tahap === 'bukti' ? 'bayar' : 'metode') : goStep(step === 'bayar' ? 'keranjang' : 'barang');
  $('lanjut').onclick = () => goTahap(tahap === 'metode' ? 'bayar' : 'bukti');
  function goStep(next) {
    if (!cart.length && next !== 'barang') { SRB.toast('Tambahkan barang terlebih dahulu','err'); return; }
    if (next === 'bayar') { goTahap('metode'); return; }
    const previousStep = kini();
    step = next; syncFlow(); validate();
    if (SRB.motionStage) SRB.motionStage(previousStep, next);
    if (mobile.matches) { document.activeElement.blur(); window.scrollTo({top:0,behavior:'instant'}); $('mobile-step-title').focus({preventScroll:true}); }
  }
  $('mobile-next').onclick = () => goStep(step === 'barang' ? 'keranjang' : 'bayar');
  $('pay-back').onclick = mundur;
  $('mobile-back').onclick = mundur;
  $('to-list').onclick = () => { goStep('barang'); if (!mobile.matches) $('q').focus(); };
  const resized = () => { shown = Math.max(pageSize(),Math.min(shown,filtered().length)); renderList(); syncFlow(); validate(); };
  if (mobile.addEventListener) mobile.addEventListener('change',resized); else mobile.addListener(resized);
  const checkoutBar = document.querySelector('.mobile-checkout-bar');
  if (checkoutBar && window.ResizeObserver) {
    new ResizeObserver(() => {
      document.body.style.setProperty('--checkout-reserve', checkoutBar.offsetHeight + 'px');
    }).observe(checkoutBar);
  }
  if (window.visualViewport) {
    const viewportChanged = () => document.documentElement.style.setProperty('--keyboard-offset',Math.max(0,window.innerHeight - window.visualViewport.height - window.visualViewport.offsetTop)+'px');
    window.visualViewport.addEventListener('resize',viewportChanged); window.visualViewport.addEventListener('scroll',viewportChanged); viewportChanged();
  }
  document.addEventListener('input',e => { if (e.target.closest('.cart')) saveDraft(); });
  document.addEventListener('change',e => { if (e.target.closest('.cart')) saveDraft(); });
  window.addEventListener('pagehide',saveDraft);

  /* ---------- Ongkir ---------- */
  $('radius').innerHTML = st.ongkir.map((o, i) => '<option value="' + i + '">' + SRB.esc(o.label) + (o.tarif ? ' – ' + SRB.rp(o.tarif) : '') + '</option>').join('');
  function syncShip() { document.querySelectorAll('#ship-m button').forEach(b => b.classList.toggle('on', (b.dataset.ship === '1') === $('kirim').checked)); }
  $('ship-m').addEventListener('click', e => { const b = e.target.closest('[data-ship]'); if (!b) return; $('kirim').checked = b.dataset.ship === '1'; $('kirim').dispatchEvent(new Event('change')); });
  const faktur = () => (document.querySelector('input[name="faktur"]:checked') || {}).value || 'non';
  (function fillSales() { const db = SRB.db.get(), seen = new Set(); db.users.forEach(u => seen.add(u.nama)); db.tx.slice(-300).forEach(t => { if (t.sales) seen.add(t.sales); }); $('sales-list').innerHTML = [...seen].filter(Boolean).map(n => '<option value="' + SRB.esc(n) + '">').join(''); })();
  $('kirim').addEventListener('change', () => {
    syncShip();
    $('kirim-box').classList.toggle('hide', !$('kirim').checked); fillCustomerAddress();
    if ($('kirim').checked && !num('ongkir')) { $('radius').value = '1'; $('ongkir').value = SRB.moneyText(st.ongkir[1] ? st.ongkir[1].tarif : 0); }
    updateTotals();
  });
  /* Pelanggan: saran nama dari daftar, alamat dan HP terisi otomatis, nama kembar ditolak. */
  const custKey = SRB.custKey;
  const custSel = () => state.custId ? SRB.customers().find(c => c.id === state.custId) || null : null;
  const custMatch = () => { const k = custKey($('pelanggan').value); return k && k !== 'umum' ? SRB.customers().find(c => custKey(c.nama) === k) || null : null; };
  const katBadge = c => { const kr = SRB.bonCredit(c); return '<span class="kat kat-' + kr.k + '">' + (kr.baru ? 'Baru' : kr.k + ' · ' + kr.score) + '</span>'; };
  function showSuggest() {
    const k = custKey($('pelanggan').value), box = $('cust-suggest'); if (!k || k === 'umum') { box.hidden = true; return; }
    const list = SRB.customers().filter(c => custKey(c.nama).includes(k)).sort((a, b) => (custKey(b.nama).startsWith(k) - custKey(a.nama).startsWith(k)) || a.nama.localeCompare(b.nama, 'id')).slice(0, 6);
    if (!list.length) { box.hidden = true; return; }
    box.innerHTML = list.map(c => '<button type="button" data-cid="' + SRB.esc(c.id) + '"><span class="cs-main"><b>' + SRB.esc(c.nama) + '</b><small>' + SRB.esc([c.telepon, c.alamat].filter(Boolean).join(' · ') || 'HP / alamat belum diisi') + '</small></span>' + katBadge(c) + '</button>').join(''); box.hidden = false;
  }
  function fillCustomerAddress() { const c = custSel(); if (c && c.alamat && $('kirim').checked && !$('alamat').value.trim()) $('alamat').value = c.alamat; pandu.gambar(); }
  function pickCustomer(c) {
    state.custId = c.id; $('pelanggan').value = c.nama;
    if (c.telepon) { state.bonTel = c.telepon; if ($('bon-tel')) $('bon-tel').value = c.telepon; }
    fillCustomerAddress(); $('cust-suggest').hidden = true; updateHint(); validate(); saveDraft();
  }
  // Izin BON: pelanggan dengan riwayat bayar jelek hanya bisa BON setelah Kepala Toko memberi kesempatan
  const me = () => (SRB.session() || {}).username;
  const izinBon = c => c && SRB.izinList().filter(z => z.jenis === 'bon' && z.cid === c.id && z.kasir === me()).sort((a, b) => b.t - a.t)[0];
  function bonState(c) {
    if (!c || SRB.isOwner()) return 'ok'; const kr = SRB.bonCredit(c); if (kr.layak || kr.kesempatan) return 'ok';
    const z = izinBon(c); return z && z.status === 'menunggu' ? 'menunggu' : z && z.status === 'ditolak' ? 'ditolak' : 'belum';
  }
  function mintaIzinBon() {
    const c = custSel(); if (!c) return;
    try { SRB.mintaIzinHarga({ jenis: 'bon', cid: c.id, alasan: 'Pelanggan minta BON' }); SRB.toast('Permintaan izin BON untuk ' + c.nama + ' terkirim ke Kepala Toko.', 'ok'); }
    catch (e) { SRB.toast(e.message, 'err'); }
    custNote(); validate();
  }
  function custNote() {
    const n = $('cust-note'), name = $('pelanggan').value.trim(), sel = custSel(); n.className = 'cust-note';
    if (!name || custKey(name) === 'umum') { n.textContent = ''; return; }
    if (sel) { const kr = SRB.bonCredit(sel); n.classList.add(kr.layak || kr.kesempatan ? 'ok' : 'err'); n.textContent = 'Pelanggan terdaftar' + (sel.telepon ? ' · HP ' + sel.telepon : '') + (sel.alamat ? ' · ' + sel.alamat : '') + ' · ' + (kr.baru ? 'belum ada riwayat BON' : 'Kategori ' + kr.k + ' (skor ' + kr.score + ')' + (kr.layak ? '' : kr.kesempatan ? ' · skor jelek, ada 1 kesempatan BON dari owner' : ' · TIDAK LAYAK BON')); }
    else if (custMatch()) { n.classList.add('err'); n.textContent = 'Nama sudah terdaftar. Pilih dari daftar, atau beri pembeda pada nama (mis. tambahkan nama jalan atau toko).'; }
    else if (!$('cust-suggest').hidden) n.textContent = 'Pilih pelanggan dari daftar di bawah, atau lanjut mengetik untuk pelanggan baru.';
    else n.textContent = 'Pelanggan baru, otomatis masuk daftar pelanggan setelah transaksi.';
    if (sel) { const bs = bonState(sel); if (bs !== 'ok') { n.appendChild(document.createElement('br')); const w = document.createElement('span'); w.className = 'izin-bon';
        if (bs === 'menunggu') w.innerHTML = '<span class="badge amber izin-wait">Menunggu izin BON dari Kepala Toko…</span>';
        else { w.innerHTML = (bs === 'ditolak' ? '<span class="badge red">Kepala Toko menolak izin BON.</span> ' : '') + '<button type="button" class="btn sm" data-izin-bon>Minta izin BON ke Kepala Toko</button>'; }
        n.appendChild(w); } }
  }
  $('pelanggan').addEventListener('input', () => { const sel = custSel(); if (sel && custKey(sel.nama) !== custKey($('pelanggan').value)) state.custId = ''; showSuggest(); updateHint(); validate(); });
  $('pelanggan').addEventListener('blur', () => setTimeout(() => { $('cust-suggest').hidden = true; }, 200));
  $('cust-suggest').addEventListener('click', e => { const b = e.target.closest('[data-cid]'); if (b) { const c = SRB.customers().find(x => x.id === b.dataset.cid); if (c) pickCustomer(c); } });
  $('radius').addEventListener('change', () => { $('ongkir').value = SRB.moneyText(st.ongkir[+$('radius').value].tarif); updateTotals(); });
  $('diskon').addEventListener('input', () => { // batas diskon: kasir maks. 10% dari subtotal, owner maks. sebesar subtotal
    const m = SRB.maxDiskon(subtotal());
    if (num('diskon') > m) { $('diskon').value = SRB.moneyText(m); SRB.toast('Potongan tidak boleh melebihi subtotal', 'err'); }
  });
  ['diskon', 'ongkir'].forEach(id => $(id).addEventListener('input', updateTotals));

  /* ---------- Pembayaran ---------- */
  $('pay-m').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; pilihMetode(b.dataset.m); });
  function pilihMetode(m) { metode = m; state.konfirmasi = false; state.nanti = false; state.ref = ''; bukti = ''; document.querySelectorAll('#pay-m button').forEach(x => x.classList.toggle('on', x.dataset.m === m)); renderPayDetail(); syncFlow(); validate(); }
  function qrSvg() { // gambar QR contoh (bukan QRIS sungguhan)
    let s = '<svg class="qr" viewBox="0 0 29 29" shape-rendering="crispEdges"><rect width="29" height="29" fill="#fff"/>', r = 7;
    const fin = (x, y) => '<rect x="' + x + '" y="' + y + '" width="7" height="7" fill="#000"/><rect x="' + (x + 1) + '" y="' + (y + 1) + '" width="5" height="5" fill="#fff"/><rect x="' + (x + 2) + '" y="' + (y + 2) + '" width="3" height="3" fill="#000"/>';
    s += fin(1, 1) + fin(21, 1) + fin(1, 21);
    for (let y = 0; y < 29; y++) for (let x = 0; x < 29; x++) { if ((x < 9 && y < 9) || (x > 19 && y < 9) || (x < 9 && y > 19)) continue; r = (r * 1103515245 + 12345) & 0x7fffffff; if ((r >> 16) % 2) s += '<rect x="' + x + '" y="' + y + '" width="1" height="1"/>'; }
    return s + '</svg>';
  }
  function renderPayDetail(soft) {
    const box = $('pay-detail'), t = totals();
    document.body.dataset.paymentMethod = metode;
    const customer = $('customer-options');
    if (metode === 'BON') { if (customer.nextElementSibling !== box) box.before(customer); customer.open = true; } else { const d = $('kt-data'); if (customer.parentElement !== d) d.querySelector('h3').after(customer); if (!soft) customer.open = false; }
    if (metode === 'T') {
      if (soft && $('bayar')) { renderQuick(); updateKembali(); return; }
      box.innerHTML = '<section class="kt kt-bayar"><h3>Bayar tunai</h3><div class="pay-cash"><label class="f">Uang diterima (Rp)<input id="bayar" type="number" min="0" step="500" value="' + (state.bayar ? SRB.moneyText(state.bayar) : '') + '" placeholder="0"></label><div class="kb"><span>Kembalian</span><b class="num" id="kembali">Rp 0</b></div></div><div class="quick" id="quick"></div><label class="qr-cek"><input type="checkbox" id="nanti"' + (state.nanti ? ' checked' : '') + '><span><b>Bayar nanti</b><small>Nota disimpan, menunggu pembayaran</small></span></label></section>';
      const tunda = () => { state.nanti = $('nanti').checked; box.querySelector('.pay-cash').hidden = $('quick').hidden = state.nanti; };
      tunda(); $('nanti').addEventListener('change', () => { tunda(); validate(); });
      SRB.moneyField($('bayar'));
      $('bayar').addEventListener('input', e => { state.bayar = SRB.moneyValue(e.target.value); updateKembali(); validate(); });
      $('quick').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (!b) return; state.bayar = +b.dataset.q; $('bayar').value = SRB.moneyText(state.bayar); SRB.formatMoneyInput($('bayar')); updateKembali(); validate(); });
      renderQuick(); updateKembali();
    } else if (metode === 'BON') {
      if (soft && $('bon-awal')) { $('bon-sisa').textContent = SRB.rp(t.total - state.bonAwal); return; }
      $('more-opt').open = true;
      box.innerHTML = '<section class="kt kt-bayar"><h3>Bayar nanti (BON)</h3><div class="note bon-rule">Maksimal 4 pembayaran. Jatuh tempo: <b id="bon-due">' + SRB.fmtDate(SRB.bonDue(Date.now(), state.bonTenor === 'bulan' ? 0 : +state.bonTenor)) + '</b>. Pembayaran ke-4 wajib lunas.</div><label class="f">Tenor (jangka waktu BON)<select id="bon-tenor" aria-label="Tenor BON">' + [['bulan', '1 bulan (tanggal yang sama bulan depan)'], ['1', '1 minggu'], ['2', '2 minggu'], ['3', '3 minggu'], ['4', '4 minggu']].map(o => '<option value="' + o[0] + '"' + (String(state.bonTenor) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></label><label class="f">Nomor HP pelanggan (wajib)<input id="bon-tel" type="tel" required autocomplete="tel-national" placeholder="0812 3456 7890" maxlength="25" value="' + SRB.esc(state.bonTel) + '"></label><label class="f">Pembayaran awal (Rp, boleh 0)<input id="bon-awal" type="number" min="0" step="1" value="' + SRB.moneyText(state.bonAwal) + '"></label><label class="f" id="bon-method-field">Metode pembayaran awal<select id="bon-metode" aria-label="Metode pembayaran awal"><option value="T">Tunai</option><option value="B">Transfer</option><option value="Q">QRIS</option></select></label><label class="f" id="bon-ref-field">Referensi transfer / QRIS (wajib)<input id="bon-ref" value="' + SRB.esc(state.bonRef) + '"></label><div class="row"><span>Sisa BON</span><b id="bon-sisa">' + SRB.rp(t.total - state.bonAwal) + '</b></div></section>';
      SRB.moneyField($('bon-awal'));
      $('bon-metode').value = state.bonMetode;
      ['bon-tel','bon-awal','bon-metode','bon-ref','bon-tenor'].forEach(id => $(id).addEventListener('input', () => { state.bonTenor = $('bon-tenor').value; $('bon-due').textContent = SRB.fmtDate(SRB.bonDue(Date.now(), state.bonTenor === 'bulan' ? 0 : +state.bonTenor)); state.bonTel = $('bon-tel').value; state.bonAwal = SRB.moneyValue($('bon-awal').value); state.bonMetode = $('bon-metode').value; state.bonRef = $('bon-ref').value; $('bon-sisa').textContent = SRB.rp(totals().total - state.bonAwal); validate(); }));
    } else if (!soft) {
      const b = st.bank;
      box.innerHTML = '<section class="kt kt-bayar"><h3>' + (metode === 'B' ? 'Bayar transfer' : 'Bayar QRIS') + '</h3>' + (metode === 'B' ? '<div class="note">Transfer ke <b>' + SRB.esc(b.nama) + ' ' + SRB.esc(b.rek) + '</b><br>a.n. ' + SRB.esc(b.an) + '</div>' : (SRB.settings().qris ? '<div style="display:flex;gap:12px;align-items:center"><img class="qr-img" id="qr-img" src="' + SRB.esc(SRB.settings().qris) + '" alt="QRIS toko"><div class="sm-t mut">Tunjukkan QRIS ke pelanggan. Ketuk gambar untuk memperbesar.</div></div>' : '<div style="display:flex;gap:12px;align-items:center">' + qrSvg() + '<div class="sm-t mut">Gambar ini hanya contoh. Unggah QRIS toko di Pengaturan › Nota &amp; Pembayaran.</div></div>')) +
        '<div class="kt-status" role="radiogroup" aria-label="Status pembayaran">' +
        '<label class="qr-cek"><input type="radio" name="status-bayar" id="konf"' + (state.konfirmasi ? ' checked' : '') + '><span><b>Sudah dibayar</b><small>Dana sudah saya cek di ' + (metode === 'B' ? 'rekening toko' : 'aplikasi QRIS') + '</small></span></label>' +
        '<label class="qr-cek"><input type="radio" name="status-bayar" id="nanti"' + (state.nanti ? ' checked' : '') + '><span><b>Bayar nanti</b><small>Nota disimpan, menunggu pembayaran</small></span></label></div></section>' +
        '<section class="kt kt-bukti" id="kt-bukti"' + (state.konfirmasi ? '' : ' hidden') + '><h3>Bukti bayar</h3><div class="qr-bukti" id="qr-bukti"></div>' +
        '<label class="f qr-ref" id="qr-ref">Nama pengirim<input id="ref" maxlength="80" autocomplete="off" value="' + SRB.esc(state.ref) + '" placeholder="atau 4 angka akhir"></label></section>';
      gambarBukti();
      const qi = $('qr-img'); if (qi) qi.addEventListener('click', () => SRB.modal({ title: 'QRIS ' + st.toko.nama, body: '<div style="text-align:center"><img data-product-photo src="' + SRB.esc(SRB.settings().qris) + '" alt="QRIS toko" style="max-width:100%;max-height:68vh"></div>' }));
      $('ref').addEventListener('input', e => { state.ref = e.target.value; validate(); });
const status = () => { state.konfirmasi = $('konf').checked; state.nanti = $('nanti').checked; $('kt-bukti').hidden = !state.konfirmasi; if (state.konfirmasi && !state.ref && !mobile.matches) $('ref').focus({ preventScroll: true }); validate(); };
      $('konf').addEventListener('change', status); $('nanti').addEventListener('change', status);
    }
  }
  /* Foto bukti transfer / QRIS: difoto atau diunggah, diperkecil di perangkat, lalu ikut tersimpan bersama nota. */
  let bukti = '';
  function gambarBukti() {
    const z = $('qr-bukti'); if (!z) return;
    z.innerHTML = (bukti ? '<img src="' + bukti + '" alt="Foto bukti pembayaran"><span class="qr-ada"><b>Bukti terpasang</b><button type="button" data-hapus data-no-icon data-no-save-fx>Lepas</button></span>'
      : '<span class="qr-judul">Foto bukti <small>opsional</small></span>') +
      (bukti ? '' : '<label class="btn sm" data-no-icon>' + SRB.icon('camera', 18) + '<span>Foto</span><input type="file" accept="image/*" capture="environment" aria-label="Foto bukti pembayaran"></label>') +
      '<label class="btn sm" data-no-icon>' + SRB.icon('upload', 18) + '<span>' + (bukti ? 'Ganti' : 'Unggah') + '</span><input type="file" accept="image/*" aria-label="Unggah bukti pembayaran"></label>';
  }
  $('pay-detail').addEventListener('change', async e => {
    if (e.target.type !== 'file') return; const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      let q = 0.7, d = await SRB.resizeImage(f, 1000, q);
      while (d.length > 210000 && q > 0.3) { q -= 0.15; d = await SRB.resizeImage(f, 800, q); }
      if (d.length > 210000) throw new Error('besar');
      bukti = d; gambarBukti();
    } catch (_) { SRB.toast('Foto tidak bisa dipakai, coba foto lain.', 'err'); }
  });
  $('pay-detail').addEventListener('click', e => {
    if (e.target.closest('[data-hapus]')) { bukti = ''; gambarBukti(); return; }
    if (e.target.matches('.qr-bukti > img')) SRB.modal({ title: 'Bukti pembayaran', body: '<div style="text-align:center"><img src="' + bukti + '" alt="Bukti pembayaran" style="max-width:100%;max-height:68vh"></div>' });
  });
  function renderQuick() { // tombol cepat uang diterima: uang pas + pecahan di atas total
    const t = totals(), q = $('quick'); if (!q) return;
    const opts = [t.total, 50000, 100000, 200000, 500000, 1000000].filter((v, i, a) => v >= t.total && v > 0 && a.indexOf(v) === i).slice(0, 4);
    q.innerHTML = opts.map((v, i) => '<button type="button" class="btn sm" data-q="' + v + '">' + (i === 0 ? 'Uang pas' : SRB.rp(v)) + '</button>').join('');
  }
  function updateKembali() { const t = totals(), k = $('kembali'); if (!k) return; const sel = state.bayar - t.total; k.textContent = SRB.rp(Math.max(0, sel)); k.style.color = state.bayar && sel < 0 ? 'var(--red)' : ''; if (state.bayar && sel < 0) k.textContent = 'Kurang ' + SRB.rp(-sel); }
  function validate() {
    const t = totals(); if ($('bon-tel')) SRB.validatePhoneField($('bon-tel')); let reason = !cart.length ? 'Tambahkan barang terlebih dahulu.' : t.total<=0 ? 'Total belanja harus lebih dari Rp 0.' : '';
    if (!reason && cart.some(l => izinState(l) === 'menunggu')) reason = 'Menunggu Kepala Toko menyetujui harga yang diubah. Tombol simpan terbuka otomatis setelah disetujui.';
    if (!reason) { const ds = diskonState(t); if (ds === 'menunggu') reason = 'Menunggu Kepala Toko menyetujui potongan harga.'; else if (ds !== 'ok') reason = 'Potongan ' + SRB.rp(t.diskon) + ' belum disetujui Kepala Toko. Tekan "Minta persetujuan Kepala Toko" di bawah potongan.'; }
    if (!reason && custMatch() && !state.custId) reason = 'Nama pelanggan sudah terdaftar. Pilih dari daftar, atau beri pembeda pada nama.';
    if (!reason && metode === 'BON' && custSel()) { const kr = SRB.bonCredit(custSel()); if (!kr.layak && !kr.kesempatan && !SRB.isOwner()) reason = 'Pelanggan kategori ' + kr.k + ' tidak layak BON. ' + (bonState(custSel()) === 'menunggu' ? 'Menunggu izin Kepala Toko…' : 'Minta izin BON ke Kepala Toko dahulu.'); }
    if (!reason && metode === 'T' && !state.nanti) reason = !Number.isSafeInteger(state.bayar) ? 'Masukkan nominal uang dalam rupiah bulat.' : state.bayar<t.total ? 'Uang diterima masih kurang ' + SRB.rp(t.total-state.bayar) + '.' : '';
    if (!reason && metode === 'BON') reason = !$('pelanggan').value.trim() || $('pelanggan').value.trim().toLowerCase()==='umum' ? 'Isi nama pelanggan untuk BON.' : !SRB.phoneCheck(state.bonTel, { required: true, mobileOnly: true }).valid ? SRB.phoneCheck(state.bonTel, { required: true, mobileOnly: true }).error : !Number.isSafeInteger(state.bonAwal) || state.bonAwal<0 || state.bonAwal>=t.total ? 'Pembayaran awal harus Rp 0 atau kurang dari total belanja.' : state.bonAwal>0 && state.bonMetode!=='T' && state.bonRef.trim().length<4 ? 'Isi referensi pembayaran awal (minimal 4 karakter).' : '';
    if (!reason && nonTunai() && !state.konfirmasi && !state.nanti) reason = 'Pilih "Sudah dibayar" atau "Bayar nanti".';
    if (!reason && nonTunai() && state.konfirmasi && terakhir() && state.ref.trim().length<4) reason = 'Isi nama pengirim atau 4 angka akhir (minimal 4 karakter).';
    if (!reason && (!Number.isSafeInteger(t.diskon) || !Number.isSafeInteger(t.ongkir))) reason = 'Periksa nominal diskon dan ongkir.';
    let ok = !reason;
    if (metode === 'BON') ok = ok && $('pelanggan').value.trim() && SRB.phoneCheck(state.bonTel, { required: true, mobileOnly: true }).valid && Number.isSafeInteger(state.bonAwal) && state.bonAwal >= 0 && state.bonAwal < t.total && (!state.bonAwal || state.bonMetode === 'T' || state.bonRef.trim().length >= 4);
    else if (metode === 'T') ok = ok && (state.nanti || state.bayar >= t.total); else ok = ok && (state.nanti || state.konfirmasi && state.ref.trim().length >= 4);
    if ($('bon-method-field')) { $('bon-method-field').hidden = !(state.bonAwal > 0); $('bon-ref-field').hidden = !(state.bonAwal > 0 && state.bonMetode !== 'T'); }
    custNote();
    $('customer-label').textContent = metode === 'BON' ? 'Nama pelanggan (wajib untuk BON)' : 'Nama pelanggan (opsional)';
    $('pelanggan').required = metode === 'BON';
    $('payment-help').textContent = reason || (metode !== 'BON' && state.nanti ? (metode === 'T' ? 'Saat pelanggan membayar, buka lonceng lalu terima uangnya.' : 'Ditandai lunas oleh Kepala Toko setelah uangnya masuk.') : 'Sudah sesuai. Periksa kembali sebelum menyimpan.');
    $('payment-help').classList.toggle('needs-input',!!reason);
    $('pay').disabled = !ok; $('pay').textContent = metode === 'BON' ? 'Simpan BON' : metode !== 'BON' && state.nanti ? 'Simpan, bayar nanti' : 'Simpan Pembayaran';
    const akhir = terakhir(), kembar = !!custMatch() && !state.custId;
    $('pay').hidden = !akhir; $('lanjut').hidden = akhir; $('lanjut').textContent = tahap === 'metode' ? 'Lanjut bayar' : 'Lanjut ke bukti bayar';
    $('lanjut').disabled = !cart.length || t.total <= 0 || (tahap === 'metode' && metode !== 'BON' && kembar);
    $('payment-help').hidden = !akhir && !$('lanjut').disabled;
  }

  /* ---------- Simpan transaksi ---------- */
  $('pay').addEventListener('click', () => {
    if (draftPaused || !cart.length) return;
    validate(); if ($('pay').disabled) return;
    if ($('kirim').checked) pandu.rapikan();
    const t = totals();
    draftPaused = true; $('pay').disabled = true;
    try {
      const tx = SRB.checkout({ items: cart.map(l => ({ pid: l.pid, qty: l.qty, harga: l.harga, unit: l.unit, warna: l.warna || undefined, izin: l.izin || undefined })), izinDiskon: state.izinDiskon || undefined, sales: $('sales').value, faktur: faktur(), po: $('po').value, pelanggan: $('pelanggan').value, pelangganId: state.custId || undefined, diskon: t.diskon, ongkir: t.ongkir, alamat: $('alamat').value, metode, bayar: metode === 'BON' ? state.bonAwal : state.nanti ? 0 : state.bayar, nanti: metode === 'T' && state.nanti || undefined, telepon: state.bonTel, tenor: metode === 'BON' ? state.bonTenor : undefined, bonMetode: state.bonMetode, ref: metode === 'BON' ? state.bonRef : state.ref, konfirmasi: state.konfirmasi, bukti: nonTunai() && state.konfirmasi && bukti || undefined });
      if (tx.metode === 'BON') SRB.toast('BON tersimpan. Kelola cicilan dan kwitansi di menu BON Pelanggan.', 'ok');
      // The result dialog carries pending status; avoid a second overlapping notice.
      resetForm(); draftPaused = false; try { localStorage.removeItem(draftKey); } catch (_) {} renderList();
      if (st.nota.autoCetak) SRB.printNota(tx);
      const usai = SRB.modal({ title: tx.metode === 'BON' ? 'BON tersimpan · Belum lunas' : tx.lunas === false ? 'Menunggu pembayaran' : 'Pembayaran tersimpan', body: '<div style="display:flex;flex-direction:column;gap:8px">' + (tx.lunas === false ? '<div class="note warn"><b>BELUM LUNAS</b>' + (tx.metode === 'BON' ? '' : (tx.metode === 'T' ? '<br>Saat pelanggan membayar, buka lonceng lalu terima uangnya.' : '<br>Ditandai lunas oleh Kepala Toko setelah uangnya masuk.')) + '</div>' : '<div class="ok-check"><svg viewBox="0 0 52 52" aria-hidden="true"><circle class="ok-c" cx="26" cy="26" r="24" pathLength="100"/><path class="ok-t" d="M15 27l8 8 15-17" pathLength="100"/></svg></div>') + '<div class="kv" style="display:flex;justify-content:space-between"><span class="mut">No. Nota</span><b>' + SRB.esc(tx.no) + '</b></div><div style="display:flex;justify-content:space-between"><span class="mut">Total</span><b class="num">' + SRB.rp(tx.total) + '</b></div><div style="display:flex;justify-content:space-between"><span class="mut">Pembayaran</span><b>' + SRB.metodeLabel(tx.metode) + '</b></div>' + (tx.metode === 'T' && tx.lunas !== false ? '<div style="display:flex;justify-content:space-between;font-size:18px"><span>Kembalian</span><b class="num">' + SRB.rp(tx.bayar - tx.total) + '</b></div>' : '') + '<div class="note">' + (tx.lunas === false && tx.metode !== 'BON' ? '' : SRB.esc(SRB.paymentDescription(tx)) + '<br>') + 'Stok barang sudah otomatis berkurang.</div></div>', actions: [{ label: SRB.icon('printer', 16) + ' Cetak Nota', cls: 'primary', close: false, onClick() { SRB.printNota(tx); } }, { label: 'Selesai', cls: 'ghost', onClick() { if (!mobile.matches) $('q').focus(); } }] });
      usai.el.classList.add('kasir-usai');
    } catch (e) { draftPaused = false; SRB.toast(e.message, 'err'); renderList(); renderCart(); }
  });
  function resetForm() {
    step = 'barang'; tahap = 'metode'; state.nanti = false;
    cart = []; removing.clear(); bukti = ''; state.bayar = 0; state.konfirmasi = false; state.ref = ''; state.bonAwal = 0; state.bonTel = ''; state.bonRef = ''; state.bonMetode = 'T'; state.bonTenor = 'bulan'; state.custId = ''; state.izinDiskon = '';
    $('pelanggan').value = ''; $('cust-suggest').hidden = true; $('diskon').value = 0; $('diskon-pct').value = ''; if (state.dmode === 'pct') setDiskonMode('rp'); $('kirim').checked = false; $('kirim-box').classList.add('hide'); $('ongkir').value = 0; $('alamat').value = ''; pandu.gambar(); $('sales').value = ''; $('po').value = ''; syncShip();
    document.querySelectorAll('input[name="faktur"]').forEach(r => { r.checked = r.value === 'non'; });
    renderPayDetail(); renderCart();
  }

  /* ---------- Pintasan keyboard ---------- */
  document.addEventListener('keydown', e => {
    if (document.querySelector('.overlay')) return; // ada dialog terbuka
    const tag = (e.target.tagName || '').toLowerCase(), typing = tag === 'input' || tag === 'textarea' || tag === 'select';
    if (e.key === '/' && !typing) { e.preventDefault(); $('q').focus(); $('q').select(); }
    else if (e.key === 'F2') { e.preventDefault(); const b = $('bayar'); if (b) { b.focus(); b.select(); } else $('pay').focus(); }
    else if (e.key === 'Escape' && e.target === $('q') && $('q').value) { $('q').value = ''; q = ''; shown = pageSize(); if (hasil) tutupHasil(); else renderList(); }
  });
  $('pay-detail').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'bayar' && !$('pay').disabled) { e.preventDefault(); $('pay').click(); } });

  // Stok diperbarui real-time (mis. ada stok masuk dari tab lain)
  window.addEventListener('srb:update', () => { renderChips(); renderList(); renderCart(); });
  restoreDraft(); renderList(); renderCart(); renderPayDetail(); validate(); syncFlow(); if (!mobile.matches) $('q').focus({preventScroll:true});
})();
