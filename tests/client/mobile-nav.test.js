const fs=require('fs'),vm=require('vm'),assert=require('assert');
const core=fs.readFileSync(__dirname+'/../../public/js/core.js','utf8');
const start=core.indexOf('  const NAV = ['),end=core.indexOf('\n  SRB.ok = false;',start);
const SRB={},box={SRB,window:{SRB}};vm.createContext(box);
vm.runInContext(core.slice(start,end)+'\nthis.items=NAV;',box);
vm.runInContext(fs.readFileSync(__dirname+'/../../public/js/ease-of-use.js','utf8'),box);
const keys=items=>Array.from(items,n=>n.k);
const owner=SRB.mobileNavItems(box.items,'owner'),cashier=SRB.mobileNavItems(box.items,'kasir');
assert.deepEqual(keys(owner.primary),['index','stok','kasir','bon']);
assert.deepEqual(keys(cashier.primary),['kasir','riwayat','produk','bon']);
assert.deepEqual(keys(cashier.more),['tutup','operasional','stok']);
for(const [role,nav] of [['owner',owner],['kasir',cashier]]) {
 const all=[...nav.primary,...nav.more];assert.equal(new Set(keys(all)).size,all.length);
 assert.equal(all.length,box.items.filter(n=>n.roles.includes(role)).length);
 all.forEach(n=>assert(n.roles.includes(role)));
 all.forEach(n=>assert(fs.existsSync(__dirname+'/../../public/'+n.href)));
}
console.log('PASS bottom menu routes for owner and cashier: complete, unique, role-filtered and valid');
