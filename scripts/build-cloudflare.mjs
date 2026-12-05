import './engine.mjs';
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..'),destination=path.join(root,'dist/public');
fs.rmSync(destination,{recursive:true,force:true});
fs.cpSync(path.join(root,'public'),destination,{recursive:true,filter:file=>!file.includes(path.sep+'tests')&&path.basename(file)!=='package.json'&&!/\.(md|txt|csv)$/i.test(file)});
console.log('Aset TB SRB untuk Cloudflare siap.');
