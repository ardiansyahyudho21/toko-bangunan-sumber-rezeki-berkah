(async()=>{
  'use strict';
  const greeting = document.getElementById('login-greeting');
  const wibHour = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta', hour: 'numeric', hourCycle: 'h23',
  });
  function updateGreeting() {
    const hour = Number(wibHour.format(new Date()));
    let period = 'malam';
    if (hour >= 4 && hour < 11) period = 'pagi';
    else if (hour >= 11 && hour < 15) period = 'siang';
    else if (hour >= 15 && hour < 18) period = 'sore';
    greeting.textContent = 'Selamat ' + period + '!';
  }
  updateGreeting();
  setInterval(updateGreeting, 1000);
  document.addEventListener('visibilitychange', updateGreeting);

  const password = document.getElementById('login-password');
  const toggle = document.getElementById('toggle-password');
  const EYE = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_OFF = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M4 20 20 4"/></svg>';
  const paintToggle = visible => { toggle.innerHTML = visible ? EYE : EYE_OFF;  /* tersembunyi = mata dicoret, terlihat = mata terbuka */ toggle.setAttribute('aria-pressed', String(visible)); toggle.setAttribute('aria-label', visible ? 'Sembunyikan password' : 'Lihat password'); toggle.title = visible ? 'Sembunyikan password' : 'Lihat password'; };
  paintToggle(false);
  const pwBox = password.closest('.lg-in'); if (pwBox) pwBox.appendChild(toggle);   // ikon mata di dalam kolom password
  toggle.addEventListener('click', () => {
    const visible = password.type === 'password';
    password.type = visible ? 'text' : 'password';
    paintToggle(visible);
  });
  /* Layar sambutan singkat setelah berhasil masuk: sapaan, nama, dan bilah progres sebelum halaman dibuka. */
  /* Setelah berhasil masuk, langsung buka halaman tujuan. */
  function welcome(name, target) { try { sessionStorage.setItem('srbSkel', '1'); } catch (e) {} location.replace(target); return new Promise(function () {}); }
  const form=document.getElementById('login-form'),err=document.getElementById('err'),button=form.querySelector('[type=submit]');
  const card=document.querySelector('.lg-card');
  const error=message=>{err.textContent=message;err.classList.remove('hide','ok');err.classList.add('warn');};
  /* Dipasang sebelum menghubungi server, supaya tombol Masuk langsung siap saat kolom sudah terisi otomatis. */
  const pulih=()=>{button.disabled=false;button.textContent='Masuk';button.classList.remove('muat','sukses');};
  addEventListener('pageshow',e=>{if(e.persisted){form.elements.password.value='';pulih();}});   // kembali ke halaman ini lewat tombol kembali
  /* Isi otomatis dari browser hanya mengisi kolom. Masuk tetap menunggu tombol Masuk ditekan (atau Enter),
     walau browser mencoba mengirim formulir sendiri tepat setelah mengisi. */
  const sesi=window.srbSesi;let bersih=Promise.resolve();
  let isi=-1e4,tekan=-1e4;const kini=()=>performance.now();
  form.addEventListener('input',()=>{isi=kini();});
  addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')tekan=kini();},true);
  button.addEventListener('click',e=>{if(e.detail>0)tekan=kini();});
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(button.disabled||(kini()-isi<1500&&kini()-tekan>1000))return;
    button.disabled=true;button.textContent='Memeriksa…';button.classList.add('muat');err.classList.add('hide');
    /* Password dikembalikan ke bentuk tersembunyi supaya tawaran simpan sandi dari HP, iPad, atau browser tetap muncul. */
    password.type='password';paintToggle(false);
    try{await bersih;const r=await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json','X-SRB-Request':'app'},body:JSON.stringify({username:form.elements.username.value,password:form.elements.password.value})});const body=await r.json();if(!r.ok)throw Error(body.error);sesi.mulai();button.textContent='Berhasil, membuka…';button.classList.add('sukses');const jeda=new Promise(s=>setTimeout(s,150));let ke='/';try{const b=await (await fetch('/api/bootstrap',{cache:'no-store'})).json();ke=({owner:'/index.html',kepala:'/stok.html',kasir:'/kasir.html'})[b.session&&b.session.role]||'/';}catch{}await jeda;await welcome('',ke);}
    catch(e){error(e.message||'Tidak dapat masuk. Coba kembali.');pulih();}
  });
  if(location.hash==='#lama'){error('Sesi berakhir karena lama tidak dipakai. Silakan masuk lagi.');err.classList.remove('warn');}
  if(/^#(lama|tab)$/.test(location.hash))history.replaceState(null,'',location.pathname);
  /* Sesi lama hanya dilanjutkan bila tab lain masih terbuka; selain itu diakhiri di server. */
  try{const r=await fetch('/api/bootstrap',{cache:'no-store'});if(r.ok&&!await sesi.sah()){if(!button.disabled)bersih=sesi.putus();await bersih;}
    else if(r.ok){const b=await r.json();await welcome(b.session&&b.session.nama,({owner:'/index.html',kepala:'/stok.html'})[b.session.role]||'/kasir.html');return;}}catch{error('Server belum terhubung. Periksa koneksi Anda.');}
  /* Lupa password: tiga layar (permintaan, verifikasi kode, password baru). */
  const rform=document.getElementById('reset-form'),forgot=document.getElementById('lg-forgot');
  const qform=document.getElementById('req-form'),cform=document.getElementById('code-form');
  const codeBox=document.getElementById('fg-code'),codeIn=cform.elements.code;
  const clean=v=>String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,12);
  const fmt=v=>clean(v).replace(/(.{4})(?=.)/g,'$1-');
  codeBox.insertAdjacentHTML('afterbegin',Array.from({length:12},(_,i)=>'<i class="fg-c"></i>'+(i%4===3&&i<11?'<b>-</b>':'')).join(''));
  const cells=codeBox.querySelectorAll('.fg-c');
  const paint=()=>{const v=clean(codeIn.value),act=document.activeElement===codeIn;cells.forEach((c,i)=>{c.textContent=v[i]||'';c.classList.toggle('on',act&&i===Math.min(v.length,11));});};
  codeIn.addEventListener('input',()=>{codeIn.value=clean(codeIn.value);paint();});
  codeIn.addEventListener('focus',paint);codeIn.addEventListener('blur',paint);
  codeBox.addEventListener('click',()=>codeIn.focus());
  const modes={req:qform,code:cform,reset:rform};
  const show=which=>{form.classList.toggle('hide',which!=='login');Object.keys(modes).forEach(k=>modes[k].classList.toggle('hide',k!==which));
    card.classList.toggle('fg-mode',which!=='login');err.classList.add('hide');
    if(which==='req'){qform.elements.username.value=qform.elements.username.value||form.elements.username.value;qform.elements.username.focus();}
    if(which==='code'){ // username yang sudah diketik di langkah sebelumnya dikunci; untuk menggantinya, kembali ke langkah itu
      const u=cform.elements.username,awal=(emailReset?qform:form).elements.username.value.trim();
      u.value=awal||u.value;u.readOnly=!!awal;u.closest('.fg-f').classList.toggle('kunci',!!awal);(awal?codeIn:u).focus();paint();}
    if(which==='reset')rform.elements.password.focus();};
  let emailReset=false;const showReset=on=>show(on?'code':'login');
  try{const st=await fetch('/api/auth/status',{cache:'no-store'});if(st.ok)emailReset=!!(await st.json()).emailReset;}catch{}
  forgot.addEventListener('click',()=>show(emailReset?'req':'code'));
  document.querySelectorAll('.fg-back').forEach(b=>b.addEventListener('click',()=>{const to=b.dataset.to;show(to==='req'&&!emailReset?'login':to);}));
  document.getElementById('rq-have').addEventListener('click',()=>show('login'));
  document.getElementById('rc-again').addEventListener('click',()=>show(emailReset?'req':'login'));
  const note=(m,ok)=>{error(m);if(ok){err.classList.remove('warn');err.classList.add('ok');}};
  qform.addEventListener('submit',async event=>{
    event.preventDefault();const b=qform.querySelector('[type=submit]');b.disabled=true;b.textContent='Mengirim…';b.classList.add('muat');err.classList.add('hide');
    try{const r=await fetch('/api/auth/recovery/request',{method:'POST',headers:{'Content-Type':'application/json','X-SRB-Request':'app'},body:JSON.stringify({username:qform.elements.username.value})});const body=await r.json();if(!r.ok)throw Error(body.error||'Gagal mengirim permintaan.');
      cform.elements.username.value=qform.elements.username.value;show('code');note(body.message||'Permintaan dikirim ke admin.',true);}
    catch(e){error(e.message||'Gagal mengirim permintaan.');}
    b.disabled=false;b.textContent='Kirim';b.classList.remove('muat');
  });
  cform.addEventListener('submit',event=>{
    event.preventDefault();
    if(clean(codeIn.value).length<12){error('Kode pemulihan harus 12 karakter.');return;}
    show('reset');
  });
  rform.addEventListener('submit',async event=>{
    event.preventDefault();const f=rform.elements,b=rform.querySelector('[type=submit]');
    if(f.password.value!==f.password2.value){error('Password baru tidak sama.');return;}
    b.disabled=true;b.textContent='Memeriksa…';b.classList.add('muat');err.classList.add('hide');
    try{const r=await fetch('/api/auth/recovery/reset',{method:'POST',headers:{'Content-Type':'application/json','X-SRB-Request':'app'},body:JSON.stringify({username:cform.elements.username.value,code:fmt(codeIn.value),password:f.password.value})});const body=await r.json();if(!r.ok)throw Error(body.error||'Gagal mengatur ulang password.');
      form.elements.username.value=cform.elements.username.value;form.elements.password.value='';codeIn.value='';f.password.value='';f.password2.value='';paint();showReset(false);note('Password diperbarui. Silakan masuk dengan password baru.',true);}
    catch(e){error(e.message||'Gagal mengatur ulang password.');}
    b.disabled=false;b.textContent='Simpan';b.classList.remove('muat');
  });
})();
/* Kartu login di layar lebar: kaca cair. Tepi kaca membelokkan foto toko di belakangnya seperti lensa.
   Pembelokan memakai filter SVG yang hanya didukung mesin Chromium; browser lain memakai kaca buram biasa dari rapi.css. */
