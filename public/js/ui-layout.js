/* ===== mobile-style.js ===== */
(()=>{'use strict';if(!window.SRB?.ok)return;
const title=document.querySelector('.topbar h1');if(title){const brand=document.createElement('div');brand.className='mobile-brand';const img=document.createElement('img');img.src='assets/logo-srb.png';img.alt='TB SRB';const text=document.createElement('div');const strong=document.createElement('strong');strong.textContent=SRB.settings().toko.nama;const small=document.createElement('span');small.textContent=title.textContent; text.append(strong,small);brand.append(img,text);title.before(brand);}
if(document.body.dataset.page!=='index')return;
const home=document.createElement('section');home.className='mobile-home';home.setAttribute('aria-label','Ringkasan toko');home.innerHTML='<div class="mobile-role">'+SRB.icon('user',18)+'<span>Owner toko</span></div><article class="mobile-hero"><p>Penjualan hari ini</p><strong id="mobile-sales">Rp 0</strong><span id="mobile-sales-note"></span><a href="kasir.html">'+SRB.icon('cart',22)+' Buka kasir <b>›</b></a></article><form class="mobile-search" action="produk.html"><label for="mobile-product-query">Cari barang</label><div><input id="mobile-product-query" name="q" placeholder="Nama, merek, atau kode barang"><button class="btn primary" type="submit">Cari</button></div></form>';
document.getElementById('page-content').prepend(home);
function refresh(){const now=Date.now(),s=SRB.sumTx(SRB.txBetween(SRB.startOfDay(now),now+1));const pending=SRB.pendingPayments().filter(x=>x.t>=SRB.startOfDay(now)).length;document.getElementById('mobile-sales').textContent=SRB.rp(s.omzet);document.getElementById('mobile-sales-note').textContent=s.n + ' nota dihitung dalam penjualan' + (pending ? ' · ' + pending + ' menunggu konfirmasi' : '');}refresh();window.addEventListener('srb:update',refresh);
})();
/* ===== mobile-simple.js ===== */
(()=>{'use strict';if(!window.SRB?.ok)return;
const page=document.body.dataset.page,media=matchMedia('(max-width:600px)');let dispose=()=>{};
const names={index:'Beranda',produk:'Barang',stok:'Barang & Stok',bon:'Piutang pelanggan',riwayat:'Riwayat penjualan',operasional:'Uang Toko & Retur',tutup:'Buka / Tutup Kasir',laporan:'Laporan penjualan',pengaturan:'Pengaturan toko',kasir:'Kasir penjualan'};
function mount(){dispose();if(!media.matches)return;const undo=[],added=[],watchers=[];const place=(node,parent)=>{if(!node)return;const marker=document.createComment('posisi elemen');node.before(marker);parent.append(node);undo.push(()=>marker.replaceWith(node));};
const add=(tag,cls,parent)=>{const el=document.createElement(tag);el.className=cls;parent.append(el);added.push(el);return el;};
const label=document.querySelector('.mobile-brand span');const oldTitle=label?.textContent;if(label)label.textContent=names[page]||oldTitle;
const content=document.getElementById('page-content');
if(page==='index'){
 const home=document.querySelector('.mobile-home');
 const attention=document.getElementById('attention-list').closest('section');
 place(attention,home.querySelector('.mobile-hero').parentNode);
 home.querySelector('.mobile-hero').after(attention);
 const other=add('details','simple-extra simple-reports',content);other.innerHTML='<summary>Lihat dashboard lengkap dan cadangan <span>Grafik, nota terakhir dan salinan data</span></summary>';
 [...content.children].filter(e=>![home,attention,other].includes(e)).forEach(e=>place(e,other));
 const filter=()=>{document.querySelectorAll('#attention-list>a').forEach(a=>{a.hidden=Number(a.querySelector('b')?.textContent)===0;});};filter();window.addEventListener('srb:update',filter);undo.push(()=>{window.removeEventListener('srb:update',filter);document.querySelectorAll('#attention-list>a').forEach(a=>a.hidden=false);});
}
if(page==='produk' && document.getElementById('rows')){
 const rows=document.getElementById('rows'),wrap=rows.closest('.tbl-wrap');
 wrap.classList.add('simple-product-table');
 undo.push(()=>wrap.classList.remove('simple-product-table'));
 const list=add('div','simple-product-list',wrap.parentNode);
 wrap.after(list);
 function render() {
   list.replaceChildren();
   const headers=[...document.querySelectorAll('#thead th')].map(th=>th.textContent.trim().toLowerCase());
   const products=new Map(SRB.db.get().products.map(product=>[product.sku,product]));
   for(const row of rows.rows){
     if(row.cells.length===1){
       const empty=document.createElement('p');
       empty.textContent=row.textContent;
       list.append(empty);
       continue;
     }
     const item=row.cells[0];
     const edit=row.querySelector('button');
     const product=products.get(item.querySelector('small')?.textContent.split(' · ')[0]);
     const card=document.createElement(edit?'button':'article');
     if(edit){
       card.type='button';
       card.addEventListener('click',()=>edit.click());
     }
     card.className='audit-product-row';
     const photo=item.querySelector('img');
     if(photo)card.append(photo.cloneNode(true));
     const title=document.createElement('span');
     title.className='audit-product-title';
     const name=document.createElement('strong');
     name.textContent=item.querySelector('b')?.textContent || item.textContent;
     const price=document.createElement('span');
     const priceCell=row.cells[headers.indexOf('harga jual')];
     price.textContent=product ? SRB.rp(product.harga_jual)+' / '+product.satuan : [...(priceCell?.childNodes||[])].map(node=>node.textContent.trim()).filter(Boolean).join(' ');
     title.append(name,price);
     card.append(title);
     const stock=document.createElement('span');
     stock.className='audit-product-stock';
     stock.textContent=product ? SRB.num(product.stok)+' '+product.satuan : row.cells[headers.indexOf('stok')]?.textContent;
     const badge=row.cells[headers.indexOf('status')]?.querySelector('.badge');
     if(badge)stock.append(badge.cloneNode(true));
     card.append(stock);
     list.append(card);
   }
 }
 render();
 const observer=new MutationObserver(render);
 observer.observe(rows,{childList:true});
 watchers.push(observer);
 const tools=add('details','simple-extra simple-product-tools',document.querySelector('.toolbar'));tools.innerHTML='<summary>Impor, unduh dan foto</summary>';for(const selector of ['#xlsx','#imp-wrap','#imp-tpl','a[href="foto-produk.html"]'])place(document.querySelector(selector),tools);
}
if(page==='pengaturan'){
 const sections=[...content.querySelectorAll('section.card')];
 for(const section of sections){
   const heading=section.querySelector(':scope > .card-h h2');
   if(!heading)continue;
   const panel=document.createElement('details');
   panel.className='audit-settings-panel';
   panel.open=location.hash === '#' + section.id && !!section.id;
   const summary=document.createElement('summary');
   summary.textContent=heading.textContent.trim();
   panel.append(summary);
   section.before(panel);
   panel.append(section);
   undo.push(()=>panel.replaceWith(section));
 }
}
const seenDialogs=new WeakSet();const simplifyDialog=()=>{const input=document.getElementById('e-nama');const dialog=input?.closest('.modal');if(!dialog||seenDialogs.has(dialog))return;seenDialogs.add(dialog);const grid=input.closest('.form-grid');const extra=add('details','simple-extra full',grid);extra.innerHTML='<summary>Detail tambahan dan foto <span>Merek, ukuran, batas stok dan lokasi rak</span></summary>';for(const id of ['e-katbaru','e-merk','e-jenis','e-ukuran','e-motif','e-isi','e-luas','e-min','e-rak','e-ket'])place(document.getElementById(id)?.closest('label'),extra);place(grid.querySelector('.photo-editor'),extra);};const modalWatcher=new MutationObserver(simplifyDialog);modalWatcher.observe(document.body,{childList:true});watchers.push(modalWatcher);simplifyDialog();
const extraNav=document.querySelector('.mobile-menu-sheet nav');if(extraNav){for(const a of extraNav.querySelectorAll('a')){const span=a.querySelector('span'),key=a.getAttribute('href').split('.')[0];if(span&&names[key]){const old=span.textContent;span.textContent=names[key];undo.push(()=>span.textContent=old);}}}
dispose=()=>{watchers.forEach(w=>w.disconnect());undo.reverse().forEach(fn=>fn());added.forEach(n=>n.remove());if(label)label.textContent=oldTitle;dispose=()=>{};};}
mount();media.addEventListener('change',mount);
})();
/* ===== swipe-back.js ===== */
/* Hanya aktif di halaman yang punya alur kembali bertahap. */
if (/^(operasional|produk|stok|tutup)$/.test((document.body && document.body.dataset.page) || '')) {
/* TB SRB - swipe-back.js : geser layar ke samping untuk kembali ke halaman awal fitur
   (sama dengan menekan tombol "← Kembali" yang sedang terlihat). */
(function () {
  'use strict';
  const SEL = '#stock-back, .ops-back, .kasir-back:not(.kasir-up), .kasir-up';
  const visible = el => el && el.offsetParent !== null && getComputedStyle(el).display !== 'none';
  const scrollsX = el => { for (let n = el; n && n !== document.body; n = n.parentElement) { if (n.scrollWidth > n.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true; } return false; };
  let x0 = 0, y0 = 0, t0 = 0, ok = false;
  document.addEventListener('touchstart', e => {
    if (e.touches.length !== 1 || document.querySelector('dialog[open], .mobile-menu-overlay:not([hidden])')) { ok = false; return; }
    const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now();
    ok = !e.target.closest('input, textarea, select, [contenteditable]') && !scrollsX(e.target);
  }, { passive: true });
  document.addEventListener('touchend', e => {
    if (!ok) return; ok = false;
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    if (Math.abs(dx) < 90 || Math.abs(dy) > 60 || Date.now() - t0 > 700) return;
    const back = [...document.querySelectorAll(SEL)].find(visible);
    if (back) back.click();
  }, { passive: true });
})();
}
/* ===== btn-icons.js ===== */
/* TB SRB - btn-icons.js : tombol yang masih polos (tanpa ikon) diberi ikon sesuai tulisannya,
   supaya fungsinya cepat dikenali. Tab filter dan tombol halaman (‹ ›) tidak diubah. */
(function (S) {
  'use strict';
  if (!S || !S.icon) return;
  const back = '<svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';
  const RULES = [
    [/kembali|^←/i, 'back'],
    [/whatsapp/i, 'wa'],
    [/retur/i, 'undo'],
    [/keranjang/i, 'cart'],
    [/kosongkan/i, 'x'],
    [/tampilkan lebih|lebih banyak/i, 'more'],
    [/stok masuk|sell in/i, 'plus'],
    [/detail|kwitansi/i, 'file'],
    [/reset|mulai dari nol/i, 'refresh'],
    [/belanja|restok/i, 'list'],
    [/cocokkan stok|stok fisik/i, 'clipboard'],
    [/unduh|excel|csv|cadangan/i, 'download'],
    [/import|impor|unggah/i, 'upload'],
    [/template/i, 'file'],
    [/cetak|print/i, 'printer'],
    [/simpan/i, 'save'],
    [/tambah/i, 'plus'],
    [/batalkan|batal|hapus/i, 'x'],
    [/kirim/i, 'send'],
    [/foto/i, 'image'],
    [/ubah|edit/i, 'edit'],
    [/cari/i, 'search'],
    [/tutup kasir/i, 'lock'],
    [/buka kasir/i, 'power'],
    [/bayar|pelunasan|cicil/i, 'wallet'],
    [/konfirmasi|lunas|setujui|terima/i, 'check'],
    [/salin/i, 'clipboard'],
    [/password|sandi/i, 'lock'],
    [/keluar/i, 'logout'],
    [/riwayat|nota/i, 'file'],
    [/muat ulang|perbarui|segarkan/i, 'refresh'],
    [/laporan|grafik/i, 'chart'],
    [/pengaturan|atur/i, 'sliders']
  ];
  const SKIP = '.theme-pick button, [data-theme-choice], .tabs button, .view-tabs button, .choice-chip, .kasir-card, .return-pick-i, .mobile-bottom-nav *, .pager button, [data-no-icon]';
  const decorate = b => {
    if (b.matches(SKIP) || b.querySelector('svg, img')) return;
    const txt = b.textContent.trim(); if (!txt || txt.length < 3 || /^[‹›«»<>+\-−]$/.test(txt)) return;
    const r = RULES.find(([re]) => re.test(txt)); if (!r) return;
    if (r[1] === 'back') { if (b.closest('.modal-f')) { b.insertAdjacentHTML('afterbegin', back); return; } const lbl = txt.replace(/^←\s*/, ''); b.innerHTML = back; b.classList.add('back-ic'); b.setAttribute('aria-label', lbl); b.title = lbl; return; }
    if (r[1] === 'undo') { b.insertAdjacentHTML('afterbegin', '<svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg>'); return; }
    if (r[1] === 'more') { b.insertAdjacentHTML('afterbegin', '<svg class="ic" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'); return; }
    if (r[1] === 'wa') { b.insertAdjacentHTML('afterbegin', '<img src="assets/whatsapp.png" alt="" width="20" height="20" class="wa-ic">'); return; }
    b.insertAdjacentHTML('afterbegin', S.icon(r[1], 16));
  };
  const run = root => (root.querySelectorAll ? root : document).querySelectorAll('button.btn, a.btn, label.btn').forEach(decorate);
  let queued = false;
  const schedule = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; run(document); }); };
  const start = () => { run(document); new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, characterData: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(window.SRB);
/* ===== back-dock.js ===== */
/* Tombol kembali ditempel di samping judul bagian yang sedang tampil. */
(() => {
  const vis = e => !!(e && (e.offsetWidth || e.offsetHeight));
  const marks = new Map();
  const dock = () => {
    document.querySelectorAll('.btn.back-ic').forEach(b => {
      if (b.id === 'mobile-back' || b.id === 'pay-back' || b.closest('.modal-f')) return;
      let m = marks.get(b);
      if (!m) { m = document.createComment('back'); b.before(m); marks.set(b, m); }
      let n = m.nextSibling, h = null;
      for (; n; n = n.nextSibling) {
        if (n === b || n.nodeType !== 1 || !vis(n)) continue;
        h = [...n.querySelectorAll('.card-h h2, h2, .kasir-q, h3')].find(vis);
        if (h) break;
      }
      if (h) {
        if (b.parentElement !== h.parentElement || b.nextElementSibling !== h) {
          h.parentElement.classList.add('has-back'); h.before(b);
        }
      } else if (b.previousSibling !== m) m.after(b);
    });
  };
  let q = 0;
  const later = () => { if (!q) q = requestAnimationFrame(() => { q = 0; dock(); }); };
  addEventListener('hashchange', later); addEventListener('click', () => setTimeout(later, 30), true);
  addEventListener('DOMContentLoaded', later); addEventListener('load', later);
  new MutationObserver(later).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'data-ops', 'data-mode'], childList: true });
})();
