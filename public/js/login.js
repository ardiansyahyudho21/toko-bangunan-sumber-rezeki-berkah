(async()=>{
  'use strict';
  const form=document.getElementById('login-form'),err=document.getElementById('err'),button=form.querySelector('button');
  const error=message=>{err.textContent=message;err.classList.remove('hide');};
  try{const r=await fetch('/api/bootstrap',{cache:'no-store'});if(r.ok){const b=await r.json();location.replace(b.session.role==='owner'?'/index.html':'/kasir.html');return;}}catch{error('Server belum terhubung. Periksa koneksi Anda.');}
  form.addEventListener('submit',async event=>{
    event.preventDefault();button.disabled=true;button.textContent='Memeriksa…';err.classList.add('hide');
    try{const r=await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json','X-SRB-Request':'app'},body:JSON.stringify({username:form.elements.username.value,password:form.elements.password.value})});const body=await r.json();if(!r.ok)throw Error(body.error);form.elements.password.value='';location.replace('/');}
    catch(e){error(e.message||'Tidak dapat masuk. Coba kembali.');button.disabled=false;button.textContent='Masuk →';}
  });
})();
