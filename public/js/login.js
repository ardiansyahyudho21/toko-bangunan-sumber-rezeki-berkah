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
  toggle.addEventListener('click', () => {
    const visible = password.type === 'password';
    password.type = visible ? 'text' : 'password';
    toggle.textContent = visible ? 'Sembunyikan password' : 'Lihat password';
    toggle.setAttribute('aria-pressed', String(visible));
  });
  const form=document.getElementById('login-form'),err=document.getElementById('err'),button=form.querySelector('[type=submit]');
  const error=message=>{err.textContent=message;err.classList.remove('hide');};
  try{const r=await fetch('/api/bootstrap',{cache:'no-store'});if(r.ok){const b=await r.json();location.replace(b.session.role==='owner'?'/index.html':'/kasir.html');return;}}catch{error('Server belum terhubung. Periksa koneksi Anda.');}
  form.addEventListener('submit',async event=>{
    event.preventDefault();button.disabled=true;button.textContent='Memeriksa…';err.classList.add('hide');
    try{const r=await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json','X-SRB-Request':'app'},body:JSON.stringify({username:form.elements.username.value,password:form.elements.password.value})});const body=await r.json();if(!r.ok)throw Error(body.error);form.elements.password.value='';location.replace('/');}
    catch(e){error(e.message||'Tidak dapat masuk. Coba kembali.');button.disabled=false;button.textContent='Masuk →';}
  });
})();
