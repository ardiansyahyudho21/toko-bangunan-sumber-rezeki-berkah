import {randomBytes,timingSafeEqual} from 'node:crypto';
const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const COMMON=new Set(['password','password1','password123','admin123','admin1234','administrator','12345678','123456789','1234567890','qwerty123','qwertyui','11111111','00000000','abc12345','iloveyou','tokobangunan','tbsrb123','tbsrb1234','kasir123','kasir1234','owner123','rahasia123']);
export function validatePassword(value,username){
  if(typeof value!=='string'||[...value].length<8)fail(422,'Password minimal 8 karakter.');
  const lower=value.toLowerCase();
  if(COMMON.has(lower)||(typeof username==='string'&&username&&lower===username.toLowerCase()))fail(422,'Password terlalu mudah ditebak. Gunakan kombinasi lain.');
  if(Buffer.byteLength(value)>72)fail(422,'Password maksimal 72 byte sesuai batas layanan login. Gunakan password yang lebih singkat.');
}
// PBKDF2-SHA256 lewat WebCrypto. Cloudflare Workers membatasi iterasi PBKDF2 maksimal 100000,
// dan WebCrypto berjalan native sehingga lebih ringan bagi batas CPU paket gratis daripada scrypt.
const ITERATIONS=100000,enc=new TextEncoder();
let hashing=0;
async function derive(password,saltHex,iterations){
  if(hashing>=2)fail(503,'Layanan masuk sedang sibuk. Coba kembali sebentar lagi.');
  hashing++;
  try{
    const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
    return Buffer.from(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:Buffer.from(saltHex,'hex'),iterations},key,256));
  }finally{hashing--;}
}
export async function hashPassword(password){validatePassword(password);const salt=randomBytes(16).toString('hex');return 'pbkdf2:sha256:'+ITERATIONS+':'+salt+':'+(await derive(password,salt,ITERATIONS)).toString('hex');}
const dummy='pbkdf2:sha256:'+ITERATIONS+':00000000000000000000000000000000:'+('00'.repeat(32));
export async function verifyPassword(password,stored){
  if(typeof password!=='string'||Buffer.byteLength(password)>512)return false;
  const match=/^pbkdf2:sha256:(\d{1,6}):([a-f0-9]{32}):([a-f0-9]{64})$/.exec(stored||'');
  const valid=!!match&&Number(match[1])>=1&&Number(match[1])<=ITERATIONS;
  const parts=valid?match:/^pbkdf2:sha256:(\d+):([a-f0-9]{32}):([a-f0-9]{64})$/.exec(dummy);
  const key=await derive(password,parts[2],Number(parts[1]));
  return timingSafeEqual(key,Buffer.from(parts[3],'hex'))&&valid;
}