(()=>{
  const kartu=document.querySelector('.lg-card'),lebar=matchMedia('(min-width:900px)');
  if(!kartu||!window.ResizeObserver||!/Chrome\/\d/.test(navigator.userAgent))return;
  const NS='http://www.w3.org/2000/svg',TEPI=34,GESER=54;let tanda='';
  const peta=(w,h,r)=>{ // peta arah: merah = geser mendatar, hijau = geser tegak, abu-abu = diam
    const c=document.createElement('canvas'),s=.5,W=c.width=Math.round(w*s),H=c.height=Math.round(h*s),x=c.getContext('2d'),g=x.createImageData(W,H),d=g.data;
    for(let j=0,i=0;j<H;j++)for(let k=0;k<W;k++,i+=4){
      const px=(k+.5)/s-w/2,py=(j+.5)/s-h/2,ax=Math.abs(px)-w/2+r,ay=Math.abs(py)-h/2+r;
      let nx,ny,jarak;
      if(ax>0&&ay>0){const p=Math.hypot(ax,ay)||1;nx=ax/p;ny=ay/p;jarak=r-p}else if(ax>ay){nx=1;ny=0;jarak=r-ax}else{nx=0;ny=1;jarak=r-ay}
      const t=Math.max(0,Math.min(1,1-jarak/TEPI)),k2=1-Math.sqrt(Math.max(0,1-t*t));
      d[i]=128-127*k2*nx*Math.sign(px);d[i+1]=128-127*k2*ny*Math.sign(py);d[i+2]=128;d[i+3]=255;
    }
    x.putImageData(g,0,0);return c.toDataURL('image/png');
  };
  const pasang=()=>{
    if(!lebar.matches){document.documentElement.classList.remove('kaca-cair');return}
    const w=kartu.offsetWidth,h=kartu.offsetHeight;if(!w||!h)return;
    if(tanda!==w+'x'+h){tanda=w+'x'+h;
      let svg=document.getElementById('kaca-cair-svg');
      if(!svg){svg=document.createElementNS(NS,'svg');svg.id='kaca-cair-svg';svg.setAttribute('aria-hidden','true');svg.setAttribute('style','position:absolute;width:0;height:0;overflow:hidden');document.body.append(svg)}
      svg.innerHTML='<filter id="kaca-cair" x="0" y="0" width="'+w+'" height="'+h+'" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="9" result="buram"/><feImage href="'+peta(w,h,34)+'" x="0" y="0" width="'+w+'" height="'+h+'" preserveAspectRatio="none" result="peta"/><feDisplacementMap in="buram" in2="peta" scale="'+GESER*2+'" xChannelSelector="R" yChannelSelector="G"/></filter>';}
    document.documentElement.classList.add('kaca-cair');
  };
  new ResizeObserver(pasang).observe(kartu);lebar.addEventListener('change',pasang);pasang();
})();
