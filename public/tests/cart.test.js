/* Runs the actual cashier functions with a minimal UI adapter and the real stock ledger. */
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const store={},elements=new Map();
function el(id){if(!elements.has(id))elements.set(id,{id,get value(){return this._value||''},set value(v){this._value=String(v)},min:'',max:'',_errorEl:{},setCustomValidity(){},textContent:'',innerHTML:'',hidden:false,checked:false,dataset:{},classList:{add(){},remove(){},toggle(){}},querySelectorAll(){return[]},querySelector(){return el('nested')},setAttribute(){},focus(){this.focused=true},blur(){},scrollIntoView(){this.scrolled=true}});return elements.get(id)}
const sandbox={console,Date,JSON,URL,URLSearchParams,setTimeout,clearTimeout,navigator:{},localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>delete store[k]},document:{getElementById:el,createElement:()=>el('created'),querySelector:()=>el('cart-panel'),querySelectorAll:()=>[],contains:()=>true,activeElement:el('active'),documentElement:{addEventListener(){}},addEventListener(){}},addEventListener(){},dispatchEvent(){},scrollTo(){},matchMedia:()=>({matches:true}),Event:class{constructor(t){this.type=t}}};sandbox.window=sandbox;sandbox.global=sandbox;vm.createContext(sandbox);
for(const f of ['core','seed'])vm.runInContext(fs.readFileSync(__dirname+'/../js/'+f+'.js','utf8'),sandbox);
const src=fs.readFileSync(__dirname+'/../js/kasir.js','utf8');
const names=['renderList','addToCart','setQty','removeLine','renderCart','restoreDraft','goStep','resetForm'];
const extracted=names.map(name=>{const begin=src.indexOf('  function '+name+'(');assert(begin>=0);const end=src.indexOf('\n  }',begin);assert(end>=0);return src.slice(begin,end+4)}).join('\n');
const oneLines=['selectedQty','availableStock'].map(name=>src.match(new RegExp('  function '+name+'[^\\n]+'))[0]).join('\n');
vm.runInContext(`
const SRB=window.SRB,$=id=>document.getElementById(id);SRB.login('admin','admin123');
const p=SRB.db.get().products[0];p.stok=3;p.harga_jual=10000;p.satuan='kaleng';
SRB.toast=()=>{};SRB.img=()=> 'photo.jpg';SRB.photoBadge=()=>'';SRB.reduceMotion=()=>true;
let cart=[],prevQty={},step='barang',metode='T',draftPaused=false;const removing=new Set(),mobile={matches:true},shown=12,draftKey='test.cart';
const state={bayar:0,konfirmasi:false,ref:'',bonAwal:0,bonTel:'',bonRef:'',bonMetode:'T'};
const filtered=()=>[p],syncFlow=()=>{},validate=()=>{},renderPayDetail=()=>{},updateTotals=()=>{};
${oneLines}
${extracted}
window.testCart={p,addToCart,setQty,removeLine,renderCart,renderList,restoreDraft,resetForm,availableStock,getCart:()=>cart,getStep:()=>step,setDesktop:()=>{mobile.matches=false}};
`,sandbox);
const T=sandbox.testCart,S=sandbox.SRB,p=T.p;let n=0;function test(name,fn){fn();n++;console.log('PASS '+name)}
test('click opens cart and shows reduced stock before committing sale',()=>{T.addToCart(p.id);assert.equal(T.getStep(),'keranjang');assert.equal(T.getCart()[0].qty,1);assert.equal(T.availableStock(p),2);assert.equal(p.stok,3);assert.match(el('cart-items').innerHTML,/Tersedia: <b>2 kaleng/);assert.match(el('plist').innerHTML,/Sisa stok 2/)});
test('quantity changes immediately update stock',()=>{T.setQty(0,2);assert.equal(T.availableStock(p),1);assert.match(el('plist').innerHTML,/Sisa stok 1/)});
test('stock limit prevents overselling and disables exhausted card',()=>{T.setQty(0,99);assert.equal(T.getCart()[0].qty,3);assert.equal(T.availableStock(p),0);assert.match(el('plist').innerHTML,/ disabled/);T.addToCart(p.id);assert.equal(T.getCart()[0].qty,3)});
test('remove releases all selected stock',()=>{T.removeLine(p.id);assert.equal(T.getCart().length,0);assert.equal(T.availableStock(p),3);assert(!el('plist').innerHTML.includes(' disabled'))});
test('reset releases stock without a ledger write',()=>{T.addToCart(p.id);T.resetForm();assert.equal(T.availableStock(p),3);assert.equal(p.stok,3)});
test('restored draft subtracts visible stock only once',()=>{store['test.cart']=JSON.stringify({v:1,t:Date.now(),cart:[{pid:p.id,qty:2}],step:'keranjang'});T.restoreDraft();T.renderCart();assert.equal(T.availableStock(p),1);assert.equal(p.stok,3)});
test('checkout commits exactly once then cart resets against new stock',()=>{S.checkout({items:[{pid:p.id,qty:2}],metode:'T',bayar:20000});T.resetForm();assert.equal(p.stok,1);assert.equal(T.availableStock(p),1);assert.equal(T.getCart().length,0)});
test('fractional stock has no rounding residue',()=>{p.stok=1.5;p.satuan='meter';T.addToCart(p.id);T.addToCart(p.id);assert.equal(T.getCart()[0].qty,1.5);assert.equal(T.availableStock(p),0);T.setQty(0,1.25);assert.equal(T.availableStock(p),.25);T.resetForm();assert.equal(T.availableStock(p),1.5)});
test('restock or external reduction clamps cart and never shows negative availability',()=>{T.addToCart(p.id);p.stok=.5;T.renderCart();assert.equal(T.getCart()[0].qty,.5);assert.equal(T.availableStock(p),0);p.stok=2;T.renderCart();assert.equal(T.availableStock(p),1.5);T.resetForm()});
test('stay in catalog mode keeps the current step',()=>{T.resetForm();el('add-mode').value='stay';T.addToCart(p.id);assert.equal(T.getStep(),'barang');assert(T.getCart().length);T.resetForm();el('add-mode').value='cart'});
test('desktop click brings cart into view',()=>{T.setDesktop();T.addToCart(p.id);assert.equal(el('cart-panel').scrolled,true);assert.equal(el('cart-panel').focused,true)});
console.log(n+' tes keranjang dan stok lulus, 0 gagal');
