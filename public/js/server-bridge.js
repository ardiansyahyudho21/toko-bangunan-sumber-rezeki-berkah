/* compatibility bridge; server owns persistence, identity and business writes. */
(function(S){
  'use strict';
  let data=null,session=null,revision=0,baseline=null,lastError='',busy=false;
  const clone=x=>JSON.parse(JSON.stringify(x));
  const fallback=()=>({v:4,demo:false,products:[],users:[],suppliers:[],tx:[],masuk:[],koreksi:[],shift:[],cash:[],returns:[],openShifts:[],audit:[],settings:S.defaultSettings()});
  function install(r){if(!r.data)return;data=r.data;baseline=clone(data);session=r.session;revision=r.revision;}
  function request(path,body){
    const x=new XMLHttpRequest();x.open(body?'POST':'GET',path,false);x.setRequestHeader('X-SRB-Request','app');
    if(body)x.setRequestHeader('Content-Type','application/json');
    try{x.send(body?JSON.stringify(body):null);}catch{throw Error('Koneksi server terputus. Periksa riwayat sebelum mengulangi; permintaan yang sama memakai identitas tetap.');}
    let r;try{r=JSON.parse(x.responseText);}catch{throw Error('Server tidak mengirim jawaban aplikasi. Muat ulang setelah masuk.');}
    install(r);
    if(x.status<200||x.status>=300){lastError=r.error||'Permintaan ditolak.';throw Error(lastError);}
    return r;
  }
  try{install(request('/api/bootstrap'));}catch(e){lastError=e.message;data=fallback();baseline=clone(data);}
  function notify(){window.dispatchEvent(new Event('srb:update'));}
  function rpc(operation,args){
    if(busy)throw Error('Tunggu penyimpanan sebelumnya.');
    const credentialOperation=operation==='addUser';
    const key=credentialOperation?'': 'srb.pending:'+session?.username+':'+operation+':'+JSON.stringify(args);
    let requestId;if(!credentialOperation)try{requestId=sessionStorage.getItem(key);}catch{}
    requestId=requestId||crypto.randomUUID();if(!credentialOperation)try{sessionStorage.setItem(key,requestId);}catch{}
    busy=true;
    try{const r=request('/api/operation',{operation,args,revision,requestId});try{sessionStorage.removeItem(key);}catch{}S.saveCount=(S.saveCount||0)+1;notify();return r.result;}
    catch(e){if(data)notify();throw e;}finally{busy=false;}
  }
  S.serverMode=true;S.serverError=()=>lastError;S.session=()=>session;S.isOwner=()=>session?.role==='owner';
  S.login=()=>{location.href='/login.html';};S.loginLock=()=>0;
  S.logout=()=>{request('/api/auth/logout',{});location.href='/login.html';};
  S.P=id=>data.products.find(p=>p.id===id);
  S.db.get=()=>data;
  S.db.reload=()=>{install(request('/api/bootstrap'));};
  S.db.corrupt=()=>null;
  S.db.save=()=>{
    const patch={products:[]};
    for(const p of data.products){const old=baseline.products.find(x=>x.id===p.id);if(!old)throw Error('Gunakan Tambah Barang untuk membuat barang.');if(JSON.stringify(p)!==JSON.stringify(old)){const v={id:p.id};for(const k of ['nama','sku','kategori','merk','jenis','ukuran','motif','satuan','isi_dus','luas_dus','ket','harga_beli','harga_jual','min','rak','foto','aktif'])if(JSON.stringify(p[k])!==JSON.stringify(old[k]))v[k]=p[k];patch.products.push(v);}}
    if(JSON.stringify(data.settings)!==JSON.stringify(baseline.settings))patch.settings=data.settings;
    try{rpc('patch',[patch]);}catch(e){data=clone(baseline);throw e;}
  };
  S.db.reset=mode=>rpc('reset',[mode]);
  S.db.exportJSON=()=>{if(!S.isOwner())throw Error('Hanya owner yang boleh mengunduh cadangan.');return JSON.stringify(request('/api/backup'));};
  S.db.importJSON=txt=>rpc('restore',[txt]);
  const validate=S.validateDB;
  S.validateDB=o=>{const value=clone(/^tbsrb-server(?:-v\d+)?$/.test(o?.format||'')?o.data:o);if(value?.users)value.users.forEach(u=>u.hash='credential-managed');return validate(value);};
  S.db.snapshot=()=>false;
  S.db.snapshotInfo=()=>{try{return request('/api/snapshot-info').snapshot;}catch{return null;}};
  S.db.restoreSnapshot=()=>rpc('restoreSnapshot',[]);
  S.setFoto=url=>{rpc('profile',[url||'']);S.refreshAvatar();};
  S.setNama=nama=>rpc('profile',[{nama}]);
  S.me=()=>data.users.find(u=>u.username===session?.username);
  S.addUser=o=>rpc('addUser',[o]);
  for(const name of ['checkout','confirmPayment','receiveBon','closeShift','openShift','addCash','addStockIn','approveStockIn','adjustStock','voidTx','voidStockIn','addProducts','deleteProduct','returnItems','setUserActive'])S[name]=(...args)=>rpc(name,args);
  S.assertWritable=()=>{if(!session)throw Error('Masuk terlebih dahulu.');if(!navigator.onLine)throw Error('Koneksi internet diperlukan untuk menyimpan.');};
  S.writerState=()=>({allowed:!!session,reason:'Masuk dan hubungkan ke server.'});
  S.backupNow=()=>{
    const txt=S.db.exportJSON(),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'application/json'}));a.download='backup-tb-srb-'+S.dayKey(Date.now())+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    // Record the request time only; the browser cannot prove the file was retained.
    S.settings().lastBackup=Date.now();try{S.db.save();}catch(e){S.toast('Cadangan diminta, tetapi waktu unduhan belum tersimpan: '+e.message,'err');}
  };
  const boot=S.start;
  S.start=()=>{
    if(!session&&document.body.dataset.page!=='login'){location.replace('/login.html');S.ok=false;return false;}
    return boot();
  };
  document.addEventListener('DOMContentLoaded',()=>{
    if(!session)return;
    const banner=document.createElement('div');banner.className='note';banner.id='server-status';banner.setAttribute('role','status');banner.style.cssText='margin:10px 18px';banner.textContent='Masuk sebagai '+session.nama;
    banner.hidden=document.body.dataset.page!=='pengaturan';
    const reveal=()=>{banner.hidden=false;banner.classList.add('warn');};
    (document.querySelector('#content')||document.body).prepend(banner);
    window.addEventListener('offline',()=>{reveal();banner.textContent='Koneksi terputus. Penyimpanan transaksi memerlukan server.';banner.classList.add('warn');});
    window.addEventListener('online',()=>{reveal();banner.textContent='Koneksi tersedia kembali. Muat ulang untuk memeriksa data terbaru.';});
    const check=async()=>{try{const r=await fetch('/api/revision',{cache:'no-store'});if(r.status===401||r.status===403){reveal();banner.textContent='Akses berubah. Muat ulang atau masuk kembali.';return;}if(r.ok&&(await r.json()).revision!==revision){reveal();banner.innerHTML='Data berubah di perangkat lain. <button class="btn sm" type="button">Muat terbaru</button>';banner.querySelector('button').onclick=()=>location.reload();}}catch{}};
    setInterval(check,15000);
  });
})(window.SRB);

