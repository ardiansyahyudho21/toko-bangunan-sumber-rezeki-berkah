/* compatibility bridge; server owns persistence, identity and business writes. */
(function(S){
  'use strict';
  let data=null,session=null,revision=0,baseline=null,lastError='',busy=false;
  const clone=x=>JSON.parse(JSON.stringify(x));
  const fallback=()=>({v:4,demo:false,products:[],users:[],suppliers:[],customers:[],employees:[],supplierProfiles:[],supplierBills:[],tx:[],masuk:[],koreksi:[],shift:[],cash:[],returns:[],openShifts:[],audit:[],settings:S.defaultSettings()});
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
  const SIAPA='srb.siapa',ingatSiapa=v=>{try{sessionStorage.setItem(SIAPA,v)}catch{}};
  try{install(request('/api/bootstrap'));if(session)ingatSiapa(session.username);}catch(e){lastError=e.message;data=fallback();baseline=clone(data);}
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
  S.serverMode=true;S.revisi=()=>revision;S.serverError=()=>lastError;S.session=()=>session;S.isOwner=()=>session?.role==='owner';
  S.login=()=>{location.href='/login.html';};S.loginLock=()=>0;
  S.logout=()=>{request('/api/auth/logout',{});ingatSiapa('');if(window.srbSesi)window.srbSesi.selesai();location.href='/login.html';};
  /* Halaman yang dibuka lagi lewat tombol kembali tampil seketika dari ingatan browser, lalu dicocokkan dengan server. */
  window.addEventListener('pageshow',async e=>{
    if(!e.persisted||!session)return;const tutup=ke=>{document.documentElement.style.visibility='hidden';ke();};
    let siapa=session.username;try{siapa=sessionStorage.getItem(SIAPA)??siapa}catch{}
    if(siapa==='')return tutup(()=>location.replace('/login.html'));
    if(siapa!==session.username)return tutup(()=>location.reload());
    try{const r=await fetch('/api/revision',{cache:'no-store'});if(r.status===401||r.status===403)return tutup(()=>location.replace('/login.html'));
      if(r.ok&&(await r.json()).revision!==revision&&!busy){install(request('/api/bootstrap'));notify();}}catch{}
  });
  S.P=id=>data.products.find(p=>p.id===id);
  S.db.get=()=>data;
  S.db.reload=()=>{install(request('/api/bootstrap'));};
  S.db.corrupt=()=>null;
  S.db.save=()=>{
    const patch={products:[]};
    for(const p of data.products){const old=baseline.products.find(x=>x.id===p.id);if(!old)throw Error('Gunakan Tambah Barang untuk membuat barang.');if(JSON.stringify(p)!==JSON.stringify(old)){const v={id:p.id};for(const k of ['nama','sku','kategori','merk','jenis','ukuran','motif','satuan','isi_dus','luas_dus','ket','harga_beli','harga_jual','harga_min','min','rak','foto','aktif','jual','warna'])if(JSON.stringify(p[k])!==JSON.stringify(old[k]))v[k]=p[k];patch.products.push(v);}}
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
  for(const name of ['mintaIzinHarga','batalIzin','putuskanIzin','checkout','confirmPayment','receiveBon','closeShift','openShift','addCash','addStockIn','approveStockIn','adjustStock','voidTx','voidStockIn','addProducts','deleteProduct','returnItems','setUserActive','saveCustomer','saveEmployee','potongGaji','deleteCash','deletePotongan','saveSupplier','addSupplierBill','paySupplierBill','titipUpdate','voidSupplierBill','pesanSupplier','terimaPesanan','stokOpname','beriKesempatanBon','cabutKesempatanBon'])S[name]=(...args)=>rpc(name,args);
  /* Cek cepat ke server (tiap 4 detik) selama ada izin harga yang ditunggu: kasir melihat jawaban owner,
     owner melihat permintaan baru tanpa memuat ulang halaman. */
  S.syncNow=async()=>{if(busy||!session)return false;try{const r=await fetch('/api/revision',{cache:'no-store'});if(!r.ok)return false;const v=(await r.json()).revision;if(v===revision)return false;install(request('/api/bootstrap'));notify();return true;}catch{return false;}};
  setInterval(()=>{if(!session||document.hidden)return;const izin=(data&&data.izin)||[];const waiting=session.role==='kepala'||izin.some(z=>z.kasir===session.username&&z.status==='menunggu');if(waiting)S.syncNow();},4000);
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
  const SAVE = /simpan|approve|konfirmasi|ya, uangnya|retur ke|catat retur|terima pembayaran|bayar|lunas|tutup kasir|buka kasir|batalkan|hapus|tambah barang|tambah akun|kirim|^setujui|^tolak|potong gaji|buat kode|kesempatan|^(non)?aktifkan|minta (izin|persetujuan)|unduh cadangan/i;
  const SKIP = '[data-no-save-fx], #ship-m button, .kasir-card, .choice-chip, .tabs button, [data-x]';
  let ov = null, timer = 0;
  const box = () => {
    if (ov) return ov;
    ov = document.createElement('div'); ov.className = 'save-fx'; ov.hidden = true; ov.setAttribute('role', 'status'); ov.setAttribute('aria-live', 'polite');
    ov.innerHTML = '<div class="save-fx-card"><span class="save-fx-spin" aria-hidden="true"></span><span class="save-fx-ok" aria-hidden="true"><svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><b class="save-fx-t">Menyimpan…</b><span class="save-fx-bar" aria-hidden="true"><i></i></span></div>';
    document.body.appendChild(ov); return ov;
  };
  const show = (text, ms) => {
    const o = box(), bar = o.querySelector('.save-fx-bar i'); clearTimeout(timer); o.dataset.st = 'load'; o.querySelector('.save-fx-t').textContent = text || 'Menyimpan…'; o.hidden = false;
    bar.style.transition = 'none'; bar.style.width = '0'; void bar.offsetWidth;
    bar.style.transition = 'width ' + (ms || 800) + 'ms cubic-bezier(.3,.1,.3,1)'; bar.style.width = '92%';
  };
  const done = (ok, text) => { const o = box(); clearTimeout(timer); o.querySelector('.save-fx-bar i').style.width = '100%'; if (!ok) { o.hidden = true; return; } o.dataset.st = 'ok'; o.querySelector('.save-fx-t').textContent = text || 'Tersimpan'; timer = setTimeout(() => { o.hidden = true; }, 700); };
  const later = fn => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(fn, 0)));
  const words = t => /hapus|batalkan/i.test(t) ? { load: 'Menghapus…', ok: 'Terhapus' } : /^setujui/i.test(t) ? { load: 'Menyetujui…', ok: 'Disetujui' } : /^tolak/i.test(t) ? { load: 'Menolak…', ok: 'Ditolak' }
    : /unduh cadangan/i.test(t) ? { load: 'Menyiapkan cadangan…' } : /^minta|buat kode/i.test(t) ? { load: 'Memproses…', ok: 'Berhasil' } : {};
  S.muat = { tampil: show, selesai: done };   // dipakai unduhan Excel
  const PAUSE = 150; // jeda sebentar dengan bilah progres sebelum perubahan diterapkan
  const run = (act, o) => { o = o || {}; const before = S.saveCount || 0; show(o.load, PAUSE); setTimeout(() => later(() => { try { act(); } finally { setTimeout(() => done(o.force || (S.saveCount || 0) > before, o.ok), 0); } }), PAUSE); };
  let replay = false;
  document.addEventListener('submit', e => {
    if (replay || !S.serverMode) return;
    const f = e.target, sb = e.submitter, label = (sb && sb.textContent) || '';
    if (f.id === 'login-form' || (sb && sb.matches(SKIP)) || (label && !SAVE.test(label) && !/simpan|tambah|catat|tutup|buka|bayar/i.test(f.id + ' ' + label))) return;
    e.preventDefault(); e.stopImmediatePropagation();
    run(() => { replay = true; try { f.requestSubmit(sb || undefined); } finally { replay = false; } }, words(label));
  }, true);
  // Ganti tema: tampilkan "Menerapkan…" lalu "Diterapkan".
  document.addEventListener('click', e => {
    const tb = e.target.closest && e.target.closest('[data-theme-choice]');
    if (!tb || replay) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (tb.getAttribute('aria-pressed') === 'true') return;
    run(() => { replay = true; try { tb.click(); } finally { replay = false; } }, { load: 'Menerapkan…', ok: 'Diterapkan', force: true });
  }, true);
  // Unggah foto / QRIS / cadangan: tampilkan proses sampai data tersimpan.
  document.addEventListener('change', e => {
    const fi = e.target; if (!fi || fi.type !== 'file' || !S.serverMode || fi.closest('.qr-bukti, .pay-proof')) return;   // foto bukti baru tersimpan bersama notanya
    const before = S.saveCount || 0, t0 = Date.now(); show('Memproses…', 2500);
    const tick = () => { if ((S.saveCount || 0) > before) return done(true, 'Tersimpan'); if (Date.now() - t0 > 4000) return done(false); setTimeout(tick, 150); };
    setTimeout(tick, 150);
  }, true);
  document.addEventListener('click', e => {
    if (replay || !S.serverMode) return;
    const b = e.target.closest('button'); if (!b || b.type === 'submit' || b.disabled || b.matches(SKIP)) return;
    const t = (b.textContent || b.getAttribute('aria-label') || '').trim();
    if (!SAVE.test(t) || /^kembali|batal$|^tutup$/i.test(t)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    /* Daftar bisa digambar ulang saat putaran tampil: tekan tombol yang sama pada daftar terbaru. */
    const kini = () => b.isConnected || !b.dataset.izin ? b : document.querySelector('[data-izin="' + CSS.escape(b.dataset.izin) + '"][data-act="' + b.dataset.act + '"]');
    run(() => { const k = kini(); if (!k) return; replay = true; try { k.click(); } finally { replay = false; } }, words(t));
  }, true);
})(window.SRB);

