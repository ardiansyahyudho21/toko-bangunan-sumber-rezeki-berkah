const fs=require('fs'),vm=require('vm'),assert=require('assert');
const source=fs.readFileSync(__dirname+'/../../public/js/core.js','utf8');
const nodes={};let timers=new Map(),sequence=0;
function element(){return {children:[],set id(v){this._id=v;nodes[v]=this},get firstElementChild(){return this.children[0]},appendChild(e){this.children.push(e);e.parent=this},setAttribute(k,v){this[k]=v},remove(){this.parent.children=this.parent.children.filter(x=>x!==this)}};}
const d={getElementById:id=>nodes[id],createElement:element,body:element()},SRB={};
const a=source.indexOf('  let toastTimer = null;'),b=source.indexOf('\n  /* Foto profil',a);
vm.runInNewContext(source.slice(a,b),{d,SRB,setTimeout:(fn,ms)=>{const id=++sequence;timers.set(id,{fn,ms});return id},clearTimeout:id=>timers.delete(id)});
for(let i=0;i<50;i++)SRB.toast('Barang '+i,'ok');
assert.equal(nodes.toasts.children.length,1);assert.equal(timers.size,1);assert.equal(nodes.toasts.firstElementChild.textContent,'Barang 49');
SRB.toast('Stok tidak cukup','err');assert.equal(nodes.toasts.children.length,1);assert.equal(nodes.toasts.firstElementChild.role,'alert');assert.equal([...timers.values()][0].ms,4500);
[...timers.values()][0].fn();assert.equal(nodes.toasts.children.length,0);
console.log('PASS 50 rapid notices stay at one; latest message wins; errors remain visible; expiry removes notice');
