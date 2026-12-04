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
