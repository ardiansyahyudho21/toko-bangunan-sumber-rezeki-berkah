(async()=>{
  'use strict';const form=document.getElementById('password-form'),message=document.getElementById('message'),button=form.querySelector('button');
  const show=text=>{message.textContent=text;message.classList.remove('hide');};
  form.addEventListener('submit',async event=>{event.preventDefault();const fields=form.elements;if(fields.password.value!==fields.confirm.value){show('Password tidak sama.');return;}const tulisan=button.innerHTML;button.disabled=true;button.textContent='Menyimpan…';button.classList.add('muat');
    try{const r=await fetch('/api/auth/password',{method:'POST',headers:{'Content-Type':'application/json','X-SRB-Request':'app'},body:JSON.stringify({username:fields.username.value,currentPassword:fields.currentPassword.value,password:fields.password.value})});const body=await r.json();if(!r.ok)throw Error(body.error);form.reset();if(body.signInAgain){location.replace('/login.html');return;}show('Password disimpan. Pengguna perlu masuk kembali.');}
    catch(e){show(e.message||'Password belum tersimpan.');}finally{button.disabled=false;button.innerHTML=tulisan;button.classList.remove('muat');}
  });
  try{const response=await fetch('/api/bootstrap',{cache:'no-store'});if(!response.ok){location.replace('/login.html');return;}const b=await response.json();document.getElementById('who').textContent='Masuk sebagai '+b.session.nama;
    for(const u of b.data.users.filter(u=>b.session.role==='owner'||u.username===b.session.username)){const option=document.createElement('option');option.value=u.username;option.textContent=u.nama+' ('+u.username+')';option.selected=u.username===b.session.username;document.getElementById('users').append(option);}
  }catch{show('Server belum terhubung.');button.disabled=true;return;}
})();
