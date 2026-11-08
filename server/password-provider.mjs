import {randomUUID} from 'node:crypto';
import {hashPassword,verifyPassword,validatePassword} from './passwords.mjs';
export {validatePassword};
const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const reference=value=>/^supabase:([a-f0-9-]{36}):([a-f0-9-]{36}@accounts\.tokobangunansrb\.my\.id)$/.exec(value||'');
function configuration(env){
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(env.SUPABASE_URL||'')||!env.SUPABASE_SECRET_KEY||!env.SUPABASE_PUBLISHABLE_KEY)fail(503,'Layanan login belum dikonfigurasi.');
}
async function provider(env,path,method,body,admin=false){
  configuration(env);const key=admin?env.SUPABASE_SECRET_KEY:env.SUPABASE_PUBLISHABLE_KEY;
  let response;try{response=await (env.AUTH_FETCH||fetch)(env.SUPABASE_URL+'/auth/v1'+path,{method,headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});}catch{fail(503,'Layanan login belum terhubung. Coba kembali.');}
  let data;try{data=await response.json();}catch{fail(503,'Layanan login tidak mengirim jawaban yang valid.');}
  if(response.status===429)fail(429,'Terlalu banyak permintaan login. Coba kembali sebentar lagi.');
  if(response.status>=500)fail(503,'Layanan login sedang tidak tersedia.');
  return {ok:response.ok,data};
}
export async function createCredential(password,env){
  validatePassword(password);if(env.AUTH_PROVIDER!=='supabase')return hashPassword(password);
  const email=randomUUID()+'@accounts.tokobangunansrb.my.id';
  const r=await provider(env,'/admin/users','POST',{email,password,email_confirm:true,app_metadata:{application:'tb-srb'}},true);
  const user=r.data.user||r.data;
  if(!r.ok||!/^[-a-f0-9]{36}$/.test(user.id||'')||user.email!==email)fail(503,'Akun belum berhasil dibuat oleh layanan login.');
  return 'supabase:'+user.id+':'+email;
}
export async function checkCredential(password,stored,env){
  if(env.AUTH_PROVIDER!=='supabase')return verifyPassword(password,stored);
  if(typeof password!=='string'||Buffer.byteLength(password)>512)return false;
  const ref=reference(stored),email=ref?.[2]||'00000000-0000-4000-8000-000000000000@accounts.tokobangunansrb.my.id';
  const r=await provider(env,'/token?grant_type=password','POST',{email,password});
  return !!(ref&&r.ok&&r.data.user?.id===ref[1]&&r.data.user?.email===email);
}
export async function changeCredential(stored,password,env){
  validatePassword(password);if(env.AUTH_PROVIDER!=='supabase')return hashPassword(password);
  const ref=reference(stored);if(!ref)fail(503,'Akun login tidak valid.');
  const r=await provider(env,'/admin/users/'+ref[1],'PUT',{password},true),user=r.data.user||r.data;
  if(!r.ok||user.id!==ref[1])fail(503,'Password belum dapat dikonfirmasi. Periksa login sebelum mencoba kembali.');
  return stored;
}
export async function discardCredential(stored,env){
  const ref=reference(stored);if(env.AUTH_PROVIDER!=='supabase'||!ref)return;
  try{await provider(env,'/admin/users/'+ref[1],'DELETE',{},true);}catch{
    // An unbound provider account cannot authorize a store session. It may be
    // removed later from the dedicated project's Auth users if cleanup failed.
  }
}
