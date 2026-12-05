/* Regression checks for money editing and Indonesian phone syntax. */
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const d = {addEventListener(){},documentElement:{addEventListener(){}},activeElement:null,createElement(){return {hidden:true,setAttribute(){},textContent:''};}};
const box={document:d,window:{},navigator:{},console,addEventListener(){},dispatchEvent(){},matchMedia(){return {matches:false}},setTimeout,clearTimeout};box.window=box;vm.createContext(box);
vm.runInContext(fs.readFileSync(__dirname+'/../../public/js/core.js','utf8'),box);const S=box.SRB;let count=0;
function test(n,fn){fn();count++;console.log('PASS '+n)}
function field(value,pos){const handlers={};return {value,type:'number',inputMode:'',autocomplete:'',dataset:{},min:'',max:'',required:false,selectionStart:pos??value.length,selectionEnd:pos??value.length,_errorEl:{},setCustomValidity(v){this.error=v},getAttribute(){return ''},setAttribute(){},insertAdjacentElement(){},setSelectionRange(a,b){this.selectionStart=a;this.selectionEnd=b},addEventListener(n,f){handlers[n]=f},handlers};}
test('live typing formats every thousand without changing value',()=>{const i=field('200000');d.activeElement=i;S.moneyField(i);assert.equal(i.value,'200.000');assert.equal(S.moneyValue(i.value),200000);});
test('editing in middle preserves digit position',()=>{const i=field('1293.456',3);d.activeElement=i;S.formatMoneyInput(i);assert.equal(i.value,'1.293.456');assert.equal(i.selectionStart,4);});
test('formatted paste and Rp prefix preserve amount',()=>{const i=field('Rp 1.250.000');S.formatMoneyInput(i);assert.equal(i.value,'1.250.000');assert.equal(S.moneyValue(i.value),1250000);});
test('minus, decimals, letters and unsafe amounts remain invalid',()=>{for(const v of ['-10000','1,5','abc','9007199254740992']){const i=field(v);assert.equal(S.formatMoneyInput(i),false);assert(i.error);}});
test('min and max survive switching number field to text',()=>{const i=field('25000');i.min='1';i.max='20000';S.moneyField(i);assert(i.error);i.value='20000';assert(S.formatMoneyInput(i));assert.equal(i.error,'');});
test('empty optional currency stays empty and parses zero',()=>{const i=field('');S.moneyField(i);assert.equal(i.value,'');assert.equal(S.moneyValue(i.value),0);});
test('phone accepts domestic, +62, bare 62 and separators',()=>{for(const v of ['081234567890','+62 812-3456-7890','6281234567890']){const r=S.phoneCheck(v,{required:true,mobileOnly:true});assert(r.valid);assert.equal(r.national,'081234567890');}});
test('mobile accepts boundary lengths 10 and 13 domestic digits',()=>{for(const v of ['0812345678','0812345678901'])assert(S.phoneCheck(v,{mobileOnly:true}).valid);});
test('mobile rejects short, too long, service prefix, unknown 084 and duplicate zero',()=>{for(const v of ['081234567','08123456789012','0800123456','0841234567','+6208123456789','02123456789','abc','0812+3456789'])assert(!S.phoneCheck(v,{mobileOnly:true}).valid,v);});
test('fixed line matches PDF NSN length and subscriber first digit',()=>{for(const v of ['02123456789','02312345678','+62 21 23456789'])assert(S.phoneCheck(v).valid,v);for(const v of ['02112345678','02311234567','0231234','09992345678'])assert(!S.phoneCheck(v).valid,v);});
test('phone optional versus required',()=>{assert(S.phoneCheck('').valid);assert(!S.phoneCheck('',{required:true}).valid);});
console.log(count+' tes input dan nomor telepon lulus, 0 gagal');
