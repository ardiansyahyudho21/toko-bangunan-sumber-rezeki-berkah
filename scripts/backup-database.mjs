import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync,backup} from 'node:sqlite';
if(!process.env.SRB_DATA_DIR)throw Error('Isi SRB_DATA_DIR.');
const directory=path.resolve(process.env.SRB_BACKUP_DIR||path.join(process.env.SRB_DATA_DIR,'backups'));
fs.mkdirSync(directory,{recursive:true,mode:0o700});
const filename=path.join(directory,'tb-srb-'+new Date().toISOString().replaceAll(':','-')+'.sqlite');
const db=new DatabaseSync(path.join(process.env.SRB_DATA_DIR,'tb-srb.sqlite'),{readOnly:true});
try{await backup(db,filename);fs.chmodSync(filename,0o600);console.log(filename);}finally{db.close();}
