import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
test('business dates stay in Asia/Jakarta when the host uses UTC or another timezone',()=>{
  const code=`import assert from 'node:assert/strict';import {createEngine} from './server/engine.mjs';
  const actor={username:'admin',nama:'Uji',role:'owner'}, data={v:4,demo:false,products:[],suppliers:[],tx:[],masuk:[],koreksi:[],shift:[],users:[{...actor,hash:'platform-managed'}],settings:{}};
  const original=Date.now;Date.now=()=>Date.parse('2026-11-08T18:30:00Z');
  const S=createEngine(data,actor);S.db.get().settings=S.defaultSettings();
  assert.equal(S.dayKey(Date.now()),'2026-11-09');
  assert.equal(new Date(S.startOfDay(Date.now())).toISOString(),'2026-11-08T17:00:00.000Z');
  const p=S.addProducts([{nama:'Produk Jam',kategori:'Cat',satuan:'pcs',stok:3,harga_beli:1000,harga_jual:2000,min:1}])[0];
  const sale=S.checkout({items:[{pid:p.id,qty:1}],metode:'T',bayar:2000});assert.match(sale.no,/^SRB-261109-/);
  const jan=Date.parse('2026-01-31T15:00:00Z');assert.equal(new Date(S.bonDue(jan)).toISOString(),'2026-02-28T16:59:59.999Z');
  assert.equal(S.dayKey(S.addDays(Date.now(),1)),'2026-11-10');Date.now=original;`;
  for(const TZ of ['UTC','America/New_York','Asia/Jakarta']){const r=spawnSync(process.execPath,['--input-type=module','-e',code],{cwd:new URL('..',import.meta.url),encoding:'utf8',env:{...process.env,TZ}});assert.equal(r.status,0,TZ+'\n'+r.stderr);}
});
