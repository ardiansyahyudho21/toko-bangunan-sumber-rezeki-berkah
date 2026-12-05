/* Regression tests for picker UI behavior using actual picker and stock-info functions. */
const fs = require('fs'), vm = require('vm'), assert = require('assert');
class Element {
 constructor(tag='div') { this.tagName=tag; this.children=[]; this.listeners={}; this.attrs={}; this.value=''; this.hidden=false; this.textContent=''; this.innerHTML=''; }
 append(...nodes) { for(const node of nodes) { if(node.parentNode) node.parentNode.children=node.parentNode.children.filter(n=>n!==node); this.children.push(node); node.parentNode=this; } }
 insertBefore(node, before) { const i=this.children.indexOf(before); this.children.splice(i,0,node); node.parentNode=this; }
 removeAttribute(k) { delete this.attrs[k]; }
 setAttribute(k,v) { this.attrs[k]=v; }
 addEventListener(k,fn) { (this.listeners[k] ||= []).push(fn); }
 emit(k,e={}) { (this.listeners[k]||[]).forEach(fn=>fn(e)); }
 replaceChildren() { this.children=[]; }
 contains(node) { return this===node || this.children.some(c=>c.contains(node)); }
 querySelectorAll(tag) { return this.children.flatMap(c=>[...(c.tagName===tag?[c]:[]),...c.querySelectorAll(tag)]); }
 querySelector(tag) { return this.querySelectorAll(tag)[0]||null; }
 focus() { document.activeElement=this; }
 click() { this.emit('click'); }
}
const document={createElement:tag=>new Element(tag),activeElement:null};
const products=[{id:'a',nama:'Cat A',sku:'A01',stok:20,satuan:'kaleng',harga_beli:10000},{id:'b',nama:'Cat B',sku:'B01',stok:18,satuan:'kaleng',harga_beli:25000},{id:'c',nama:'Cat Nonaktif',sku:'C01',aktif:false}];
const SRB={db:{get:()=>({products})},tokens:s=>s.toLowerCase().split(/\s+/).filter(Boolean),matchProduct:(p,t)=>t.every(s=>(p.nama+' '+p.sku).toLowerCase().includes(s)),productSpec:p=>p.satuan,num:String,esc:String,moneyText:String,rp:String,dusInfo:()=>'',qtyStep:()=>1,isDecimalUnit:()=>false};
vm.runInNewContext(fs.readFileSync(__dirname+'/../../public/js/ease-of-use.js','utf8'),{window:{SRB},SRB,document});
let n=0; const test=(name,fn)=>{fn(); n++; console.log('PASS '+name);};
const host=new Element('label'),input=new Element('input');host.append(input);let chosen=null;SRB.productPicker(input,p=>chosen=p);
const results=input.parentNode.children[1];
test('search filters inactive products and selects exact product by tap',()=>{input.value='cat';input.emit('input');assert.equal(results.querySelectorAll('button').length,2);results.querySelectorAll('button')[1].click();assert.equal(chosen.id,'b');assert(results.hidden);});
test('Enter selects matching result without submitting form',()=>{input.value='A01';input.emit('input');let prevented=false;input.emit('keydown',{key:'Enter',preventDefault:()=>prevented=true});assert(prevented);assert.equal(chosen.id,'a');});
test('empty and unmatched queries give clear states',()=>{input.value='unknown';input.emit('input');assert.equal(results.querySelectorAll('button').length,0);assert.equal(results.children[0].textContent.includes('tidak ditemukan'),true);input.value='';input.emit('input');assert(results.hidden);});
test('ArrowDown focuses first result and Escape closes results',()=>{input.value='cat';input.emit('input');input.emit('keydown',{key:'ArrowDown',preventDefault(){}});assert.equal(document.activeElement,results.querySelector('button'));results.emit('keydown',{key:'Escape'});assert(results.hidden);assert.equal(document.activeElement,input);});
const elements={};const $=id=>elements[id] ||= new Element();
const stockSource=fs.readFileSync(__dirname+'/../../public/js/stok.js','utf8');
const begin=stockSource.indexOf('  function showInfo()'),end=stockSource.indexOf('\n  }',begin)+4;
const box={SRB,$};vm.createContext(box);vm.runInContext("let priceProduct=null;const label=p=>p.sku+' · '+p.nama;const byLabel=()=>SRB.db.get().products.find(p=>label(p)===$('f-p').value);"+stockSource.slice(begin,end),box);
test('switching products replaces old purchase price while same-product refresh preserves edits',()=>{$('f-p').value='A01 · Cat A';box.showInfo();assert.equal($('f-hb').value,'10000');$('f-hb').value='12000';box.showInfo();assert.equal($('f-hb').value,'12000');$('f-p').value='B01 · Cat B';box.showInfo();assert.equal($('f-hb').value,'25000');});
console.log(n+' tes kemudahan penggunaan lulus, 0 gagal');