/* ===== izin-harga-owner ===== */
/* Panel persetujuan harga untuk Kepala Toko: muncul di pojok layar pada semua halamannya (HP maupun komputer)
   setiap ada kasir yang meminta harga di bawah normal atau potongan nota. Cukup tekan Setujui / Tolak. */
(function(S){
  'use strict';
  if(!S||!S.isKepala)return;
  /* Satu kartu permintaan, dipakai di panel ini dan di halaman Persetujuan Harga. */
  S.kartuIzin=(z,o)=>{
    const e=S.esc,siapa=e(z.kasirNama||o.kasir||z.kasir),p=z.pid&&S.P(z.pid),per=' / '+e(z.unit||''),persen=n=>(Math.round(n*1000)/10).toString().replace('.',',')+'%';
    const judul=z.jenis==='diskon'?'Potongan harga nota':e(z.nama),url=z.jenis==='bon'?'pelanggan.html?q='+encodeURIComponent(z.nama):z.jenis==='diskon'?'':'produk.html?q='+encodeURIComponent(z.sku||z.nama);
    const minta=z.jenis==='bon'?'minta izin BON 1 kali':z.jenis==='diskon'?'minta potongan harga':'minta harga lebih murah';
    const isi=z.jenis==='bon'
      ?[['Riwayat bayar','Kurang baik'],['Kategori pelanggan',e(z.kat)+' (skor '+S.num(z.skor)+')'],z.owed&&['BON belum lunas',S.rp(z.owed)]]
      :z.jenis==='diskon'
      ?[['Total belanja',S.rp(z.sub)],['Potongan diminta',S.rp(z.diskon)+' ('+persen(z.diskon/z.sub)+')',1],['Jadi bayar',S.rp(z.sub-z.diskon)]]
      :[['Harga normal',S.rp(z.normal)+per],['Harga diminta',S.rp(z.harga)+per,1],['Lebih murah',S.rp(z.normal-z.harga)],p&&p.harga_beli&&['Harga modal',S.rp(p.harga_beli)+' / '+e(p.satuan)],z.qty&&['Jumlah beli',S.num(z.qty)+' '+e(z.unit)]];
    if(z.alasan)isi.push(['Alasan',e(z.alasan)]);
    return '<div class="izin-item kz"><div class="kz-atas">'+(url&&o.tautan?'<a href="'+url+'"><b>'+judul+'</b></a>':'<b>'+judul+'</b>')+'<small>'+siapa+' '+minta+' \u00b7 '+e(o.waktu)+'</small></div><dl>'+isi.filter(Boolean).map(x=>'<div'+(x[2]?' class="utama"':'')+'><dt>'+x[0]+'</dt><dd>'+x[1]+'</dd></div>').join('')+'</dl>'+
      (o.aksi?'<div class="izin-act"><button type="button" class="btn sm danger" data-no-icon data-izin="'+e(z.id)+'" data-act="no">Tolak</button><button type="button" class="btn sm green" data-no-icon data-izin="'+e(z.id)+'" data-act="ok">Setujui</button></div>':'')+'</div>';
  };
  let box=null,seen=new Set(),first=true;
  function render(){
    if(!S.isKepala()||!S.izinPending||document.body.dataset.page==='izin')return;
    const list=S.izinPending();
    if(!box){box=document.createElement('section');box.className='izin-panel';box.setAttribute('aria-live','polite');box.setAttribute('aria-label','Permintaan persetujuan harga');document.body.appendChild(box);
      box.addEventListener('click',e=>{const b=e.target.closest('[data-izin]');if(!b)return;const ok=b.dataset.act==='ok';b.disabled=true;try{S.putuskanIzin(b.dataset.izin,ok);S.toast(ok?'Harga disetujui. Kasir bisa melanjutkan pembayaran.':'Permintaan ditolak. Harga di kasir kembali normal.',ok?'ok':'');}catch(err){S.toast(err.message,'err');}render();});}
    box.hidden=!list.length;
    const fresh=list.filter(z=>!seen.has(z.id));fresh.forEach(z=>seen.add(z.id));
    if(fresh.length&&!first){try{navigator.vibrate&&navigator.vibrate(200);}catch{}box.classList.remove('ping');void box.offsetWidth;box.classList.add('ping');}
    first=false;
    box.innerHTML='<h3><a href="izin.html">Perlu persetujuan Anda</a> <span class="badge amber">'+list.length+'</span></h3>'+list.map(z=>S.kartuIzin(z,{aksi:true,waktu:new Date(z.t).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})})).join('');
  }
  window.addEventListener('srb:update',render);
  document.addEventListener('DOMContentLoaded',()=>setTimeout(render,0));
})(window.SRB);