/* ===== save-feedback.js ===== */
/* TB SRB - save-feedback.js : saat menyimpan / mengisi data, tampilkan putaran loading di tengah layar,
   lalu ikon centang "Tersimpan". Penyimpanan ke server berjalan sinkron (layar membeku), jadi aksinya
   ditunda dua frame supaya putaran sempat tergambar dulu. */
(function (S) {
  'use strict';
  if (!S) return;
  const SAVE = /simpan|approve|konfirmasi|ya, uangnya|retur ke|catat retur|terima pembayaran|bayar|lunas|tutup kasir|buka kasir|batalkan|hapus|tambah barang|tambah akun|kirim/i;
  const SKIP = '[data-no-save-fx], .kasir-card, .choice-chip, .tabs button, [data-x]';
  let ov = null, timer = 0;
  const box = () => {
    if (ov) return ov;
    ov = document.createElement('div'); ov.className = 'save-fx'; ov.hidden = true; ov.setAttribute('role', 'status'); ov.setAttribute('aria-live', 'polite');
    ov.innerHTML = '<div class="save-fx-card"><span class="save-fx-spin" aria-hidden="true"></span><span class="save-fx-ok" aria-hidden="true"><svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><b class="save-fx-t">Menyimpan…</b></div>';
    document.body.appendChild(ov); return ov;
  };
  const show = () => { const o = box(); clearTimeout(timer); o.dataset.st = 'load'; o.querySelector('.save-fx-t').textContent = 'Menyimpan…'; o.hidden = false; };
  const done = ok => { const o = box(); clearTimeout(timer); if (!ok) { o.hidden = true; return; } o.dataset.st = 'ok'; o.querySelector('.save-fx-t').textContent = 'Tersimpan'; timer = setTimeout(() => { o.hidden = true; }, 1100); };
  const later = fn => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(fn, 0)));
  const run = act => { const before = S.saveCount || 0; show(); later(() => { try { act(); } finally { setTimeout(() => done((S.saveCount || 0) > before), 0); } }); };
  let replay = false;
  document.addEventListener('submit', e => {
    if (replay || !S.serverMode) return;
    const f = e.target, sb = e.submitter, label = (sb && sb.textContent) || '';
    if (f.id === 'login-form' || (sb && sb.matches(SKIP)) || (label && !SAVE.test(label) && !/simpan|tambah|catat|tutup|buka|bayar/i.test(f.id + ' ' + label))) return;
    e.preventDefault(); e.stopImmediatePropagation();
    run(() => { replay = true; try { f.requestSubmit(sb || undefined); } finally { replay = false; } });
  }, true);
  document.addEventListener('click', e => {
    if (replay || !S.serverMode) return;
    const b = e.target.closest('button'); if (!b || b.type === 'submit' || b.disabled || b.matches(SKIP)) return;
    const t = (b.textContent || b.getAttribute('aria-label') || '').trim();
    if (!SAVE.test(t) || /^kembali|batal$|^tutup$/i.test(t)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    run(() => { replay = true; try { b.click(); } finally { replay = false; } });
  }, true);
})(window.SRB);
