import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../server/worker.mjs';
import {sqliteDatabase} from '../server/sqlite.mjs';
import {rows,run} from '../server/auth.mjs';
const password='tb1234',newPassword='test-only-updated-password';
function fixture(t){
  const DB=sqliteDatabase();t.after(()=>DB.close());const accounts=new Map(),state={fail:false,wrongIdentity:false,onCreate:null,onChange:null};
  const env={DB,AUTH_PROVIDER:'supabase',APP_ORIGIN:'https://toko.test',SUPABASE_URL:'https://tb-srb-test.supabase.co',SUPABASE_PUBLISHABLE_KEY:'test-anon-key',SUPABASE_SECRET_KEY:'test-service-key',SETUP_TOKEN:'test-setup-token',ASSETS:{fetch:async()=>new Response('<h1>TB SRB</h1>',{headers:{'Content-Type':'text/html'}})}};
  env.AUTH_FETCH=async(url,options)=>{
    assert.equal(new URL(url).origin,env.SUPABASE_URL);const path=new URL(url).pathname,body=JSON.parse(options.body);
    if(state.fail)return Response.json({error:'unavailable'},{status:503});
    if(path.endsWith('/token')){
      assert.equal(options.headers.apikey,env.SUPABASE_PUBLISHABLE_KEY);const user=accounts.get(body.email);
      if(!user||body.password!==user.password)return Response.json({error:'invalid'},{status:400});
      return Response.json({user:{id:state.wrongIdentity?crypto.randomUUID():user.id,email:body.email},access_token:'must-never-reach-client',refresh_token:'must-never-reach-client'});
    }
    assert.equal(options.headers.apikey,env.SUPABASE_SECRET_KEY);
    if(options.method==='POST'){
      assert.equal(body.email_confirm,true);const id=crypto.randomUUID();accounts.set(body.email,{id,password:body.password});await state.onCreate?.();return Response.json({id,email:body.email});
    }
    const id=path.split('/').at(-1),entry=[...accounts].find(([,user])=>user.id===id);assert.ok(entry);
    if(options.method==='DELETE'){accounts.delete(entry[0]);return Response.json({});}
    await state.onChange?.();entry[1].password=body.password;return Response.json({id,email:entry[0]});
  };
  async function request(path='/api/bootstrap',body,cookie='',headers={}){
    const result=await worker.fetch(new Request(env.APP_ORIGIN+path,{method:body?'POST':'GET',headers:{Origin:env.APP_ORIGIN,'Content-Type':'application/json','X-SRB-Request':'app','CF-Connecting-IP':'192.0.2.10',Cookie:cookie,...headers},...(body?{body:JSON.stringify(body)}:{})}),env);
    const text=await result.text();let value;try{value=JSON.parse(text);}catch{}return {status:result.status,body:value,text,cookie:result.headers.get('Set-Cookie')?.split(';')[0]||''};
  }
  const login=(username,pw=password)=>request('/api/auth/login',{username,password:pw});
  async function setup(){const r=await request('/api/auth/setup',{token:env.SETUP_TOKEN,password});assert.equal(r.status,200,r.text);return r.cookie;}
  async function op(cookie,operation,args=[]){const b=await request('/api/bootstrap',null,cookie);return request('/api/operation',{operation,args,revision:b.body.revision,requestId:crypto.randomUUID()},cookie);}
  return {DB,env,accounts,state,request,login,setup,op};
}
test('Cloudflare + Supabase username login keeps provider secrets and tokens off every client response',async t=>{
  const f=fixture(t);assert.equal((await f.request('/')).status,302);assert.equal((await f.request('/api/bootstrap',null,'',{'oai-authenticated-user-id':'admin','oai-authenticated-user-email':'admin@example.test'})).status,401);
  for(const origin of ['http://tokobangunansrb.my.id','http://www.tokobangunansrb.my.id','https://www.tokobangunansrb.my.id']){
    const r=await worker.fetch(new Request(origin+'/kasir.html?mode=test'),{...f.env,APP_ORIGIN:'https://tokobangunansrb.my.id'});assert.equal(r.status,301);assert.equal(r.headers.get('Location'),'https://tokobangunansrb.my.id/kasir.html?mode=test');
  }
  const owner=await f.setup();const login=await f.login('admin');assert.equal(login.status,200);assert.ok(login.cookie.startsWith('__Host-srb-session='));
  assert.equal((await f.op(owner,'addUser',[{username:'kasir',nama:'Kasir Toko',role:'kasir',password}])).status,200);
  const c=await f.login('kasir'),b=await f.request('/api/bootstrap',null,c.cookie);assert.equal(b.body.session.role,'kasir');assert.equal((await f.op(c.cookie,'addProducts',[[]])).status,403);
  const backup=await f.request('/api/backup',null,owner);
  for(const r of [login,b,backup])for(const secret of ['test-service-key','test-anon-key','must-never-reach-client','supabase:'])assert.ok(!r.text.includes(secret));
  const credentials=await rows(f.DB,'SELECT * FROM auth_credentials');assert.ok(credentials.every(c=>c.password_hash.startsWith('supabase:')));assert.ok(!JSON.stringify(credentials).includes(password));
  f.state.wrongIdentity=true;assert.equal((await f.login('admin')).status,401);
});
test('provider errors fail closed and a lost business revision removes the newly provisioned login',async t=>{
  const f=fixture(t);f.state.fail=true;assert.equal((await f.request('/api/auth/setup',{token:f.env.SETUP_TOKEN,password})).status,503);assert.equal((await rows(f.DB,'SELECT * FROM auth_credentials')).length,0);
  f.state.fail=false;const owner=await f.setup(),count=f.accounts.size;
  f.state.onCreate=()=>run(f.DB,'UPDATE app_meta SET revision=revision+1 WHERE id=1');
  assert.equal((await f.op(owner,'addUser',[{username:'kasir',nama:'Kasir Toko',role:'kasir',password}])).status,409);assert.equal(f.accounts.size,count);assert.equal((await rows(f.DB,'SELECT * FROM auth_credentials')).length,1);
});
test('password updates block concurrent login and revoke sessions before contacting the provider',async t=>{
  const f=fixture(t),owner=await f.setup();let release,entered;
  const enteredPromise=new Promise(resolve=>entered=resolve),wait=new Promise(resolve=>release=resolve);
  f.state.onChange=async()=>{entered();await wait;};
  const changing=f.request('/api/auth/password',{currentPassword:password,password:newPassword},owner);await enteredPromise;
  assert.equal((await f.login('admin')).status,503);assert.equal((await f.request('/api/bootstrap',null,owner)).status,401);
  release();assert.equal((await changing).status,200);assert.equal((await f.login('admin')).status,401);assert.equal((await f.login('admin',newPassword)).status,200);
});
