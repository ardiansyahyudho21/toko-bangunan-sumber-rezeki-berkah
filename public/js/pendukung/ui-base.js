/* ===== ui-refinements.js ===== */
/* Shared input ergonomics: money, phone feedback and keyboard photo previews. */
(function () {
  'use strict';
  const moneySelector = '#bayar,#bon-awal,#diskon,#ongkir,#bp-amount,#e-hb,#e-hj,#f-hb,#awal,#hitung,input[data-k="tarif"]';
  const phoneSelector = '#bon-tel,input[name="telp"]';
  function prepare(root) {
    if (!root.querySelectorAll) return;
    const bind = (selector, fn) => { if (root.matches && root.matches(selector)) fn(root); root.querySelectorAll(selector).forEach(fn); };
    bind(moneySelector, SRB.moneyField);
    bind(phoneSelector, input => {
      if (input._phoneReady) return;
      input._phoneReady = true; input.type = 'tel'; input.inputMode = 'tel'; input.autocomplete = 'tel';
      if (input.id === 'bon-tel') input.required = true;
      input.placeholder = input.id === 'bon-tel' ? '0812-3456-7890' : '0812-3456-7890 atau 0231-2345678';
      // Hanya angka. Tanda hubung disisipkan otomatis per kelompok digit; digit berlebih tidak bisa diketik.
      const maxDigits = digits => {
        const prefix = digits.startsWith('62') ? 2 : digits.startsWith('0') ? 1 : 0;
        if (!prefix || digits.length <= prefix) return Infinity;
        return prefix + (digits[prefix] === '8' ? 12 : 11);
      };
      const groupDigits = d => {
        if (!d) return '';
        const cut = (str, sizes) => { const out = []; let i = 0; for (const n of sizes) { if (i >= str.length) break; out.push(str.slice(i, i + n)); i += n; } if (i < str.length) out.push(str.slice(i)); return out.join('-'); };
        const local = (str, lead) => {
          // str diawali 0 (nasional). Seluler 08xx: 4-4-sisa. Telepon tetap: kode wilayah lalu nomor pelanggan.
          if (str.startsWith('08')) return cut(str, [4, 4]);
          const area = /^0(21|22|24|31|61)/.test(str) ? 3 : 4;
          return cut(str, [area]);
        };
        if (d.startsWith('62')) { const rest = d.slice(2); return rest ? '62-' + (rest.startsWith('8') ? cut(rest, [3, 4]) : cut(rest, [/^(21|22|24|31|61)/.test(rest) ? 2 : 3])) : '62'; }
        return local(d);
      };
      input.addEventListener('beforeinput', e => {
        if (e.inputType && e.inputType.startsWith('insert') && e.data && e.data.length === 1 && /[^\d\s-]/.test(e.data)) {
          e.preventDefault(); SRB.fieldError(input, 'Hanya boleh angka. Huruf dan simbol tidak bisa diketik.');
        } else if (e.inputType && e.inputType.startsWith('insert') && e.data && e.data.length === 1 && /[\s-]/.test(e.data)) e.preventDefault();
      });
      input.addEventListener('input', () => {
        input._phoneTouched = true;
        const before = input.value, caret = input.selectionStart == null ? before.length : input.selectionStart;
        const digitsBefore = before.slice(0, caret).replace(/\D/g, '').length;
        let digits = before.replace(/\D/g, ''), tooLong = false, hadOther = /[^\d\s-]/.test(before);
        const max = maxDigits(digits);
        if (digits.length > max) { digits = digits.slice(0, max); tooLong = true; }
        const formatted = groupDigits(digits);
        input.value = formatted;
        let pos = 0, seen = 0; while (pos < formatted.length && seen < Math.min(digitsBefore, digits.length)) { if (/\d/.test(formatted[pos])) seen++; pos++; }
        try { input.setSelectionRange(pos, pos); } catch (_) {}
        if (tooLong) SRB.fieldError(input, 'Nomor terlalu panjang. Maksimal ' + max + ' digit untuk nomor ini.');
        else if (hadOther) SRB.fieldError(input, 'Hanya boleh angka. Huruf dan simbol tidak bisa diketik.');
        else SRB.validatePhoneField(input);
      });
      input.addEventListener('blur', () => { input._phoneTouched = true; SRB.validatePhoneField(input, true); });
      // Initially empty required inputs show feedback after interaction / submission.
      SRB.validatePhoneField(input);
    });
    bind('img[data-product-photo],img.thumb', im => {
      if (!im.closest('button,a')) im.tabIndex = 0;
      im.setAttribute('aria-label', (im.alt || 'Foto produk') + '. Fokuskan atau arahkan kursor untuk memperbesar.');
    });
  }
  prepare(document);
  // Capture phase ensures dynamic forms are prepared before their own handlers run.
  document.addEventListener('input', e => {
    const input = e.target;
    if (input.matches(moneySelector) && !e.isComposing) { SRB.moneyField(input); SRB.formatMoneyInput(input); }
  }, true);
  document.addEventListener('focusin', e => { if (e.target.matches(moneySelector + ',' + phoneSelector)) prepare(e.target); }, true);
  document.addEventListener('submit', e => {
    let first = null;
    e.target.querySelectorAll(moneySelector).forEach(input => { if (!SRB.formatMoneyInput(input) && !first) first = input; });
    e.target.querySelectorAll(phoneSelector).forEach(input => { if (!SRB.validatePhoneField(input, true) && !first) first = input; });
    if (first) { e.preventDefault(); e.stopImmediatePropagation(); first.focus(); }
  }, true);
  if (window.MutationObserver) new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) if (node.nodeType === 1) prepare(node);
  }).observe(document.body, { childList: true, subtree: true });
  // Programmatic changes used by reset/draft restore receive the same formatting.
  window.addEventListener('pageshow', () => document.querySelectorAll(moneySelector).forEach(SRB.formatMoneyInput));
})();
/* ===== ease-of-use.js ===== */
/* pencarian yang bisa diketuk dan riwayat stok mobile. */
(function () {
  'use strict';
  if (!window.SRB) return;
  SRB.mobileNavItems = (items, role) => {
    const keys = role === 'owner' ? ['index', 'laporan', 'riwayat', 'produk'] : role === 'kepala' ? ['stok', 'riwayat', 'pelanggan', 'bon'] : ['kasir', 'tutup'];
    const allowed = items.filter(n => n.roles.includes(role));
    return { primary: keys.map(k => allowed.find(n => n.k === k)).filter(Boolean), more: allowed.filter(n => !keys.includes(n.k)) };
  };
  SRB.mountMobileNav = (items, role, page) => {
    const { primary, more } = SRB.mobileNavItems(items, role);
    const short = { index: 'Beranda', kasir: 'Kasir', tutup: 'Buka/Tutup', stok: 'Barang', produk: 'Barang', riwayat: 'Riwayat', bon: 'BON', izin: 'Persetujuan', pelanggan: 'Pelanggan', operasional: 'Operasional', laporan: 'Laporan', pengaturan: 'Pengaturan' };
    const user = SRB.me();
    const avatar = user?.foto ? SRB.avatarInner(user) : SRB.icon('user', 21);
    const profileSettings = role === 'owner'
      ? '<a href="pengaturan.html#profil" class="mobile-profile-settings">' + SRB.icon('user', 20) + '<span>Pengaturan Profil</span></a>'
      : '';
    const nav = document.createElement('nav'); nav.className = 'mobile-bottom-nav'; nav.setAttribute('aria-label', 'Menu utama');
    nav.innerHTML = primary.map(n => '<a href="' + n.href + '"' + ((n.k === page || (n.k === 'produk' && page === 'foto-produk') || (n.k === 'stok' && ['produk', 'foto-produk'].includes(page))) ? ' class="active" aria-current="page"' : '') + '>' + SRB.icon(n.ic, 21) + '<span>' + short[n.k] + '</span></a>').join('') + '<button type="button" id="mobile-more" aria-expanded="false" aria-controls="mobile-menu-dialog"' + '>' + '<i class="mobile-profile-avatar">' + avatar + '</i><span>Profil</span></button>';
    const sheet = document.createElement('div'); sheet.className = 'mobile-menu-overlay'; sheet.hidden = true;
    sheet.innerHTML = '<section class="mobile-menu-sheet" id="mobile-menu-dialog" role="dialog" aria-labelledby="mobile-menu-title"><header><h2 id="mobile-menu-title">Profil</h2><button type="button" class="icon-btn" aria-label="Tutup menu">' + SRB.icon('x', 20) + '</button></header><div class="mobile-profile-summary"><i class="mobile-profile-avatar">' + avatar + '</i><div><strong>' + SRB.esc(user?.nama || user?.username || 'Akun TB SRB') + '</strong><small>' + SRB.roleLabel(role) + '</small></div></div><div class="mobile-theme"><span>Tampilan</span>' + (window.srbThemeSwitch ? window.srbThemeSwitch() : '') + '</div><h3 class="mobile-profile-menu-title">Menu akun dan toko</h3><nav aria-label="Menu akun dan toko">' + profileSettings + '<a href="akun.html">' + SRB.icon('lock', 20) + '<span>Ganti password akun</span></a>' + more.map(n => '<a href="' + n.href + '"' + ((n.k === page || (n.k === 'produk' && page === 'foto-produk') || (n.k === 'stok' && ['produk', 'foto-produk'].includes(page))) ? ' class="active" aria-current="page"' : '') + '>' + SRB.icon(n.ic, 20) + '<span>' + SRB.esc(n.t) + '</span></a>').join('') + '</nav><button type="button" class="btn danger mobile-profile-logout">' + SRB.icon('logout', 20) + ' Keluar</button></section>';
    document.body.append(nav, sheet);
    const trigger = nav.querySelector('button'), closeButton = sheet.querySelector('button');
    const shell = document.querySelector('.shell');
    function setProfileOpen(open) {
      sheet.hidden = !open;
      document.body.classList.toggle('mobile-profile-open', open);
      if (shell) shell.inert = open;
      trigger.setAttribute('aria-expanded', String(open));
      trigger.classList.toggle('active', open);
      if (open) sheet.querySelector('.mobile-menu-sheet').scrollTop = 0;
      (open ? closeButton : trigger).focus({ preventScroll: true });
    }
    const close = () => setProfileOpen(false);
    trigger.addEventListener('click', () => setProfileOpen(sheet.hidden));
    sheet.querySelector('.mobile-profile-logout').addEventListener('click', async () => {
      close();
      if (await SRB.confirm('Keluar dari TB SRB?', 'Keluar')) SRB.logout();
    });
    sheet.querySelector('.mobile-profile-settings')?.addEventListener('click', event => {
      if (page !== 'pengaturan') return;
      const profile = document.getElementById('profil');
      if (!profile) return;
      event.preventDefault();
      close();
      const panel = profile.closest('details');
      if (panel) panel.open = true;
      location.hash = 'profil';
      profile.scrollIntoView({ block: 'start' });
      document.getElementById('profile-name')?.focus({ preventScroll: true });
    });
    closeButton.addEventListener('click', close);
    sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
    document.addEventListener('keydown', e => {
      if (sheet.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key === 'Tab') {
        const focusable = [...nav.querySelectorAll('button,a[href]'), ...sheet.querySelectorAll('button,a[href]')], first = focusable[0], last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    const mobile = window.matchMedia('(max-width:860px)');
    const resize = () => { if (!mobile.matches && !sheet.hidden) close(); };
    window.addEventListener('resize', resize);
  };
  SRB.productPicker = (input, onSelect) => {
    input.removeAttribute('list');
    const results = document.createElement('div');
    results.className = 'product-results'; results.hidden = true;
    const region = document.createElement('div'); region.className = 'picker-region';
    input.parentNode.insertBefore(region, input); region.append(input, results);
    input.setAttribute('aria-expanded', 'false'); input.setAttribute('autocomplete', 'off');
    const close = () => { results.hidden = true; input.setAttribute('aria-expanded', 'false'); };
    const render = () => {
      const tokens = SRB.tokens(input.value);
      if (!tokens.length) { close(); return; }
      const items = SRB.db.get().products.filter(p => p.aktif !== false && SRB.matchProduct(p, tokens)).slice(0, 12);
      results.replaceChildren();
      items.forEach(p => {
        const b = document.createElement('button'); b.type = 'button';
        const name = document.createElement('b'); name.textContent = p.nama;
        const detail = document.createElement('span'); detail.textContent = p.sku + ' · ' + SRB.productSpec(p) + ' · Stok: ' + SRB.num(p.stok) + ' ' + p.satuan;
        b.append(name, detail); b.addEventListener('click', () => { onSelect(p); close(); }); results.append(b);
      });
      if (!items.length) { const p = document.createElement('p'); p.textContent = 'Barang tidak ditemukan. Coba nama atau kode lainnya.'; results.append(p); }
      results.hidden = false; input.setAttribute('aria-expanded', 'true');
    };
    input.addEventListener('input', render);
    input.addEventListener('keydown', e => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowDown' && !results.hidden) { e.preventDefault(); results.querySelector('button')?.focus(); }
      if (e.key === 'Enter' && !results.hidden) { e.preventDefault(); results.querySelector('button')?.click(); }
    });
    results.addEventListener('keydown', e => {
      const buttons = [...results.querySelectorAll('button')], i = buttons.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const next = buttons[i + (e.key === 'ArrowDown' ? 1 : -1)]; if (next) next.focus(); else input.focus(); }
      if (e.key === 'Escape') { close(); input.focus(); }
    });
    region.addEventListener('focusout', e => { if (!region.contains(e.relatedTarget)) close(); });
  };
  SRB.stockCards = (tbody, labels) => {
    const tableWrap = tbody.closest('.tbl-wrap');
    tableWrap.classList.add('stock-desktop-table');
    let list = tableWrap.nextElementSibling;
    if (!list || !list.classList.contains('stock-mobile-list')) { list = document.createElement('div'); list.className = 'stock-mobile-list'; tableWrap.after(list); }
    list.replaceChildren();
    [...tbody.rows].forEach(row => {
      const card = document.createElement(row.cells.length > 1 ? 'details' : 'article');
      card.className = 'record-card audit-stock-record';
      if (row.cells.length > 1) {
        const summary = document.createElement('summary');
        summary.textContent = [row.cells[labels.indexOf('Barang') >= 0 ? labels.indexOf('Barang') : 1]?.textContent, row.cells[0]?.textContent].filter(Boolean).join(' · ');
        card.append(summary);
      }
      [...row.cells].forEach((cell, i) => {
        if (!cell.textContent.trim()) return;
        const item = document.createElement('div'); item.className = 'stock-line';
        const label = document.createElement('span'); label.textContent = labels[i] || '';
        const value = document.createElement('div');
        [...cell.childNodes].forEach(n => value.append(n.cloneNode(true)));
        item.append(label, value); card.append(item);
      }); list.append(card);
    });
  };
})();
/* ===== motion-apple.js ===== */
/* Web motion inspired by Apple HIG: immediate feedback, brief transitions, interruptible. */
(function (w, d) {
  'use strict';
  const S = w.SRB, media = w.matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Set(), byElement = new WeakMap();
  const easing = 'cubic-bezier(.22,1,.36,1)';
  function animate(el, frames, duration) {
    if (!el || typeof el.animate !== 'function' || media.matches) return;
    const previous = byElement.get(el);
    if (previous) { previous.cancel(); active.delete(previous); }
    const motion = el.animate(frames, { duration, easing, fill: 'none' });
    byElement.set(el, motion); active.add(motion);
    const clean = () => { active.delete(motion); if (byElement.get(el) === motion) byElement.delete(el); };
    motion.onfinish = clean; motion.oncancel = clean;
  }
  S.motionStage = (from, to) => {
    if (from === to || !w.matchMedia('(max-width:1100px)').matches) return;
    const steps = ['barang', 'keranjang', 'metode', 'bayar', 'bukti'];
    if (!steps.includes(from) || !steps.includes(to)) return;
    const forward = steps.indexOf(to) > steps.indexOf(from), x = forward ? 22 : -18;
    const panel = to === 'barang' ? d.getElementById('catalog-panel') : d.querySelector('.cart');
    animate(panel, [{ opacity: .45, transform: 'translateX(' + x + 'px) scale(.995)' }, { opacity: 1, transform: 'translateX(0) scale(1)' }], forward ? 320 : 270);
  };
  let pressed = null, start = null;
  function release() { if (pressed) pressed.removeAttribute('data-motion-pressed'); pressed = null; start = null; }
  d.addEventListener('pointerdown', e => {
    release(); if (media.matches || e.button > 0) return;
    const el = e.target.closest && e.target.closest('button,.btn,.chip,summary');
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    pressed = el; start = { x: e.clientX, y: e.clientY }; el.setAttribute('data-motion-pressed', '');
  }, { passive: true });
  d.addEventListener('pointermove', e => { if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) release(); }, { passive: true });
  ['pointerup', 'pointercancel', 'dragstart'].forEach(name => d.addEventListener(name, release, { passive: true }));
  d.addEventListener('keydown', e => {
    if (media.matches || ![' ', 'Enter'].includes(e.key) || e.repeat) return;
    const el = e.target.closest && e.target.closest('button');
    if (el && !el.disabled) { release(); pressed = el; el.setAttribute('data-motion-pressed', ''); }
  });
  d.addEventListener('keyup', release); w.addEventListener('blur', release);
  d.addEventListener('visibilitychange', () => { if (d.hidden) release(); });
  d.addEventListener('toggle', e => {
    if (e.target.tagName !== 'DETAILS' || !e.target.open) return;
    const body = e.target.querySelector('.more-b,#customer-section');
    animate(body, [{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'translateY(0)' }], 200);
  }, true);
  const preferenceChanged = () => { if (!media.matches) return; release(); for (const motion of [...active]) motion.cancel(); active.clear(); };
  if (media.addEventListener) media.addEventListener('change', preferenceChanged);
  else if (media.addListener) media.addListener(preferenceChanged);
})(window, document);
