import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const modules = ['core','seed','operations-core'].map(n => fs.readFileSync(path.join(root,'public/js',n+'.js'),'utf8')).join('\n');
// Compile trusted, checked-in source at build time. No eval/new Function at runtime.
fs.writeFileSync(path.join(root,'server/engine.mjs'), `// TB SRB business engine.\nimport {jakartaDate} from './clock.mjs';\nexport function createEngine(initial, actor) {\nconst Date=jakartaDate();\nconst values = {'tbsrb.db.v1':JSON.stringify(initial),'tbsrb.session.v1':JSON.stringify(actor)};\nconst localStorage = {getItem:k=>values[k]??null,setItem:(k,v)=>values[k]=String(v),removeItem:k=>delete values[k]};\nconst document={addEventListener(){},documentElement:{addEventListener(){}},contains(){return true;}};\nconst navigator={},location={},Event=class{constructor(type){this.type=type}};\nconst window={document,navigator,location,addEventListener(){},dispatchEvent(){},matchMedia:()=>({matches:false})};\n${modules}\nconst S=window.SRB;S.toast=()=>{};S.session=()=>actor;S.isOwner=()=>actor?.role==='owner';\nS.db.get();return S;\n}\n`);
