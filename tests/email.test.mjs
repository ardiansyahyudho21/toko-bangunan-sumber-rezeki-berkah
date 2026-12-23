import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/worker.js';
import {sqliteDatabase} from '../server/sqlite.mjs';
const origin='https://toko.test',sandi={admin:'test-only-owner-password',kepala:'test-only-kepala-password',kasir:'test-only-cashier-password'};
async function toko(extra={}){
  const DB=sqliteDatabase(),kotak=[],tunda=[],ctx={waitUntil:p=>tunda.push(p)};
  const env={DB,APP_ORIGIN:origin,SETUP_TOKEN:'test-only-setup-token',ADMIN_EMAIL:'pemilik@example.test',MAIL_OUTBOX:kotak,...extra};
  const minta=async(path,cookie,body)=>{const r=await worker.fetch(new Request(origin+path,{method:body?'POST':'GET',headers:{Origin:origin,'X-SRB-Request':'app','Content-Type':'application/json',...(cookie&&{Cookie:cookie})},...(body&&{body:JSON.stringify(body)})}),env,ctx);await Promise.all(tunda);return {status:r.status,cookie:r.headers.get('Set-Cookie')?.split(';')[0],body:await r.json()};};
  const id={admin:(await minta('/api/auth/setup',null,{token:'test-only-setup-token',password:sandi.admin})).cookie};
  const kirim=async(who,operation,args,requestId=crypto.randomUUID())=>{const b=await minta('/api/bootstrap',id[who]);return minta('/api/operation',id[who],{operation,args,revision:b.body.revision,requestId});};
  const ok=async(...a)=>{const r=await kirim(...a);assert.equal(r.status,200,JSON.stringify(r.body).slice(0,300));return r.body;};
  for(const u of ['kepala','kasir']){await ok('admin','addUser',[{username:u,role:u,nama:u==='kasir'?'Siti <b>Kasir</b>':'Kepala',password:sandi[u]}]);id[u]=(await minta('/api/auth/login',null,{username:u,password:sandi[u]})).cookie;assert.ok(id[u]);}
  const pid=(await ok('kepala','addProducts',[[{nama:'Semen Uji',kategori:'Semen',satuan:'sak',stok:100,harga_beli:51234,harga_jual:69000,min:1}]])).result[0].id;
  await ok('kasir','openShift',[100000]);
  return {kotak,ok,kirim,pid,DB};
}
test('every cashier transaction is emailed once to the owner, without cost price',async()=>{
  const t=await toko();assert.equal(t.kotak.length,0,'menambah akun, barang dan buka kasir tidak mengirim email');
  const akhir=n=>{assert.equal(t.kotak.length,n);const m=t.kotak.at(-1);assert.equal(m.to,'pemilik@example.test');assert.ok(!/51\.?234/.test(m.text+m.html),'harga modal tidak ikut');assert.ok(!/undefined|NaN|null/.test(m.subject+m.text+m.html),m.text);assert.ok(!m.html.includes('<b>Kasir</b>'),'nama di-escape');return m;};
  const args=[{items:[{pid:t.pid,qty:2}],metode:'T',bayar:150000}],rid=crypto.randomUUID();
  const jual=await t.ok('kasir','checkout',args,rid);let m=akhir(1);
  assert.match(m.subject,/^Penjualan baru Rp 138\.000 \(SRB-/);assert.match(m.text,/Kembalian: Rp 12\.000/);assert.match(m.text,/Semen Uji, 2 sak x Rp 69\.000 = Rp 138\.000/);
  await t.ok('kasir','checkout',args,rid);akhir(1);
  assert.notEqual((await t.kirim('kasir','checkout',[{items:[{pid:t.pid,qty:9999}],metode:'T',bayar:1}])).status,200);akhir(1);
  const tunggu=await t.ok('kasir','checkout',[{items:[{pid:t.pid,qty:1}],metode:'Q'}]);assert.match(akhir(2).subject,/^Nota menunggu pembayaran Rp 69\.000/);
  await t.ok('kasir','confirmPayment',[tunggu.result.no,'REF1234']);assert.match(akhir(3).text,/^Pembayaran diterima Rp 69\.000[\s\S]*Referensi: REF1234/);
  const bon=await t.ok('kasir','checkout',[{items:[{pid:t.pid,qty:3}],metode:'BON',pelanggan:'Pak Uji',telepon:'081234567890',bayar:7000}]);assert.match(akhir(4).text,/Sisa tagihan: Rp 200\.000/);
  await t.ok('kasir','receiveBon',[bon.result.no,{amount:50000,metode:'T'}]);assert.match(akhir(5).text,/^Pembayaran BON Rp 50\.000[\s\S]*Sisa tagihan nota ini: Rp 150\.000/);
  await t.ok('kasir','addCash',[{type:'out',amount:25000,method:'T',note:'Beli bensin'}]);assert.match(akhir(6).subject,/^Uang keluar Rp 25\.000: Beli bensin/);
  await t.ok('kasir','closeShift',[{awal:100000,hitung:100000,catatan:'uji selisih'}]);assert.match(akhir(7).subject,/^Tutup kasir Rp /);
  assert.ok(jual.result.no);t.DB.close();
});
test('a failing mail service never blocks or undoes a sale',async()=>{
  const asli=console.error;const catat=[];console.error=(...a)=>catat.push(a.join(' '));
  try{const t=await toko({MAIL_OUTBOX:{push(){throw Error('Email gagal dikirim (401).');}}});
    const r=await t.ok('kasir','checkout',[{items:[{pid:t.pid,qty:1}],metode:'T',bayar:69000}]);assert.equal(r.data.tx.length,1);assert.equal(catat.length,1);assert.match(catat[0],/tidak terkirim: checkout/);t.DB.close();
  }finally{console.error=asli;}
});
