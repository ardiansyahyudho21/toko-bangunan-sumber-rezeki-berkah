import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {createAppServer} from '../server/http.mjs';
import {sqliteDatabase} from '../server/sqlite.mjs';
import {rows,run,digest} from '../server/auth.mjs';
import {validatePassword} from '../server/passwords.mjs';
import {importBackup} from '../scripts/import-backup.mjs';
const password='test-only-owner-password',cashierPassword='test-only-cashier-password',newPassword='test-only-new-password';
async function fixture(t){
  const DB=sqliteDatabase(),env={DB,APP_ORIGIN:'https://toko.test',SETUP_TOKEN:'test-only-setup-token'};
  const server=createAppServer(env);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>server.close(()=>{DB.close();resolve();})));
  const port=server.address().port;
  function request(path,body,cookie='',headers={}){return new Promise((resolve,reject)=>{
    const req=http.request({hostname:'127.0.0.1',port,path,method:body?'POST':'GET',headers:{Host:'toko.test',Origin:env.APP_ORIGIN,'Content-Type':'application/json','X-SRB-Request':'app',Cookie:cookie,...headers}},res=>{
      const parts=[];res.on('data',c=>parts.push(c));res.on('end',()=>{const text=Buffer.concat(parts).toString();let json;try{json=JSON.parse(text);}catch{}resolve({status:res.statusCode,headers:res.headers,text,body:json,cookie:res.headers['set-cookie']?.[0]?.split(';')[0]||''});});
    });req.on('error',reject);req.end(body?JSON.stringify(body):undefined);
  });}
  async function setup(){const r=await request('/api/auth/setup',{token:env.SETUP_TOKEN,password});assert.equal(r.status,200,r.text);return r;}
  async function login(username,pw){return request('/api/auth/login',{username,password:pw});}
  async function op(cookie,operation,args=[]){const b=await request('/api/bootstrap',null,cookie);return request('/api/operation',{operation,args,revision:b.body.revision,requestId:crypto.randomUUID()},cookie);}
  return {DB,env,request,setup,login,op};
}
test('anonymous pages show branded login; forged identity headers and legacy sessions never authenticate',async t=>{
  const f=await fixture(t);const page=await f.request('/');assert.equal(page.status,302);assert.equal(page.headers.location,'/login.html');
  const login=await f.request('/login.html');assert.equal(login.status,200);assert.ok(login.text.includes('Username'));assert.ok(!login.text.includes('ChatGPT'));
  assert.equal((await f.request('/api/bootstrap',null,'srb-local-session=fake',{'oai-authenticated-user-id':'owner','oai-authenticated-user-email':'owner@example.test'})).status,401);
  for(const url of ['/tests/run-tests.js','/package.json','/..%2fserver/auth.mjs','/signin-with-chatgpt'])assert.equal((await f.request(url)).status,404);
  assert.equal((await f.request('/login.html',null,'',{Host:'evil.test'})).status,400);
});
test('activation needs the secret, rejects weak password and concurrent setup permits exactly one owner',async t=>{
  const f=await fixture(t);assert.equal((await f.request('/api/auth/setup',{token:'wrong',password})).status,403);
  assert.equal((await f.request('/api/auth/setup',{token:f.env.SETUP_TOKEN,password:'abc12'})).status,422);
  assert.equal((await f.request('/api/auth/setup',{token:f.env.SETUP_TOKEN,password:'admin123'})).status,422);
  assert.throws(()=>validatePassword('abc1234'),e=>e.status===422);assert.throws(()=>validatePassword('Admin123'),e=>e.status===422);assert.throws(()=>validatePassword('budi.kasir','Budi.Kasir'),e=>e.status===422);assert.doesNotThrow(()=>validatePassword('abc12345x'));assert.doesNotThrow(()=>validatePassword('x'.repeat(72)));assert.doesNotThrow(()=>validatePassword('😀'.repeat(18)));
  assert.throws(()=>validatePassword('x'.repeat(73)),e=>e.status===422);assert.throws(()=>validatePassword('😀'.repeat(19)),e=>e.status===422);
  const results=await Promise.all([f.request('/api/auth/setup',{token:f.env.SETUP_TOKEN,password}),f.request('/api/auth/setup',{token:f.env.SETUP_TOKEN,password})]);assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  assert.equal((await rows(f.DB,'SELECT username FROM auth_credentials')).length,1);
  const cookie=results.find(r=>r.status===200).headers['set-cookie'][0];for(const flag of ['__Host-srb-session=','HttpOnly','Secure','SameSite=Strict','Path=/'])assert.ok(cookie.includes(flag));
  assert.deepEqual((await f.request('/api/auth/status')).body,{ready:true,setupAvailable:false});
  const b=await f.request('/api/bootstrap',null,cookie.split(';')[0]);assert.equal(b.body.session.nama,'M.S Ardiansyah. Y');
});
test('login verifies server hashes; logout revokes its token and enforces origin',async t=>{
  const f=await fixture(t);await f.setup();assert.equal((await f.login('admin','wrong password')).status,401);assert.equal((await f.login('missing',password)).status,401);
  assert.equal((await f.request('/api/auth/login',{username:'admin',password},'',{Origin:'https://evil.test'})).status,403);
  const r=await f.login('ADMIN',password);assert.equal(r.status,200);assert.equal((await f.request('/api/bootstrap',null,r.cookie)).status,200);
  assert.equal((await f.request('/api/auth/logout',{},r.cookie,{Origin:'https://evil.test'})).status,403);
  assert.equal((await f.request('/api/auth/logout',{},r.cookie)).status,200);assert.equal((await f.request('/api/bootstrap',null,r.cookie)).status,401);
  const credentials=await rows(f.DB,'SELECT * FROM auth_credentials');assert.ok(credentials[0].password_hash.startsWith('pbkdf2:sha256:100000:'));assert.ok(!JSON.stringify(credentials).includes(password));
});
test('cashier credentials, owner authorization, server stock, deactivation and reactivation work together',async t=>{
  const f=await fixture(t),owner=(await f.setup()).cookie;
  assert.equal((await f.op(owner,'addUser',[{username:'kasir',nama:'Kasir Toko',role:'kasir',password:cashierPassword}])).status,200);
  const c=(await f.login('kasir',cashierPassword)).cookie;
  assert.equal((await f.op(c,'addUser',[{username:'evil',nama:'Evil',role:'owner',password}])).status,403);
  const product=await f.op(owner,'addProducts',[[{nama:'Semen Uji',kategori:'Semen',satuan:'sak',stok:5,harga_beli:1000,harga_jual:2000,min:1}]]);assert.equal(product.status,200,product.text);
  const checkout=await f.op(c,'checkout',[{items:[{pid:product.body.result[0].id,qty:1,price:1}],metode:'T',bayar:2000}]);assert.equal(checkout.body.result.total,2000);assert.equal(checkout.body.data.products[0].harga_beli,0);
  assert.equal((await f.op(owner,'setUserActive',['kasir',false])).status,200);assert.equal((await f.request('/api/bootstrap',null,c)).status,401);assert.equal((await f.login('kasir',cashierPassword)).status,401);
  await f.op(owner,'setUserActive',['kasir',true]);assert.equal((await f.request('/api/bootstrap',null,c)).status,401);assert.equal((await f.login('kasir',cashierPassword)).status,200);
});
test('password changes require current password and revoke every target session',async t=>{
  const f=await fixture(t),a=(await f.setup()).cookie,b=(await f.login('admin',password)).cookie;
  assert.equal((await f.request('/api/auth/password',{currentPassword:'wrong',password:newPassword},a)).status,401);
  assert.equal((await f.request('/api/auth/password',{currentPassword:password,password:newPassword},a)).status,200);
  for(const old of [a,b])assert.equal((await f.request('/api/bootstrap',null,old)).status,401);
  assert.equal((await f.login('admin',password)).status,401);assert.equal((await f.login('admin',newPassword)).status,200);
});
test('backup, reset and restore cannot replace credentials or elevate a cashier',async t=>{
  const f=await fixture(t),owner=(await f.setup()).cookie;
  await f.op(owner,'addUser',[{username:'kasir',nama:'Kasir',role:'kasir',password:cashierPassword}]);
  const before=await rows(f.DB,'SELECT * FROM auth_credentials');const backup=(await f.request('/api/backup',null,owner)).body;
  for(const text of ['password_hash','pbkdf2:','auth_sessions','credential-managed'])assert.ok(!JSON.stringify(backup).includes(text));
  backup.data.users.find(u=>u.username==='kasir').role='owner';backup.data.members=[{subject:'local:kasir',username:'kasir',role:'owner',active:true}];
  await f.op(owner,'reset',['bersih']);const restored=await f.op(owner,'restore',[JSON.stringify(backup)]);assert.equal(restored.status,200,restored.text);assert.deepEqual(await rows(f.DB,'SELECT * FROM auth_credentials'),before);
  const cashier=await f.login('kasir',cashierPassword);assert.equal((await f.request('/api/bootstrap',null,cashier.cookie)).body.session.role,'kasir');
});
test('login throttling and absolute expiry persist in the database',async t=>{
  const f=await fixture(t),cookie=(await f.setup()).cookie;
  await run(f.DB,'UPDATE auth_sessions SET expires_at=0 WHERE token_hash=?',digest(cookie.split('=')[1]));assert.equal((await f.request('/api/bootstrap',null,cookie)).status,401);
  for(let i=0;i<10;i++)assert.equal((await f.login('unknown','bad')).status,401);
  assert.equal((await f.login('unknown','bad')).status,429);
});
test('migration retains business data and historical usernames while requiring fresh account activation',async t=>{
  const f=await fixture(t),owner=(await f.setup()).cookie;
  await f.op(owner,'addUser',[{username:'kasir',nama:'Kasir Lama',role:'kasir',password:cashierPassword}]);
  await f.op(owner,'addProducts',[[{nama:'Barang Migrasi',kategori:'Cat',satuan:'pcs',stok:9,harga_beli:1000,harga_jual:2000,min:1}]]);
  const backup=(await f.request('/api/backup',null,owner)).body;backup.data.users.find(u=>u.username==='admin').nama='Nama Lama';
  const DB=sqliteDatabase();t.after(()=>DB.close());const summary=await importBackup(DB,JSON.stringify(backup));assert.equal(summary.products,1);
  await assert.rejects(()=>importBackup(DB,JSON.stringify(backup)),/kosong/);
  const env={DB},id={subject:'local:admin',email:'admin@tb-srb.invalid'},api=await import('../server/api.mjs');
  let r=await api.handleApi(new Request('https://migration.test/api/bootstrap'),env,id),b=await r.json();
  assert.equal(b.data.users.find(u=>u.username==='admin').nama,'M.S Ardiansyah. Y');assert.equal(b.data.users.find(u=>u.username==='kasir').aktif,false);assert.equal((await rows(DB,'SELECT username FROM auth_credentials')).length,0);
  r=await api.handleApi(new Request('https://migration.test/api/operation',{method:'POST',headers:{Origin:'https://migration.test','X-SRB-Request':'app','Content-Type':'application/json'},body:JSON.stringify({operation:'addUser',args:[{username:'kasir',nama:'Kasir Toko',role:'kasir',password:cashierPassword}],revision:b.revision,requestId:crypto.randomUUID()})}),env,id);
  b=await r.json();assert.equal(r.status,200,JSON.stringify(b));assert.equal(b.data.users.find(u=>u.username==='kasir').aktif,true);assert.equal(b.data.products[0].stok,9);assert.equal((await rows(DB,'SELECT username FROM auth_credentials'))[0].username,'kasir');
});
test('cashier cannot reset another password; owner reset requires the owner password',async t=>{
  const f=await fixture(t),owner=(await f.setup()).cookie;
  await f.op(owner,'addUser',[{username:'kasir',nama:'Kasir Toko',role:'kasir',password:cashierPassword}]);const c=(await f.login('kasir',cashierPassword)).cookie;
  assert.equal((await f.request('/api/auth/password',{username:'admin',currentPassword:cashierPassword,password:newPassword},c)).status,403);
  assert.equal((await f.request('/api/auth/password',{username:'kasir',currentPassword:cashierPassword,password:newPassword},owner)).status,401);
  assert.equal((await f.request('/api/auth/password',{username:'kasir',currentPassword:password,password:newPassword},owner)).status,200);
  assert.equal((await f.request('/api/bootstrap',null,c)).status,401);assert.equal((await f.login('kasir',newPassword)).status,200);assert.equal((await f.request('/api/bootstrap',null,owner)).status,200);
});

