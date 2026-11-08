/* TB SRB - kasir.js : halaman Kasir (sell out otomatis) */
(function () {
  'use strict';
  if (!SRB.ok) return;
  const $ = id => document.getElementById(id);
  const st = SRB.settings();
  const modeKey = 'tbsrb.addMode.' + (SRB.session() || {}).username;
  try { $('add-mode').value = localStorage.getItem(modeKey) === 'stay' ? 'stay' : 'cart'; } catch (_) {}
  $('add-mode').addEventListener('change', () => { try { localStorage.setItem(modeKey, $('add-mode').value); } catch (_) {} });
  const mobile = window.matchMedia('(max-width:1100px)');
  const pageSize = () => mobile.matches ? 12 : 48;
  let step = 'barang', draftPaused = false, draftWarning = false;
  const draftKey = 'tbsrb.cartDraft.v1.' + (SRB.session() || {}).username;
  let cart = [];            // [{pid, qty}]
  let cat = 'all', q = '', shown = pageSize(), metode = 'T';
  const state = { bayar: 0, konfirmasi: false, ref: '', bonAwal: 0, bonTel: '', bonMetode: 'T', bonRef: '' };
  let prevQty = {};         // qty tiap barang di keranjang pada render sebelumnya (untuk animasi)
  const removing = new Set(); // barang yang sedang dianimasikan keluar dari keranjang

  // Stok tersedia mengurangi jumlah yang sedang dipilih, tanpa membukukan penjualan dua kali.
  function selectedQty(pid) { const line = cart.find(l => l.pid === pid); return line ? line.qty : 0; }
  function availableStock(p) { return SRB.round2(Math.max(0, p.stok - selectedQty(p.id))); }

  /* Kartu hover pada barang: detail lengkap tanpa membuka katalog */
  SRB.hc.register('pcard', el => {
    const p = SRB.P(el.dataset.id); if (!p) return '';
    const dus = SRB.dusInfo(p), inCart = cart.find(l => l.pid === p.id), remaining = availableStock(p);
    return '<div class="hc-pc"><img data-product-photo src="' + SRB.esc(SRB.img(p)) + '" alt=""><div style="min-width:0"><div class="hc-t">' + SRB.esc(p.nama) + '</div><div class="hc-s">' + SRB.esc(SRB.productSpec(p)) + '</div></div></div>' +
      '<div class="hc-r"><span>Harga</span><b class="num">' + SRB.rp(p.harga_jual) + ' / ' + SRB.esc(p.satuan) + '</b></div>' +
      (dus ? '<div class="hc-r"><span>Kemasan</span><b>' + SRB.esc(dus) + '</b></div>' : '') +
      '<div class="hc-r"><span>Sisa stok tersedia</span>' + (remaining <= 0 ? '<b style="color:var(--red)">Habis</b>' : '<b class="num"' + (remaining <= p.min ? ' style="color:var(--amber)"' : '') + '>' + SRB.num(remaining) + ' ' + SRB.esc(p.satuan) + (remaining <= p.min ? ' (menipis)' : '') + '</b>') + '</div>' +
      '<div class="hc-r"><span>Kategori</span><b>' + SRB.esc(p.kategori) + '</b></div><div class="hc-r"><span>Lokasi rak</span><b>' + SRB.esc(p.rak || '-') + '</b></div>' +
      '<div class="hc-s" style="margin-top:6px">Kode: ' + SRB.esc(p.sku) + (inCart ? ' · di keranjang: ' + SRB.num(inCart.qty) : '') + '</div>';
  }, { delay: 450 });

  /* ---------- Daftar barang ---------- */
  function renderChips() {
    if (cat !== 'all' && !SRB.KATEGORI.includes(cat)) cat = 'all';
    $('cat-chips').innerHTML = ['all'].concat(SRB.KATEGORI).map(k => '<button type="button" class="chip' + (k === cat ? ' on selected-category' : '') + '" data-k="' + SRB.esc(k) + '">' + (k === 'all' ? 'Semua' : SRB.esc(k)) + '</button>').join('');
  }
  renderChips();
  $('cat-chips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; cat = b.dataset.k; shown = pageSize(); document.querySelectorAll('#cat-chips .chip').forEach(c => c.classList.toggle('on', c === b)); renderList(); });
  $('all-categories').addEventListener('click', () => {
    const body = document.createElement('div'); body.className = 'category-dialog';
    body.innerHTML = ['all'].concat(SRB.KATEGORI).map(k => '<button type="button" class="btn" data-category="' + SRB.esc(k) + '">' + SRB.esc(k === 'all' ? 'Semua barang' : k) + '</button>').join('');
    const dialog = SRB.modal({ title: 'Pilih kategori barang', body, actions: [{label:'Tutup',cls:'ghost'}] });
    body.onclick = e => { const b = e.target.closest('[data-category]'); if (!b) return; cat = b.dataset.category; shown = pageSize(); renderChips(); renderList(); dialog.close(); };
  });
  $('q').addEventListener('input', e => { q = e.target.value; shown = pageSize(); renderList(); });
  $('q').addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    const s = q.trim().toLowerCase(), p = SRB.db.get().products.find(x => x.aktif !== false && x.sku.toLowerCase() === s);
    if (p) { addToCart(p.id); $('q').value = ''; q = ''; renderList(); }
  });
  $('more').addEventListener('click', () => { shown += pageSize(); renderList(); });
  function filtered() {
    const tk = SRB.tokens(q);   // pencarian multi-kata: semua kata harus ada, urutan bebas
    return SRB.db.get().products.filter(p => p.aktif !== false && (cat === 'all' || p.kategori === cat) && SRB.matchProduct(p, tk));
  }
  function renderList() {
    const all = filtered(), list = all.slice(0, shown);
    $('plist').innerHTML = list.length ? list.map(p => {
      const remaining = availableStock(p), picked = selectedQty(p.id), out = remaining <= 0, dus = SRB.dusInfo(p);
      return '<button type="button" aria-label="' + SRB.esc((out ? (p.stok > 0 ? 'Semua stok di keranjang: ' : 'Stok habis: ') : 'Tambah ') + p.nama) + '"' + (out ? ' disabled' : '') + ' class="pcard' + (out ? ' out' : '') + '" data-id="' + p.id + '" data-hc="pcard"><img data-product-photo src="' + SRB.esc(SRB.img(p)) + '" alt="" loading="lazy"><div class="pi"><div class="n">' + SRB.esc(p.nama) + '</div>' + SRB.photoBadge(p) + '<div class="sp">' + SRB.esc(dus || SRB.productSpec(p)) + '</div><div class="pr"><b class="num">' + SRB.rp(p.harga_jual) + ' <small class="mut" style="font-weight:500">/' + SRB.esc(p.satuan) + '</small></b><span class="sm-t" style="' + (out ? 'color:var(--red);font-weight:700' : remaining <= p.min ? 'color:var(--amber);font-weight:600' : 'color:var(--mut)') + '">' + (out ? (picked ? 'Sisa stok 0' : 'Habis') : 'Sisa stok ' + SRB.num(remaining)) + '</span></div><span class="product-add">' + (out ? (picked ? 'Semua stok di keranjang' : 'Stok habis') : '+ Tambah') + '</span></div></button>';
    }).join('') : '<div class="empty" style="grid-column:1/-1">Barang tidak ditemukan.</div>';
    $('plist-info').textContent = 'Menampilkan ' + list.length + ' dari ' + all.length + ' barang';
    $('more').classList.toggle('hide', all.length <= shown);
  }
  $('plist').addEventListener('click', e => {
    const c = e.target.closest('.pcard'); if (!c) return;
    addToCart(c.dataset.id);

  });

  /* ---------- Keranjang ---------- */
  function addToCart(pid, n) {
    removing.delete(pid);
    const p = SRB.P(pid), line = cart.find(l => l.pid === pid);
    if (!p || p.aktif === false || p.stok <= 0) { SRB.toast('Stok barang habis atau tidak aktif', 'err'); return; }
    if (availableStock(p) <= 0) { SRB.toast('Semua stok barang ini sudah ada di keranjang.', 'err'); return; }
    const want = SRB.round2((line ? line.qty : 0) + (n || 1));
    if (want > p.stok) { SRB.toast('Stok tersisa hanya ' + p.stok + ' ' + p.satuan, 'err'); if (line) line.qty = p.stok; else cart.push({ pid, qty: p.stok }); }
    else if (line) line.qty = want; else cart.push({ pid, qty: want });
    renderCart();
    SRB.hc.hide();
    if ($('add-mode').value === 'stay') {
      $('catalog-feedback').textContent = p.nama + ' · ' + SRB.num(selectedQty(pid)) + ' ' + p.satuan + ' di keranjang';
      return;
    }
    goStep('keranjang');
    if (!mobile.matches) {
      const panel = document.querySelector('.cart');
      if (panel) { panel.scrollIntoView({ block: 'nearest', behavior: SRB.reduceMotion() ? 'instant' : 'smooth' }); panel.tabIndex = -1; panel.focus({ preventScroll: true }); }
    }
  }
  function setQty(i, v) {
    const l = cart[i], p = SRB.P(l.pid); v = SRB.qtyNorm(p, v);
    if (v > p.stok) { v = p.stok; SRB.toast('Stok tersisa hanya ' + p.stok + ' ' + p.satuan, 'err'); }
    if (v <= 0) { removeLine(l.pid); return; }
    l.qty = v;
    renderCart();
  }
  $('cart-items').addEventListener('click', e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const i = +b.dataset.i;
    if (b.dataset.a === 'del') removeLine(cart[i].pid);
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
  function removeLine(pid) { // item menciut & hilang dulu, baru dihapus dari keranjang
    const i = cart.findIndex(l => l.pid === pid); if (i < 0 || removing.has(pid)) return;
    const el = $('cart-items').querySelectorAll('.ci')[i];
    const go = () => { if (!removing.has(pid)) return; removing.delete(pid); cart = cart.filter(l => l.pid !== pid); renderCart(); };
    removing.add(pid);
    if (!el || SRB.reduceMotion()) { go(); return; }
    el.classList.add('out'); setTimeout(go, 220);
  }

  const num = id => SRB.moneyValue($(id).value);
  const subtotal = () => cart.reduce((a, l) => a + Math.round(l.qty * SRB.P(l.pid).harga_jual), 0);
  function totals() {
    const sub = subtotal();
    const diskon = Math.min(num('diskon'), SRB.maxDiskon(sub)), ongkir = $('kirim').checked ? num('ongkir') : 0;
    return { sub, diskon, ongkir, total: sub - diskon + ongkir };
  }
  function renderCart() {
    cart = cart.filter(l => SRB.P(l.pid)); cart.forEach(l => { const p = SRB.P(l.pid); if (l.qty > p.stok) l.qty = p.stok; }); cart = cart.filter(l => l.qty > 0);
    const cc = cart.length + ' jenis'; if ($('cart-count').textContent !== cc) { $('cart-count').textContent = cc; SRB.pop($('cart-count')); }
    $('cart-items').innerHTML = cart.length ? cart.map((l, i) => {
      const p = SRB.P(l.pid), dus = SRB.dusInfo(p);
      return '<div class="ci"><div class="ci-top"><b>' + SRB.esc(p.nama) + '</b><button class="icon-btn" data-a="del" data-i="' + i + '" aria-label="Hapus barang" title="Hapus">' + SRB.icon('x', 16) + '</button></div><div class="sm-t mut">' + SRB.rp(p.harga_jual) + ' / ' + SRB.esc(p.satuan) + (dus ? ' · ' + SRB.esc(dus) : '') + '</div><div class="cart-stock sm-t" role="status">Stok tercatat: ' + SRB.num(p.stok) + ' · Di keranjang: ' + SRB.num(l.qty) + '<br>Tersedia: <b>' + SRB.num(availableStock(p)) + ' ' + SRB.esc(p.satuan) + '</b></div><div style="display:flex;justify-content:space-between;align-items:center"><div class="step"><button aria-label="Kurangi jumlah" data-a="dec" data-i="' + i + '" type="button">' + SRB.icon('minus', 14) + '</button><input type="number" min="' + (SRB.isDecimalUnit(p) ? '0.01' : '1') + '" step="' + SRB.qtyStep(p) + '" max="' + p.stok + '" value="' + l.qty + '" data-i="' + i + '"><button aria-label="Tambah jumlah" data-a="inc" data-i="' + i + '" type="button">' + SRB.icon('plus', 14) + '</button></div><b class="num ci-sum">' + SRB.rp(l.qty * p.harga_jual) + '</b></div></div>';
    }).join('') : '<div class="empty">Keranjang masih kosong.<br>Pilih barang untuk mulai berbelanja.</div>';
    const els = $('cart-items').querySelectorAll('.ci');
    cart.forEach((l, i) => { // animasi: item baru meluncur masuk, qty/harga berubah "pop"
      const el = els[i]; if (!el) return;
      if (!(l.pid in prevQty)) el.classList.add('new');
      else if (prevQty[l.pid] !== l.qty) { SRB.pop(el.querySelector('.step input')); SRB.pop(el.querySelector('.ci-sum')); }
    });
    prevQty = {}; cart.forEach(l => { prevQty[l.pid] = l.qty; });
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
  function updateTotals() {
    const t = totals();
    if (num('diskon') > t.diskon) $('diskon').value = SRB.moneyText(t.diskon); // diskon yang tampil = diskon yang dipakai
    $('s-sub').textContent = SRB.rp(t.sub); $('s-ongkir').textContent = SRB.rp(t.ongkir);
    updateHint(t);
    const tt = SRB.rp(t.total); if ($('s-total').textContent !== tt) { $('s-total').textContent = tt; SRB.pop($('s-total')); }
    $('diskon-note').textContent = SRB.isOwner() ? 'Owner: diskon maksimal sebesar subtotal.' : 'Kasir: diskon maksimal ' + Math.round(SRB.MAX_DISKON_KASIR * 100) + '% dari subtotal' + (t.sub ? ' (' + SRB.rp(SRB.maxDiskon(t.sub)) + ')' : '') + '.';
    syncFlow(t);
    renderPayDetail(true); validate();
  }

  /* Mobile: hanya satu tahap terlihat; semua input tetap berada pada DOM yang sama. */
  function saveDraft() {
    if (draftPaused) return;
    try {
      if (!cart.length) { localStorage.removeItem(draftKey); $('draft-status').textContent = ''; return; }
      localStorage.setItem(draftKey, JSON.stringify({v:1,t:Date.now(),cart,metode,state:Object.assign({},state,{konfirmasi:false}),step,fields:Object.fromEntries(['pelanggan','diskon','ongkir','alamat','radius'].map(id => [id,$(id).value])),kirim:$('kirim').checked}));
      $('draft-status').textContent = 'Draf tersimpan';
    } catch(e) { $('draft-status').textContent = 'Draf belum tersimpan'; if (!draftWarning) { draftWarning = true; SRB.toast('Penyimpanan draf tidak tersedia. Jangan tutup halaman sebelum transaksi selesai.', 'err'); } }
  }
  function restoreDraft() {
    let o; try { o = JSON.parse(localStorage.getItem(draftKey)); } catch(e) { return; }
    if (!o || o.v !== 1 || !Array.isArray(o.cart) || !Number.isFinite(o.t) || Date.now()-o.t > 7*86400000) return;
    cart = o.cart.filter(l => l && typeof l.pid === 'string' && Number.isFinite(l.qty) && l.qty>0 && SRB.P(l.pid));
    metode = ['T','B','Q','BON'].includes(o.metode) ? o.metode : 'T';
    const raw = o.state || {};
    ['bayar','bonAwal'].forEach(k => { if (Number.isSafeInteger(raw[k]) && raw[k]>=0) state[k] = raw[k]; });
    ['ref','bonTel','bonRef'].forEach(k => { if (typeof raw[k] === 'string') state[k] = raw[k]; });
    state.bonMetode = ['T','B','Q'].includes(raw.bonMetode) ? raw.bonMetode : 'T'; state.konfirmasi = false;
    ['pelanggan','diskon','ongkir','alamat','radius'].forEach(id => { if (o.fields && typeof o.fields[id] === 'string') $(id).value = o.fields[id]; });
    ['diskon','ongkir'].forEach(id => SRB.formatMoneyInput($(id)));
    $('kirim').checked = !!o.kirim; $('kirim-box').classList.toggle('hide',!o.kirim);
    step = ['barang','keranjang','bayar'].includes(o.step) ? o.step : 'barang';
    document.querySelectorAll('#pay-m button').forEach(b => b.classList.toggle('on',b.dataset.m === metode));
    if (cart.length) { $('draft-notice').hidden = false; $('draft-notice').textContent = 'Draf transaksi dilanjutkan. Harga dan stok diperiksa ulang. Untuk transfer / QRIS, periksa kembali dana yang masuk.'; }
  }
  function syncFlow(t) {
    t = t || totals();
    document.body.dataset.checkoutStep = step;
    document.querySelectorAll('[data-step]').forEach(b => { b.classList.toggle('on',b.dataset.step === step); b.setAttribute('aria-current',b.dataset.step === step ? 'step' : 'false'); b.disabled = !cart.length && b.dataset.step !== 'barang'; });
    $('mobile-step-title').textContent = {barang:'Pilih barang',keranjang:'Periksa keranjang',bayar:'Pembayaran'}[step];
    $('mobile-count').textContent = cart.length ? cart.length + ' jenis barang' : 'Pilih barang dahulu';
    $('mobile-total').textContent = SRB.rp(t.total);
    $('mobile-next').textContent = step === 'barang' ? 'Lihat keranjang' : 'Lanjut ke pembayaran';
    $('mobile-next').disabled = !cart.length || t.total<=0;
    $('mobile-back').hidden = step === 'barang';
    $('mobile-next').hidden = step === 'bayar';
    const slot = mobile.matches && step === 'bayar' ? $('mobile-submit-slot') : $('desktop-submit-slot');
    if ($('pay').parentElement !== slot) slot.appendChild($('pay'));
    $('mobile-submit-slot').hidden = step !== 'bayar';
    saveDraft();
  }
  function goStep(next) {
    if (!cart.length && next !== 'barang') { SRB.toast('Tambahkan barang terlebih dahulu','err'); return; }
    const previousStep = step;
    step = next; syncFlow(); validate();
    if (SRB.motionStage) SRB.motionStage(previousStep, next);
    if (mobile.matches) { document.activeElement.blur(); window.scrollTo({top:0,behavior:'instant'}); $('mobile-step-title').focus({preventScroll:true}); }
  }
  document.querySelectorAll('[data-step]').forEach(b => b.onclick = () => goStep(b.dataset.step));
  $('mobile-next').onclick = () => goStep(step === 'barang' ? 'keranjang' : 'bayar');
  $('mobile-back').onclick = () => goStep(step === 'bayar' ? 'keranjang' : 'barang');
  $('to-list').onclick = () => { goStep('barang'); if (!mobile.matches) $('q').focus(); };
  const resized = () => { shown = Math.max(pageSize(),Math.min(shown,filtered().length)); renderList(); syncFlow(); };
  if (mobile.addEventListener) mobile.addEventListener('change',resized); else mobile.addListener(resized);
  if (window.visualViewport) {
    const viewportChanged = () => document.documentElement.style.setProperty('--keyboard-offset',Math.max(0,window.innerHeight - window.visualViewport.height - window.visualViewport.offsetTop)+'px');
    window.visualViewport.addEventListener('resize',viewportChanged); window.visualViewport.addEventListener('scroll',viewportChanged); viewportChanged();
  }
  document.addEventListener('input',e => { if (e.target.closest('.cart')) saveDraft(); });
  document.addEventListener('change',e => { if (e.target.closest('.cart')) saveDraft(); });
  window.addEventListener('pagehide',saveDraft);

  /* ---------- Ongkir ---------- */
  $('radius').innerHTML = st.ongkir.map((o, i) => '<option value="' + i + '">' + SRB.esc(o.label) + (o.tarif ? ' – ' + SRB.rp(o.tarif) : '') + '</option>').join('');
  $('kirim').addEventListener('change', () => {
    $('kirim-box').classList.toggle('hide', !$('kirim').checked);
    if ($('kirim').checked && !num('ongkir')) { $('radius').value = '1'; $('ongkir').value = SRB.moneyText(st.ongkir[1] ? st.ongkir[1].tarif : 0); }
    updateTotals();
  });
  $('pelanggan').addEventListener('input', () => { updateHint(); validate(); });
  $('radius').addEventListener('change', () => { $('ongkir').value = SRB.moneyText(st.ongkir[+$('radius').value].tarif); updateTotals(); });
  $('diskon').addEventListener('input', () => { // batas diskon: kasir maks. 10% dari subtotal, owner maks. sebesar subtotal
    const m = SRB.maxDiskon(subtotal());
    if (num('diskon') > m) { $('diskon').value = SRB.moneyText(m); SRB.toast(SRB.isOwner() ? 'Diskon tidak boleh melebihi subtotal' : 'Diskon kasir maksimal ' + Math.round(SRB.MAX_DISKON_KASIR * 100) + '% dari subtotal (' + SRB.rp(m) + ')', 'err'); }
  });
  ['diskon', 'ongkir'].forEach(id => $(id).addEventListener('input', updateTotals));

  /* ---------- Pembayaran ---------- */
  $('pay-m').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; metode = b.dataset.m; state.konfirmasi = false; state.ref = ''; document.querySelectorAll('#pay-m button').forEach(x => x.classList.toggle('on', x === b)); renderPayDetail(); validate(); saveDraft(); });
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
    if (metode === 'BON') { box.before(customer); customer.open = true; } else { box.after(customer); if (!soft) customer.open = false; }
    if (metode === 'T') {
      if (soft && $('bayar')) { renderQuick(); updateKembali(); return; }
      box.innerHTML = '<div class="pay-cash"><label class="f">Uang diterima (Rp)<input id="bayar" type="number" min="0" step="500" value="' + (state.bayar ? SRB.moneyText(state.bayar) : '') + '" placeholder="0"></label><div class="kb"><span>Kembalian</span><b class="num" id="kembali">Rp 0</b></div></div><div class="quick" id="quick"></div>';
      SRB.moneyField($('bayar'));
      $('bayar').addEventListener('input', e => { state.bayar = SRB.moneyValue(e.target.value); updateKembali(); validate(); });
      $('quick').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (!b) return; state.bayar = +b.dataset.q; $('bayar').value = SRB.moneyText(state.bayar); SRB.formatMoneyInput($('bayar')); updateKembali(); validate(); });
      renderQuick(); updateKembali();
    } else if (metode === 'BON') {
      if (soft && $('bon-awal')) { $('bon-sisa').textContent = SRB.rp(t.total - state.bonAwal); return; }
      $('more-opt').open = true;
      box.innerHTML = '<div class="note bon-rule">Maksimal 4 pembayaran. Jatuh tempo: <b>' + SRB.fmtDate(SRB.bonDue(Date.now())) + '</b>. Pembayaran ke-4 wajib lunas.</div><label class="f">Nomor HP pelanggan (wajib)<input id="bon-tel" type="tel" required autocomplete="tel-national" placeholder="0812 3456 7890" maxlength="25" value="' + SRB.esc(state.bonTel) + '"></label><label class="f">Pembayaran awal (Rp, boleh 0)<input id="bon-awal" type="number" min="0" step="1" value="' + SRB.moneyText(state.bonAwal) + '"></label><label class="f" id="bon-method-field">Metode pembayaran awal<select id="bon-metode" aria-label="Metode pembayaran awal"><option value="T">Tunai</option><option value="B">Transfer</option><option value="Q">QRIS</option></select></label><label class="f" id="bon-ref-field">Referensi transfer / QRIS (wajib)<input id="bon-ref" value="' + SRB.esc(state.bonRef) + '"></label><div class="row"><span>Sisa BON</span><b id="bon-sisa">' + SRB.rp(t.total - state.bonAwal) + '</b></div>';
      SRB.moneyField($('bon-awal'));
      $('bon-metode').value = state.bonMetode;
      ['bon-tel','bon-awal','bon-metode','bon-ref'].forEach(id => $(id).addEventListener('input', () => { state.bonTel = $('bon-tel').value; state.bonAwal = SRB.moneyValue($('bon-awal').value); state.bonMetode = $('bon-metode').value; state.bonRef = $('bon-ref').value; $('bon-sisa').textContent = SRB.rp(totals().total - state.bonAwal); validate(); }));
    } else if (!soft) {
      const b = st.bank;
      box.innerHTML = (metode === 'B' ? '<div class="note">Transfer ke <b>' + SRB.esc(b.nama) + ' ' + SRB.esc(b.rek) + '</b><br>a.n. ' + SRB.esc(b.an) + '</div>' : (SRB.settings().qris ? '<div style="display:flex;gap:12px;align-items:center"><img class="qr-img" id="qr-img" src="' + SRB.esc(SRB.settings().qris) + '" alt="QRIS toko"><div class="sm-t mut">Tunjukkan QRIS ke pelanggan. Ketuk gambar untuk memperbesar.</div></div>' : '<div style="display:flex;gap:12px;align-items:center">' + qrSvg() + '<div class="sm-t mut">Gambar ini hanya contoh. Unggah QRIS toko di Pengaturan › Nota &amp; Pembayaran.</div></div>')) +
        '<label class="f" style="margin-top:8px">Referensi / 4 digit akhir / nama pengirim (wajib bila dana sudah masuk)<input id="ref" value="' + SRB.esc(state.ref) + '" placeholder="mis. 8812 atau Pak Slamet"></label><label style="display:flex;gap:8px;align-items:center;margin-top:8px;font-weight:600;cursor:pointer"><input type="checkbox" id="konf"> Saya sudah mengecek dana masuk di rekening / aplikasi QRIS</label><div class="sm-t mut" style="margin-top:4px">Pemeriksaan ini dilakukan kasir, bukan verifikasi bank otomatis. Bila belum dicentang, nota disimpan <b>Menunggu pembayaran</b> dan baru dihitung di laporan setelah dikonfirmasi di Riwayat Nota.</div>';
      const qi = $('qr-img'); if (qi) qi.addEventListener('click', () => SRB.modal({ title: 'QRIS ' + st.toko.nama, body: '<div style="text-align:center"><img data-product-photo src="' + SRB.esc(SRB.settings().qris) + '" alt="QRIS toko" style="max-width:100%;max-height:68vh"></div>' }));
      $('ref').addEventListener('input', e => { state.ref = e.target.value; validate(); });
      $('konf').addEventListener('change', e => { state.konfirmasi = e.target.checked; validate(); });
    }
  }
  function renderQuick() { // tombol cepat uang diterima: uang pas + pecahan di atas total
    const t = totals(), q = $('quick'); if (!q) return;
    const opts = [t.total, 50000, 100000, 200000, 500000, 1000000].filter((v, i, a) => v >= t.total && v > 0 && a.indexOf(v) === i).slice(0, 4);
    q.innerHTML = opts.map((v, i) => '<button type="button" class="btn sm" data-q="' + v + '">' + (i === 0 ? 'Uang pas' : SRB.rp(v)) + '</button>').join('');
  }
  function updateKembali() { const t = totals(), k = $('kembali'); if (!k) return; const sel = state.bayar - t.total; k.textContent = SRB.rp(Math.max(0, sel)); k.style.color = state.bayar && sel < 0 ? 'var(--red)' : ''; if (state.bayar && sel < 0) k.textContent = 'Kurang ' + SRB.rp(-sel); }
  function validate() {
    const t = totals(); if ($('bon-tel')) SRB.validatePhoneField($('bon-tel')); let reason = !cart.length ? 'Tambahkan barang terlebih dahulu.' : t.total<=0 ? 'Total belanja harus lebih dari Rp 0.' : '';
    if (!reason && metode === 'T') reason = !Number.isSafeInteger(state.bayar) ? 'Masukkan nominal uang dalam rupiah bulat.' : state.bayar<t.total ? 'Uang diterima masih kurang ' + SRB.rp(t.total-state.bayar) + '.' : '';
    if (!reason && metode === 'BON') reason = !$('pelanggan').value.trim() || $('pelanggan').value.trim().toLowerCase()==='umum' ? 'Isi nama pelanggan untuk BON.' : !SRB.phoneCheck(state.bonTel, { required: true, mobileOnly: true }).valid ? SRB.phoneCheck(state.bonTel, { required: true, mobileOnly: true }).error : !Number.isSafeInteger(state.bonAwal) || state.bonAwal<0 || state.bonAwal>=t.total ? 'Pembayaran awal harus Rp 0 atau kurang dari total belanja.' : state.bonAwal>0 && state.bonMetode!=='T' && state.bonRef.trim().length<4 ? 'Isi referensi pembayaran awal (minimal 4 karakter).' : '';
    if (!reason && ['B','Q'].includes(metode) && state.konfirmasi && state.ref.trim().length<4) reason = 'Isi referensi dana yang diterima (minimal 4 karakter).';
    if (!reason && (!Number.isSafeInteger(t.diskon) || !Number.isSafeInteger(t.ongkir))) reason = 'Periksa nominal diskon dan ongkir.';
    let ok = !reason;
    if (metode === 'BON') ok = ok && $('pelanggan').value.trim() && SRB.phoneCheck(state.bonTel, { required: true, mobileOnly: true }).valid && Number.isSafeInteger(state.bonAwal) && state.bonAwal >= 0 && state.bonAwal < t.total && (!state.bonAwal || state.bonMetode === 'T' || state.bonRef.trim().length >= 4);
    else if (metode === 'T') ok = ok && state.bayar >= t.total; else ok = ok && (!state.konfirmasi || state.ref.trim().length >= 4);
    if ($('bon-method-field')) { $('bon-method-field').hidden = !(state.bonAwal > 0); $('bon-ref-field').hidden = !(state.bonAwal > 0 && state.bonMetode !== 'T'); }
    $('customer-label').textContent = metode === 'BON' ? 'Nama pelanggan (wajib untuk BON)' : 'Nama pelanggan (opsional)';
    $('pelanggan').required = metode === 'BON';
    $('payment-help').textContent = reason || (['B','Q'].includes(metode) && !state.konfirmasi ? 'Dana belum dikonfirmasi. Nota akan disimpan sebagai BELUM DIBAYAR.' : 'Sudah sesuai. Periksa kembali sebelum menyimpan.');
    $('payment-help').classList.toggle('needs-input',!!reason);
    $('pay').disabled = !ok; $('pay').textContent = metode === 'BON' ? 'Simpan BON' : ['B','Q'].includes(metode) && !state.konfirmasi ? 'Simpan — Belum Dibayar' : 'Simpan Pembayaran';
  }

  /* ---------- Simpan transaksi ---------- */
  $('pay').addEventListener('click', () => {
    if (draftPaused || !cart.length) return;
    validate(); if ($('pay').disabled) return;
    const t = totals();
    draftPaused = true; $('pay').disabled = true;
    try {
      const tx = SRB.checkout({ items: cart.map(l => ({ pid: l.pid, qty: l.qty })), pelanggan: $('pelanggan').value, diskon: t.diskon, ongkir: t.ongkir, alamat: $('alamat').value, metode, bayar: metode === 'BON' ? state.bonAwal : state.bayar, telepon: state.bonTel, bonMetode: state.bonMetode, ref: metode === 'BON' ? state.bonRef : state.ref, konfirmasi: state.konfirmasi });
      if (tx.metode === 'BON') SRB.toast('BON tersimpan. Kelola cicilan dan kwitansi di menu BON / Piutang.', 'ok');
      // The result dialog carries pending status; avoid a second overlapping notice.
      resetForm(); draftPaused = false; try { localStorage.removeItem(draftKey); } catch (_) {} renderList();
      if (st.nota.autoCetak) SRB.printNota(tx);
      SRB.modal({ title: tx.metode === 'BON' ? 'BON tersimpan · Belum lunas' : tx.lunas === false ? 'Nota tersimpan · BELUM LUNAS' : 'Pembayaran tersimpan', body: '<div style="display:flex;flex-direction:column;gap:8px">' + (tx.lunas === false ? '<div class="note warn"><b>BELUM LUNAS</b></div>' : '<div class="ok-check"><svg viewBox="0 0 52 52" aria-hidden="true"><circle class="ok-c" cx="26" cy="26" r="24" pathLength="100"/><path class="ok-t" d="M15 27l8 8 15-17" pathLength="100"/></svg></div>') + '<div class="kv" style="display:flex;justify-content:space-between"><span class="mut">No. Nota</span><b>' + SRB.esc(tx.no) + '</b></div><div style="display:flex;justify-content:space-between"><span class="mut">Total</span><b class="num">' + SRB.rp(tx.total) + '</b></div><div style="display:flex;justify-content:space-between"><span class="mut">Pembayaran</span><b>' + SRB.metodeLabel(tx.metode) + '</b></div>' + (tx.metode === 'T' ? '<div style="display:flex;justify-content:space-between;font-size:18px"><span>Kembalian</span><b class="num">' + SRB.rp(tx.bayar - tx.total) + '</b></div>' : '') + '<div class="note">' + SRB.esc(SRB.paymentDescription(tx)) + '<br>Stok barang sudah otomatis berkurang.</div></div>', actions: [{ label: SRB.icon('printer', 16) + ' Cetak Nota', cls: 'primary', close: false, onClick() { SRB.printNota(tx); } }, { label: 'Transaksi Baru', cls: 'ghost', onClick() { $('q').focus(); } }] });
    } catch (e) { draftPaused = false; SRB.toast(e.message, 'err'); renderList(); renderCart(); }
  });
  function resetForm() {
    step = 'barang'; $('draft-notice').hidden = true; $('draft-status').textContent = '';
    cart = []; removing.clear(); state.bayar = 0; state.konfirmasi = false; state.ref = ''; state.bonAwal = 0; state.bonTel = ''; state.bonRef = ''; state.bonMetode = 'T';
    $('pelanggan').value = ''; $('diskon').value = 0; $('kirim').checked = false; $('kirim-box').classList.add('hide'); $('ongkir').value = 0; $('alamat').value = '';
    renderPayDetail(); renderCart();
  }

  /* ---------- Pintasan keyboard ---------- */
  document.addEventListener('keydown', e => {
    if (document.querySelector('.overlay')) return; // ada dialog terbuka
    const tag = (e.target.tagName || '').toLowerCase(), typing = tag === 'input' || tag === 'textarea' || tag === 'select';
    if (e.key === '/' && !typing) { e.preventDefault(); $('q').focus(); $('q').select(); }
    else if (e.key === 'F2') { e.preventDefault(); const b = $('bayar'); if (b) { b.focus(); b.select(); } else $('pay').focus(); }
    else if (e.key === 'Escape' && e.target === $('q') && $('q').value) { $('q').value = ''; q = ''; shown = pageSize(); renderList(); }
  });
  $('pay-detail').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'bayar' && !$('pay').disabled) { e.preventDefault(); $('pay').click(); } });

  // Stok diperbarui real-time (mis. ada stok masuk dari tab lain)
  window.addEventListener('srb:update', () => { renderChips(); renderList(); renderCart(); });
  restoreDraft(); renderList(); renderCart(); renderPayDetail(); validate(); syncFlow(); if (!mobile.matches) $('q').focus({preventScroll:true});
})();
