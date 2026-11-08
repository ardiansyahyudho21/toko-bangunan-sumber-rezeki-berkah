import test from 'node:test';
import assert from 'node:assert/strict';
import {handleApi} from '../server/api.mjs';
import {readStore} from '../server/store.mjs';
import {sqliteDatabase} from '../server/sqlite.mjs';
const origin='https://toko.test';
const owner={id:'local:admin',email:'owner@example.test'},cashier={id:'local:kasir',email:'cashier@example.test'};
function suite(){
  const DB=sqliteDatabase();
  async function request(path='/api/bootstrap',who=owner,body,extra={}){
    const headers={'oai-authenticated-user-id':who?.id||'','oai-authenticated-user-email':who?.email||'',...extra};
    if(body)Object.assign(headers,{'Origin':origin,'X-SRB-Request':'app','Content-Type':'application/json',...extra});
    const response=await handleApi(new Request(origin+path,{method:body?'POST':'GET',headers,...(body?{body:JSON.stringify(body)}:{})}),{DB},who?{subject:who.id,email:who.email}:null);return {status:response.status,body:await response.json()};
  }
  async function bootstrap(who=owner){const r=await request('/api/bootstrap',who);assert.equal(r.status,200,JSON.stringify(r.body));return r.body;}
  async function operation(name,args=[],who=owner,options={}){const b=await bootstrap(who);const r=await request('/api/operation',who,{operation:name,args,revision:options.revision??b.revision,requestId:options.requestId||crypto.randomUUID()},options.headers);return r;}
  async function ok(name,args=[],who=owner){const r=await operation(name,args,who);assert.equal(r.status,200,JSON.stringify(r.body));return r.body;}
  const product=(extra={})=>({nama:'Produk Uji',kategori:'Cat',satuan:'pcs',stok:10,harga_beli:1000,harga_jual:2000,min:1,...extra});
  async function inventory(){const r=await ok('addProducts',[[product()]]);return r.result[0].id;}
  async function invite(){await ok('addUser',[{username:'kasir',nama:'Kasir Uji',role:'kasir',password:'test-only-long-password',email:cashier.email}]);await bootstrap(cashier);}
  return {DB,request,bootstrap,operation,ok,product,inventory,invite};
}
test('business API requires a trusted server identity; activation initializes the owner',async()=>{
  const t=suite();assert.equal((await t.request('/api/bootstrap',null)).status,401);const b=await t.bootstrap();assert.equal(b.session.role,'owner');assert.equal(b.data.products.length,0);assert.equal((await t.request('/api/bootstrap',cashier)).status,403);assert.ok(!JSON.stringify(b).includes('credential-managed'));t.DB.close();
});
test('server validates products and prevents cashier owner operations or forged local sessions',async()=>{
  const t=suite();await t.bootstrap();await t.invite();assert.equal((await t.operation('addProducts',[[t.product({stok:-1})]])).status,422);
  assert.equal((await t.operation('addProducts',[[t.product()]],cashier,{headers:{'X-Forged-Role':'owner','Cookie':'tbsrb.session.v1=admin'}})).status,403);
  assert.equal((await t.operation('addUser',[{username:'bad',nama:'bad',role:'owner',email:'bad@example.test'}],cashier)).status,403);assert.equal((await t.operation('arbitraryCode',[])).status,400);t.DB.close();
});
test('checkout uses server stock and prices; cashier responses hide HPP and password hashes',async()=>{
  const t=suite(),pid=await t.inventory();await t.invite();
  const r=await t.ok('checkout',[{items:[{pid,qty:2,price:1}],metode:'T',bayar:5000,total:2,kasir:'admin'}],cashier);
  assert.equal(r.result.total,4000);assert.equal(r.result.kasir,'kasir');assert.equal(r.result.items[0][3],0);assert.equal(r.data.products[0].harga_beli,0);assert.equal(r.data.products[0].stok,8);assert.ok(!JSON.stringify(r).includes('credential-managed'));assert.equal((await t.bootstrap()).data.products[0].harga_beli,1000);t.DB.close();
});
test('idempotency replay does not duplicate checkout, and request-ID reuse with changed input is rejected',async()=>{
  const t=suite(),pid=await t.inventory(),b=await t.bootstrap(),requestId=crypto.randomUUID(),args=[{items:[{pid,qty:1}],metode:'T',bayar:2000}];
  const first=await t.operation('checkout',args,owner,{revision:b.revision,requestId});assert.equal(first.status,200,JSON.stringify(first.body));
  const retry=await t.operation('checkout',args,owner,{revision:b.revision,requestId});assert.equal(retry.status,200);assert.equal(retry.body.result.no,first.body.result.no);assert.equal(retry.body.data.tx.length,1);assert.equal(retry.body.data.products[0].stok,9);
  assert.equal((await t.operation('checkout',[{...args[0],bayar:3000}],owner,{requestId})).status,409);t.DB.close();
});
test('concurrent requests from the same revision cannot overwrite stock or create duplicate note numbers',async()=>{
  const t=suite(),pid=await t.inventory(),b=await t.bootstrap(),args=[{items:[{pid,qty:1}],metode:'T',bayar:2000}];
  const results=await Promise.all([t.operation('checkout',args,owner,{revision:b.revision}),t.operation('checkout',args,owner,{revision:b.revision})]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);const state=await t.bootstrap();assert.equal(state.data.tx.length,1);assert.equal(state.data.products[0].stok,9);t.DB.close();
});
test('origin and JSON/header controls block cross-origin writes',async()=>{
  const t=suite();await t.bootstrap();assert.equal((await t.operation('openShift',[0],owner,{headers:{Origin:'https://evil.test'}})).status,403);assert.equal((await t.operation('openShift',[0],owner,{headers:{'X-SRB-Request':''}})).status,403);assert.equal((await t.operation('openShift',[0],owner,{headers:{'X-SRB-Request':'wrong'}})).status,403);assert.equal((await t.operation('openShift',[0],owner,{headers:{'Content-Type':'text/plain'}})).status,403);t.DB.close();
});
test('BON receipt, pending confirmation, returns and shifts persist across new server engines',async()=>{
  const t=suite(),pid=await t.inventory();await t.ok('openShift',[100000]);
  const bon=await t.ok('checkout',[{items:[{pid,qty:1}],metode:'BON',pelanggan:'Pelanggan Uji',telepon:'081234567890',bayar:0}]);
  await t.ok('receiveBon',[bon.result.no,{amount:2000,metode:'T'}]);
  const pending=await t.ok('checkout',[{items:[{pid,qty:1}],metode:'B',konfirmasi:false}]);await t.ok('confirmPayment',[pending.result.no,'BANK123']);
  await t.ok('returnItems',[{no:pending.result.no,lines:[{index:0,qty:1,condition:'good'}],method:'T',reason:'Salah ukuran'}]);
  const state=await t.bootstrap();assert.equal(state.data.tx.find(x=>x.no===bon.result.no).lunas,true);assert.equal(state.data.returns.length,1);assert.equal(state.data.products[0].stok,9);const close=await t.ok('closeShift',[{hitung:100000,catatan:''}]);assert.equal(close.result.selisih,0);t.DB.close();
});
test('backup/restore strips credentials and keeps membership; malformed restore cannot overwrite active data',async()=>{
  const t=suite();await t.inventory();const settings=(await t.bootstrap()).data.settings;settings.lastBackup=Date.now();await t.ok('patch',[{settings,products:[]}]);assert.equal((await t.bootstrap()).data.settings.lastBackup,settings.lastBackup);const backup=await t.request('/api/backup');assert.equal(backup.status,200);assert.ok(!JSON.stringify(backup.body).includes('credential-managed'));await t.ok('reset',['bersih']);assert.equal((await t.bootstrap()).data.products.length,0);
  assert.equal(backup.body.format,'tbsrb-server');
  for(const format of [backup.body.format,backup.body.format+'-v1']){
    await t.ok('restore',[JSON.stringify({...backup.body,format})]);assert.equal((await t.bootstrap()).data.products.length,1);
  }
  assert.equal((await t.operation('restore',['{"products":[]}'])).status,422);assert.equal((await t.bootstrap()).data.products.length,1);
  const info=await t.request('/api/snapshot-info');assert.ok(info.body.snapshot.t);assert.equal((await readStore(t.DB)).data.members[0].subject,owner.id);t.DB.close();
});
test('server rejects illegal product edits, duplicate imports, invalid images and depleted stock',async()=>{
  const t=suite(),pid=await t.inventory();assert.equal((await t.operation('patch',[{products:[{id:pid,stok:999}]}])).status,422);assert.equal((await t.operation('addProducts',[[t.product({nama:'A'}),t.product({nama:'A'})]])).status,422);assert.equal((await t.operation('profile',['javascript:alert(1)'])).status,422);assert.equal((await t.operation('checkout',[{items:[{pid,qty:99}],metode:'T',bayar:999999}])).status,422);assert.equal((await t.bootstrap()).data.products[0].stok,10);t.DB.close();
});
test('account deactivation is enforced on subsequent requests without trusting stale client state',async()=>{
  const t=suite();await t.bootstrap();await t.invite();await t.ok('setUserActive',['kasir',false]);assert.equal((await t.request('/api/bootstrap',cashier)).status,403);assert.equal((await t.operation('setUserActive',['admin',false])).status,422);t.DB.close();
});
test('display-name edits persist for the current account without changing identity or permissions',async()=>{
  const t=suite();await t.bootstrap();await t.invite();
  const r=await t.ok('profile',[{nama:'M.S Ardiansyah. Y'}]);
  assert.equal(r.session.nama,'M.S Ardiansyah. Y');assert.equal(r.session.username,'admin');assert.equal(r.session.role,'owner');
  assert.equal((await t.bootstrap()).data.users.find(u=>u.username==='admin').nama,'M.S Ardiansyah. Y');
  await t.ok('profile',[{nama:'Kasir Toko'}],cashier);
  assert.equal((await t.operation('profile',[{nama:'Salah',username:'admin'}],cashier)).status,422);
  assert.equal((await t.operation('profile',[{nama:'',role:'owner'}],cashier)).status,422);
  assert.equal((await t.bootstrap()).session.nama,'M.S Ardiansyah. Y');
  assert.equal((await t.bootstrap(cashier)).session.role,'kasir');
  assert.equal((await t.operation('profile',[{nama:' '.repeat(5)}])).status,422);t.DB.close();
});