test('migrated admin with a legacy supabase hash recovers with the setup token, other accounts are reset by the owner',async t=>{
  const f=await fixture(t);await f.setup();
  await f.DB.batch([f.DB.prepare("UPDATE auth_credentials SET password_hash='supabase:00000000-0000-4000-8000-000000000000:00000000-0000-4000-8000-000000000001@accounts.example.test' WHERE username='admin'")]);
  assert.equal((await f.login('admin',password)).status,401);
  assert.deepEqual((await f.request('/api/auth/status')).body,{ready:false,setupAvailable:true});
  assert.equal((await f.request('/api/auth/setup',{token:'wrong',password:newPassword})).status,403);
  assert.equal((await f.request('/api/auth/setup',{token:f.env.SETUP_TOKEN,password:'admin123'})).status,422);
  const recovered=await f.request('/api/auth/setup',{token:f.env.SETUP_TOKEN,password:newPassword});assert.equal(recovered.status,200,recovered.text);
  assert.equal((await f.login('admin',password)).status,401);
  assert.equal((await f.login('admin',newPassword)).status,200);
  assert.equal((await f.request('/api/auth/status')).body.ready,true);
  assert.equal((await f.request('/api/auth/setup',{token:f.env.SETUP_TOKEN,password})).status,409);
});
