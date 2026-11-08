/* pencarian yang bisa diketuk dan riwayat stok mobile. */
(function () {
  'use strict';
  if (!window.SRB) return;
  SRB.mobileNavItems = (items, role) => {
    const keys = role === 'owner' ? ['index', 'kasir', 'stok', 'produk'] : ['kasir', 'riwayat', 'produk', 'bon'];
    const allowed = items.filter(n => n.roles.includes(role));
    return { primary: keys.map(k => allowed.find(n => n.k === k)).filter(Boolean), more: allowed.filter(n => !keys.includes(n.k)) };
  };
  SRB.mountMobileNav = (items, role, page) => {
    const { primary, more } = SRB.mobileNavItems(items, role);
    const short = { index: 'Beranda', kasir: 'Kasir', stok: 'Stok', produk: 'Barang', riwayat: 'Riwayat', bon: 'BON' };
    const nav = document.createElement('nav'); nav.className = 'mobile-bottom-nav'; nav.setAttribute('aria-label', 'Menu utama');
    nav.innerHTML = primary.map(n => '<a href="' + n.href + '"' + (n.k === page ? ' class="active" aria-current="page"' : '') + '>' + SRB.icon(n.ic, 21) + '<span>' + short[n.k] + '</span></a>').join('') + '<button type="button" id="mobile-more" aria-expanded="false" aria-controls="mobile-menu-dialog"' + (more.some(n => n.k === page) ? ' class="active"' : '') + '>' + SRB.icon('menu', 21) + '<span>Lainnya</span></button>';
    const sheet = document.createElement('div'); sheet.className = 'mobile-menu-overlay'; sheet.hidden = true;
    sheet.innerHTML = '<section class="mobile-menu-sheet" id="mobile-menu-dialog" role="dialog" aria-modal="true" aria-labelledby="mobile-menu-title"><header><h2 id="mobile-menu-title">Menu lainnya</h2><button type="button" class="icon-btn" aria-label="Tutup menu">' + SRB.icon('x', 20) + '</button></header><nav aria-label="Menu tambahan">' + more.map(n => '<a href="' + n.href + '"' + (n.k === page ? ' class="active" aria-current="page"' : '') + '>' + SRB.icon(n.ic, 20) + '<span>' + SRB.esc(n.t) + '</span></a>').join('') + '</nav></section>';
    document.body.append(nav, sheet);
    const trigger = nav.querySelector('button'), closeButton = sheet.querySelector('button');
    const close = () => { sheet.hidden = true; trigger.setAttribute('aria-expanded', 'false'); trigger.focus({preventScroll:true}); };
    trigger.addEventListener('click', () => { sheet.hidden = false; trigger.setAttribute('aria-expanded', 'true'); closeButton.focus({preventScroll:true}); });
    closeButton.addEventListener('click', close);
    sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
    document.addEventListener('keydown', e => {
      if (sheet.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key === 'Tab') {
        const focusable = [...sheet.querySelectorAll('button,a[href]')], first = focusable[0], last = focusable[focusable.length - 1];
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
      const card = document.createElement('article'); card.className = 'record-card';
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
