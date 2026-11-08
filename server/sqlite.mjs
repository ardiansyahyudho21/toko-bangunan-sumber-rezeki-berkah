import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
export function sqliteDatabase(filename=':memory:'){
  const sqlite=new DatabaseSync(filename);sqlite.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
  if(!sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='app_meta'").get())sqlite.exec(fs.readFileSync(new URL('../drizzle/0000_server.sql',import.meta.url),'utf8').replaceAll('--> statement-breakpoint',''));
  sqlite.exec(fs.readFileSync(new URL('../drizzle/0001_auth.sql',import.meta.url),'utf8'));
  const db={
    prepare(sql){const statement={sql,args:[],bind(...args){this.args=args;return this;}};return statement;},
    async batch(statements){sqlite.exec('BEGIN IMMEDIATE');try{const results=statements.map(s=>{const prepared=sqlite.prepare(s.sql);if(/^\s*SELECT/i.test(s.sql))return {results:prepared.all(...s.args),meta:{changes:0}};const r=prepared.run(...s.args);return {results:[],meta:{changes:Number(r.changes)}};});sqlite.exec('COMMIT');return results;}catch(e){sqlite.exec('ROLLBACK');throw e;}},
    close(){sqlite.close();}
  };return db;
}
