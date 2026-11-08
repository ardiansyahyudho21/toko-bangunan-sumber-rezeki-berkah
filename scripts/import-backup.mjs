import fs from 'node:fs';
import path from 'node:path';
import {sqliteDatabase} from '../server/sqlite.mjs';
import {handleApi} from '../server/api.mjs';
import {localIdentity} from '../server/auth.mjs';
import {readStore} from '../server/store.mjs';
export async function importBackup(DB,text){
  if(await readStore(DB))throw Error('Database tujuan harus kosong. Gunakan direktori data baru agar data lama tetap tersedia.');
  let backup;try{backup=JSON.parse(text);}catch{throw Error('Cadangan bukan JSON valid.');}
  const content=backup.data&&/^tbsrb-server(?:-v\d+)?$/.test(backup.format||'')?backup.data:backup;
  if(Array.isArray(content.users))for(const user of content.users){if(user.username!=='admin')user.aktif=false;else user.nama='M.S Ardiansyah. Y';}
  const origin='https://migration.invalid',identity=localIdentity('admin');
  const initialized=await handleApi(new Request(origin+'/api/bootstrap'),{DB},identity);
  const initial=await initialized.json();if(!initialized.ok)throw Error(initial.error);
  const response=await handleApi(new Request(origin+'/api/operation',{method:'POST',headers:{Origin:origin,'X-SRB-Request':'app','Content-Type':'application/json'},body:JSON.stringify({operation:'restore',args:[JSON.stringify(backup)],revision:initial.revision,requestId:crypto.randomUUID()})}),{DB},identity);
  const result=await response.json();if(!response.ok)throw Error(result.error);
  return {products:result.data.products.length,transactions:result.data.tx.length,users:result.data.users.map(u=>({username:u.username,loginReady:false,activation:u.username==='admin'?'aktivasi owner':'daftarkan ulang melalui owner'}))};
}
if(process.argv[1]&&path.resolve(process.argv[1])===import.meta.filename){
  const [file,directory]=process.argv.slice(2);if(!file||!directory)throw Error('Pemakaian: node scripts/import-backup.mjs cadangan.json direktori-data-baru');
  const target=path.resolve(directory);fs.mkdirSync(target,{recursive:true,mode:0o700});
  const destination=path.join(target,'tb-srb.sqlite');if(fs.existsSync(destination))throw Error('Database tujuan sudah ada. Pilih direktori data baru.');
  const temporary=path.join(target,'import-'+crypto.randomUUID()+'.sqlite'),db=sqliteDatabase(temporary);let summary;
  try{summary=await importBackup(db,fs.readFileSync(file,'utf8'));}finally{db.close();}
  fs.chmodSync(temporary,0o600);fs.linkSync(temporary,destination);fs.unlinkSync(temporary);console.log(JSON.stringify(summary,null,2));
}
