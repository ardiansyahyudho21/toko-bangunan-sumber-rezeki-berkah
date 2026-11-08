import {scrypt,randomBytes,timingSafeEqual} from 'node:crypto';
const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
export function validatePassword(value){
  if(typeof value!=='string'||[...value].length<15||[...value].length>72)fail(422,'Password harus 15–72 karakter. Gunakan frasa panjang yang mudah Anda ingat.');
  if(Buffer.byteLength(value)>72)fail(422,'Password terlalu panjang untuk layanan login. Gunakan frasa yang lebih singkat.');
}
let hashing=0;
async function derive(password,salt){
  if(hashing>=2)fail(503,'Layanan masuk sedang sibuk. Coba kembali sebentar lagi.');
  hashing++;
  try{return await new Promise((resolve,reject)=>scrypt(password,salt,32,{N:32768,r:8,p:3,maxmem:64*1024*1024},(err,key)=>err?reject(err):resolve(key)));}finally{hashing--;}
}
export async function hashPassword(password){validatePassword(password);const salt=randomBytes(16).toString('hex');return 'scrypt:32768:8:3:'+salt+':'+(await derive(password,salt)).toString('hex');}
const dummy='scrypt:32768:8:3:00000000000000000000000000000000:'+('00'.repeat(32));
export async function verifyPassword(password,stored){
  if(typeof password!=='string'||Buffer.byteLength(password)>512)return false;
  const valid=/^scrypt:32768:8:3:[a-f0-9]{32}:[a-f0-9]{64}$/.test(stored||'');
  const parts=(valid?stored:dummy).split(':');const key=await derive(password,parts[4]);
  return timingSafeEqual(key,Buffer.from(parts[5],'hex'))&&valid;
}
