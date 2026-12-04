import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import {readStore,readAccess} from './store.mjs';
import {createCredential,checkCredential,changeCredential,discardCredential,validatePassword} from './password-provider.mjs';
const lifetime=8*60*60*1000;
const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
export const localIdentity=username=>({subject:'local:'+username,email:username+'@tb-srb.invalid'});
export const digest=value=>createHash('sha256').update(value).digest('hex');
export const token=()=>randomBytes(32).toString('base64url');
export const authJson=(body,status=200,headers={})=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});
export async function rows(db,sql,...args){return (await db.batch([db.prepare(sql).bind(...args)]))[0].results;}
export async function run(db,sql,...args){return (await db.batch([db.prepare(sql).bind(...args)]))[0].meta.changes;}
export function cookieName(env){return env.DEV_HTTP==='1'?'srb-local-session':'__Host-srb-session';}
export function sessionToken(request,env){const name=cookieName(env)+'=';return (request.headers.get('Cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name))?.slice(name.length)||'';}
function cookie(value,env,age=lifetime/1000){return cookieName(env)+'='+value+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age+(env.DEV_HTTP==='1'?'':'; Secure');}
export function assertOrigin(request,env){
  const origin=env.APP_ORIGIN;
  if(!origin||new URL(request.url).origin!==origin)fail(400,'Alamat server tidak sesuai konfigurasi.');
  if(request.headers.get('Origin')!==origin||request.headers.get('X-SRB-Request')!=='app'||!request.headers.get('Content-Type')?.startsWith('application/json'))fail(403,'Permintaan harus berasal dari aplikasi toko ini.');
}
async function input(request){
  const reader=request.body?.getReader(),chunks=[];let size=0;
  if(reader)while(true){const part=await reader.read();if(part.done)break;size+=part.value.length;if(size>4096){await reader.cancel();fail(413,'Permintaan terlalu besar.');}chunks.push(part.value);}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  try{return JSON.parse(new TextDecoder().decode(bytes));}catch{fail(400,'JSON tidak valid.');}
}
export async function limit(db,key,max,now=Date.now()){
  const window=Math.floor(now/(15*60*1000));
  const r=await db.batch([
    db.prepare('INSERT INTO auth_attempts(key,window,count) VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN window=excluded.window THEN count+1 ELSE 1 END, window=excluded.window').bind(digest(key),window),
    db.prepare('SELECT count FROM auth_attempts WHERE key=?').bind(digest(key)),
    db.prepare('DELETE FROM auth_attempts WHERE window<?').bind(window-2)
  ]);
  if(r[1].results[0].count>max)fail(429,'Terlalu banyak percobaan. Coba kembali dalam 15 menit.');
}
export async function authenticated(request,env){
  const raw=sessionToken(request,env);if(!/^[A-Za-z0-9_-]{43}$/.test(raw))return null;
  const found=await rows(env.DB,'SELECT s.username,s.epoch FROM auth_sessions s JOIN auth_credentials c ON c.username=s.username AND c.epoch=s.epoch WHERE s.token_hash=? AND s.expires_at>? AND c.busy_until<=?',digest(raw),Date.now(),Date.now());
  const foundUser=found[0];if(!foundUser)return null;
  const access=await readAccess(env.DB,'local:'+foundUser.username);if(!access)return null;
  const {user,member}=access;
  return {...localIdentity(user.username),username:user.username,role:member.role,epoch:foundUser.epoch};
}
async function newSession(env,username,epoch){
  const raw=token(),now=Date.now();await env.DB.batch([
    env.DB.prepare('DELETE FROM auth_sessions WHERE expires_at<=?').bind(now),
    env.DB.prepare('INSERT INTO auth_sessions(token_hash,username,epoch,created_at,expires_at) VALUES(?,?,?,?,?)').bind(digest(raw),username,epoch,now,now+lifetime)
  ]);return cookie(raw,env);
}
export async function handleAuth(request,env,initialize){
  let created=null,persisted=false;
  try{
    const path=new URL(request.url).pathname;
    if(path==='/api/auth/status'&&request.method==='GET'){
      const any=(await rows(env.DB,'SELECT username FROM auth_credentials LIMIT 1')).length>0;
      const legacyAdmin=(await rows(env.DB,"SELECT username FROM auth_credentials WHERE username='admin' AND password_hash LIKE 'supabase:%'")).length>0;
      const ready=any&&!legacyAdmin;
      return authJson({ready,setupAvailable:!ready&&!!env.SETUP_TOKEN});
    }
    if(request.method!=='POST')fail(404,'API tidak ditemukan.');
    assertOrigin(request,env);const body=await input(request);
    const ip=env.CLIENT_IP||request.headers.get('CF-Connecting-IP')||'unknown';
    if(path==='/api/auth/logout'){
      await run(env.DB,'DELETE FROM auth_sessions WHERE token_hash=?',digest(sessionToken(request,env)));
      return authJson({ok:true},200,{'Set-Cookie':cookie('',env,0)});
    }
    if(path==='/api/auth/setup'){
      await limit(env.DB,'setup:'+ip,10);
      const supplied=typeof body.token==='string'?body.token:'';
      if(!env.SETUP_TOKEN||!timingSafeEqual(Buffer.from(digest(supplied)),Buffer.from(digest(env.SETUP_TOKEN))))fail(403,'Tautan aktivasi tidak valid.');
      // Pemulihan: akun admin hasil migrasi dari Supabase (hash berawalan "supabase:") boleh membuat password baru dengan token aktivasi.
      const legacyAdmin=(await rows(env.DB,"SELECT username FROM auth_credentials WHERE username='admin' AND password_hash LIKE 'supabase:%'")).length>0;
      if(!legacyAdmin&&(await rows(env.DB,'SELECT username FROM auth_credentials LIMIT 1')).length)fail(409,'Aktivasi sudah selesai. Silakan masuk.');
      if(legacyAdmin){
        const recoveryHash=await createCredential(body.password,env),recoveryEpoch=token();
        const done=await run(env.DB,"UPDATE auth_credentials SET password_hash=?,epoch=?,busy_until=0 WHERE username='admin' AND password_hash LIKE 'supabase:%'",recoveryHash,recoveryEpoch);
        if(!done)fail(409,'Aktivasi sudah selesai. Silakan masuk.');
        await run(env.DB,"DELETE FROM auth_sessions WHERE username='admin' AND epoch<>?",recoveryEpoch);
        return authJson({ok:true},200,{'Set-Cookie':await newSession(env,'admin',recoveryEpoch)});
      }
      const passwordHash=created=await createCredential(body.password,env),epoch=token();
      // A fixed initial username and atomic condition prevent first-visitor takeover.
      const changed=await run(env.DB,"INSERT INTO auth_credentials(username,password_hash,epoch,created_at) SELECT 'admin',?,?,? WHERE NOT EXISTS(SELECT 1 FROM auth_credentials)",passwordHash,epoch,Date.now());
      if(!changed)fail(409,'Aktivasi sudah selesai. Silakan masuk.');
      persisted=true;
      await initialize(localIdentity('admin'));
      return authJson({ok:true},200,{'Set-Cookie':await newSession(env,'admin',epoch)});
    }
    if(path==='/api/auth/login'){
      const username=typeof body.username==='string'?body.username.trim().toLowerCase():'';
      await limit(env.DB,'login-ip:'+ip,30);await limit(env.DB,'login-user:'+username,10);
      const credential=(await rows(env.DB,'SELECT * FROM auth_credentials WHERE username=?',username))[0];
      if(credential?.busy_until>Date.now())fail(503,'Password akun sedang diperbarui. Coba kembali sebentar lagi.');
      const valid=await checkCredential(body.password,credential?.password_hash,env);
      let access=await readAccess(env.DB,'local:'+username);
      if(valid&&username==='admin'&&!access&&!await readStore(env.DB)){await initialize(localIdentity('admin'));access=await readAccess(env.DB,'local:'+username);}
      if(!valid||!access)fail(401,'Username atau password tidak sesuai, atau akun tidak aktif.');
      const role=access.member.role||access.user.role;
      if(['owner','kasir'].includes(body.as)&&body.as!==role)fail(403,body.as==='owner'?'Akun ini bukan akun owner. Pilih "Masuk sebagai Kasir".':'Akun ini akun owner. Pilih "Masuk sebagai Owner".');
      return authJson({ok:true},200,{'Set-Cookie':await newSession(env,username,credential.epoch)});
    }
    if(path==='/api/auth/password'){
      const actor=await authenticated(request,env);if(!actor)fail(401,'Masuk terlebih dahulu.');
      await limit(env.DB,'password:'+actor.username,10);
      const target=typeof body.username==='string'?body.username.trim().toLowerCase():actor.username;
      if(target!==actor.username&&actor.role!=='owner')fail(403,'Hanya owner yang boleh mengganti password akun lain.');
      const current=(await rows(env.DB,'SELECT password_hash,epoch FROM auth_credentials WHERE username=?',actor.username))[0];
      if(!await checkCredential(body.currentPassword,current?.password_hash,env))fail(401,'Password akun Anda tidak sesuai.');
      const targetCredential=(await rows(env.DB,'SELECT username,password_hash FROM auth_credentials WHERE username=?',target))[0];
      if(!targetCredential)fail(422,'Akun belum memiliki login.');
      validatePassword(body.password,target);const hash=targetCredential.password_hash,epoch=token();
      const r=await env.DB.batch([
        env.DB.prepare('UPDATE auth_credentials SET epoch=?,busy_until=? WHERE username=? AND busy_until<=? AND EXISTS(SELECT 1 FROM auth_credentials WHERE username=? AND epoch=?)').bind(epoch,Date.now()+60000,target,Date.now(),actor.username,actor.epoch),
        env.DB.prepare('DELETE FROM auth_sessions WHERE username=? AND EXISTS(SELECT 1 FROM auth_credentials WHERE username=? AND epoch=?)').bind(target,target,epoch)
      ]);
      if(!r[0].meta.changes)fail(409,'Akses berubah. Masuk kembali.');
      try{
        const replacement=await changeCredential(hash,body.password,env);
        const changed=await run(env.DB,'UPDATE auth_credentials SET password_hash=?,busy_until=0 WHERE username=? AND epoch=?',replacement,target,epoch);
        if(!changed)fail(409,'Akses berubah. Periksa login sebelum mencoba kembali.');
      }finally{await run(env.DB,'UPDATE auth_credentials SET busy_until=0 WHERE username=? AND epoch=?',target,epoch);}
      return authJson({ok:true,signInAgain:target===actor.username},200,target===actor.username?{'Set-Cookie':cookie('',env,0)}:{});
    }
    fail(404,'API tidak ditemukan.');
  }catch(error){if(created&&!persisted)await discardCredential(created,env);return authJson({error:error.status?error.message:'Layanan masuk belum dapat memproses permintaan.'},error.status||500);}
}
