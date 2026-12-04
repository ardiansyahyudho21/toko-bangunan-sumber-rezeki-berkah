(function(S){
 'use strict';if(!S.ok)return;const $=id=>document.getElementById(id),content=$('content');
 const note=document.createElement('div');note.className='storage-note';note.setAttribute('role','status');
 const text=document.createElement('p'),backup=document.createElement('button');backup.type='button';backup.className='btn sm';backup.textContent='Unduh cadangan';backup.onclick=()=>{try{S.backupNow();S.toast('Unduhan cadangan diminta. Pastikan file sudah masuk folder unduhan.');}catch(e){S.toast(e.message,'err');}};
 note.append(text,backup);content.prepend(note);
 const render=()=>{const state=S.writerState(),t=S.settings().lastBackup;note.classList.toggle('writer-warning',!state.allowed);note.style.display=state.allowed?'none':'';text.textContent=state.allowed?'Database server · '+(t?'Unduhan cadangan diminta '+S.fmtDT(t):'Belum dicadangkan'):'Hanya lihat. '+state.reason;backup.disabled=!state.allowed;backup.hidden=!S.isOwner();};
 window.addEventListener('srb:writer',render);window.addEventListener('srb:update',render);render();
 if(window.visualViewport){const keyboard=()=>{document.body.dataset.keyboardOpen=String(window.innerHeight-window.visualViewport.height>150);};window.visualViewport.addEventListener('resize',keyboard);keyboard();}
 // Put the error next to the form and focus it so it remains visible above the mobile keyboard.
 S.formMessage=(el,message)=>{el.textContent=message;if(message){el.tabIndex=-1;el.focus({preventScroll:true});el.scrollIntoView({block:'nearest',behavior:'instant'});}};
 if(document.body.dataset.page==='operasional') {
  for (const prefix of ['cash', 'return']) {
    const method = document.getElementById(prefix + '-method');
    const reference = document.getElementById(prefix + '-ref');
    if (!method || !reference) continue;
    const syncReference = () => {
      const cash = method.value === 'T';
      reference.closest('label').hidden = cash;
      reference.disabled = cash;
    };
    method.addEventListener('change', syncReference);
    method.form.addEventListener('reset', () => queueMicrotask(syncReference));
    syncReference();
  }
 }
 if(document.body.dataset.page==='kasir'){
  const bar = document.createElement('div');
  bar.className = 'shift-state';
  const link = document.createElement('a');
  link.className = 'btn shift-indicator';
  bar.append(link);
  $('mobile-step-title').before(bar);
  const update = () => {
    const active = Boolean(S.activeShift());
    link.dataset.active = String(active);
    link.textContent = active ? 'Kasir aktif' : 'Kasir belum dibuka';
    link.href = active ? 'tutup.html' : 'tutup.html?dari=kasir';
    link.setAttribute('aria-label', active ? 'Kasir aktif, buka pengaturan kasir' : 'Kasir belum dibuka, aktifkan kasir');
  };
  window.addEventListener('srb:update', update);
  update();
 }
 if(document.body.dataset.page==='stok'){
  const q=$('f-q'),hb=$('f-hb'),pInput=$('f-p');
  const box=document.createElement('label');box.className='pack-control full';box.hidden=true;box.innerHTML='<input type="checkbox" id="stock-pack"> Input dalam dus <span id="pack-info"></span><small style="display:block;margin-top:6px">Saat dicentang, isi jumlah dus dan harga beli per dus. Harga per satuan dibulatkan ke rupiah terdekat.</small>';q.closest('label').after(box);
  const check=$('stock-pack'),info=$('pack-info');
  const chosen=()=>S.db.get().products.find(p=>p.sku+' · '+p.nama===pInput.value);
  const update=()=>{const p=chosen();box.hidden=!(p&&p.isi_dus>1&&!['dus','box','roll'].includes(p.satuan.toLowerCase()));if(box.hidden)check.checked=false;info.textContent=p?'· 1 dus = '+S.num(p.isi_dus)+' '+p.satuan:'';};
  check.onchange=()=>{q.value='';hb.value='';q.step=check.checked?'1':S.qtyStep(chosen());q.min=check.checked?'1':'0.01';q.placeholder=check.checked?'Jumlah dus':'Jumlah satuan';hb.placeholder=check.checked?'Harga beli per dus':'Harga beli per satuan';q.focus();};
  pInput.addEventListener('input',()=>{check.checked=false;update();});pInput.addEventListener('change',update);document.addEventListener('click',e=>{if(e.target.closest('.product-results')){check.checked=false;update();}});window.addEventListener('srb:update',update);update();
 }
})(window.SRB);
