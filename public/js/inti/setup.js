(async()=>{
  'use strict';
  const form=document.getElementById('setup-form'),err=document.getElementById('err'),button=form.querySelector('button');
  const secret=new URLSearchParams(location.hash.slice(1)).get('token');history.replaceState(null,'',location.pathname);
  const error=message=>{err.textContent=message;err.classList.remove('hide');};
  button.disabled=true;
  try{const r=await fetch('/api/auth/status',{cache:'no-store'});if(!r.ok)throw Error('Server belum terhubung.');const status=await r.json();if(status.ready){error('Akun sudah aktif. Silakan masuk melalui halaman login.');return;}if(!secret||!status.setupAvailable){error('Buka tautan aktivasi yang diberikan pengelola server.');return;}button.disabled=false;}catch(e){error(e.message);return;}
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(form.elements.password.value!==form.elements.confirm.value){error('Password tidak sama.');return;}
    button.disabled=true;button.textContent='Mengaktifkan…';button.classList.add('muat');
    try{const r=await fetch('/api/auth/setup',{method:'POST',headers:{'Content-Type':'application/json','X-SRB-Request':'app'},body:JSON.stringify({token:secret,password:form.elements.password.value})});const body=await r.json();if(!r.ok)throw Error(body.error);form.reset();if(window.srbSesi)window.srbSesi.mulai(false,'');location.replace('/');}
    catch(e){error(e.message||'Aktivasi gagal.');button.disabled=false;button.textContent='Aktifkan akun';button.classList.remove('muat');}
  });
})();
