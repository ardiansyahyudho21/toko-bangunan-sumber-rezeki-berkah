/* pencarian yang bisa diketuk dan riwayat stok mobile. */
(function () {
  'use strict';
  if (!window.SRB) return;
  SRB.mobileNavItems = (items, role) => {
    const keys = role === 'owner' ? ['index', 'stok', 'kasir', 'bon'] : ['kasir', 'riwayat', 'produk', 'bon'];
    const allowed = items.filter(n => n.roles.includes(role));
    return { primary: keys.map(k => allowed.find(n => n.k === k)).filter(Boolean), more: allowed.filter(n => !keys.includes(n.k)) };
  };
  SRB.mountMobileNav = (items, role, page) => {
    const { primary, more } = SRB.mobileNavItems(items, role);
    const short = { index: 'Beranda', kasir: 'Kasir', stok: 'Barang', produk: 'Barang', riwayat: 'Riwayat', bon: 'BON' };
    const user = SRB.me();
    const avatar = user?.foto ? SRB.avatarInner(user) : SRB.icon('user', 21);
    const profileSettings = role === 'owner'
      ? '<a href="pengaturan.html#profil" class="mobile-profile-settings">' + SRB.icon('user', 20) + '<span>Pengaturan Profil</span></a>'
      : '';
    const nav = document.createElement('nav'); nav.className = 'mobile-bottom-nav'; nav.setAttribute('aria-label', 'Menu utama');
    nav.innerHTML = primary.map(n => '<a href="' + n.href + '"' + ((n.k === page || (n.k === 'produk' && page === 'foto-produk') || (n.k === 'stok' && ['produk', 'foto-produk'].includes(page))) ? ' class="active" aria-current="page"' : '') + '>' + SRB.icon(n.ic, 21) + '<span>' + short[n.k] + '</span></a>').join('') + '<button type="button" id="mobile-more" aria-expanded="false" aria-controls="mobile-menu-dialog"' + '>' + '<i class="mobile-profile-avatar">' + avatar + '</i><span>Profil</span></button>';
    const sheet = document.createElement('div'); sheet.className = 'mobile-menu-overlay'; sheet.hidden = true;
    sheet.innerHTML = '<section class="mobile-menu-sheet" id="mobile-menu-dialog" role="dialog" aria-labelledby="mobile-menu-title"><header><h2 id="mobile-menu-title">Profil</h2><button type="button" class="icon-btn" aria-label="Tutup menu">' + SRB.icon('x', 20) + '</button></header><div class="mobile-profile-summary"><i class="mobile-profile-avatar">' + avatar + '</i><div><strong>' + SRB.esc(user?.nama || user?.username || 'Akun TB SRB') + '</strong><small>' + (role === 'owner' ? 'Pemilik toko' : 'Kasir') + '</small></div></div><h3 class="mobile-profile-menu-title">Menu akun dan toko</h3><nav aria-label="Menu akun dan toko">' + profileSettings + '<a href="akun.html">' + SRB.icon('lock', 20) + '<span>Ganti password akun</span></a>' + more.map(n => '<a href="' + n.href + '"' + ((n.k === page || (n.k === 'produk' && page === 'foto-produk') || (n.k === 'stok' && ['produk', 'foto-produk'].includes(page))) ? ' class="active" aria-current="page"' : '') + '>' + SRB.icon(n.ic, 20) + '<span>' + SRB.esc(n.t) + '</span></a>').join('') + '</nav><button type="button" class="btn danger mobile-profile-logout">' + SRB.icon('logout', 20) + ' Keluar</button></section>';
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
