const arrays = new Set(['products','suppliers','tx','masuk','koreksi','shift','users','cash','returns','openShifts','audit','members','requests']);
export async function readAccess(db,subject){
  const result=await db.batch([db.prepare("SELECT kind,payload FROM app_records WHERE kind IN ('members','users') AND idx>=0")]);
  const values=result[0].results.map(r=>({kind:r.kind,value:JSON.parse(r.payload)}));
  const member=values.find(r=>r.kind==='members'&&r.value.subject===subject&&r.value.active!==false)?.value;
  if(!member)return null;
  const user=values.find(r=>r.kind==='users'&&r.value.username===member.username&&r.value.aktif!==false)?.value;
  return user?{member,user}:null;
}
export async function readRevision(db){return (await db.batch([db.prepare('SELECT revision FROM app_meta WHERE id=1')]))[0].results[0]?.revision??null;}
export function records(data) {
  const out = new Map();
  for (const [kind,value] of Object.entries(data)) {
    if(arrays.has(kind))out.set(kind+':array',{key:kind+':array',kind,idx:-2,payload:'[]'});
    const entries = arrays.has(kind) ? value : [value];
    entries.forEach((v,i) => { const key=kind+':'+i; out.set(key,{key,kind,idx:arrays.has(kind)?i:-1,payload:JSON.stringify(v)}); });
  }
  return out;
}
export async function readStore(db) {
  const r=await db.batch([db.prepare('SELECT revision FROM app_meta WHERE id=1'),db.prepare('SELECT kind,idx,payload FROM app_records ORDER BY kind,idx')]);
  if (!r[0].results.length) return null;
  const data={};
  for (const row of r[1].results) { const v=JSON.parse(row.payload); if(row.idx<0)data[row.kind]=v;else(data[row.kind]??=[]).push(v); }
  return {revision:r[0].results[0].revision,data};
}
export async function commitStore(db,before,after,actor,operation,extra=[],auth=null) {
  const nonce=crypto.randomUUID(), revision=(before?.revision||0)+1, time=Date.now();
  const old=before?records(before.data):new Map(), next=records(after);
  const changed=[...next.values()].filter(r=>old.get(r.key)?.payload!==r.payload);
  const deleted=[...old.keys()].filter(k=>!next.has(k));
  const guard='EXISTS (SELECT 1 FROM app_meta WHERE id=1 AND nonce=?)';
  const statements=[before
    ?auth
      ?db.prepare('UPDATE app_meta SET revision=?,nonce=?,updated_at=? WHERE id=1 AND revision=? AND EXISTS(SELECT 1 FROM auth_credentials WHERE username=? AND epoch=?)').bind(revision,nonce,time,before.revision,auth.username,auth.epoch)
      :db.prepare('UPDATE app_meta SET revision=?,nonce=?,updated_at=? WHERE id=1 AND revision=?').bind(revision,nonce,time,before.revision)
    :db.prepare('INSERT OR IGNORE INTO app_meta(id,revision,nonce,updated_at) VALUES(1,?,?,?)').bind(revision,nonce,time)];
  if(deleted.length)statements.push(db.prepare(`DELETE FROM app_records WHERE key IN (SELECT value FROM json_each(?)) AND ${guard}`).bind(JSON.stringify(deleted),nonce));
  // Bound parameters and conditional writes: CAS losers cannot modify any record.
  for(let i=0;i<changed.length;i+=50)statements.push(db.prepare(`INSERT INTO app_records(key,kind,idx,payload) SELECT json_extract(value,'$.key'),json_extract(value,'$.kind'),json_extract(value,'$.idx'),json_extract(value,'$.payload') FROM json_each(?) WHERE ${guard} ON CONFLICT(key) DO UPDATE SET kind=excluded.kind,idx=excluded.idx,payload=excluded.payload`).bind(JSON.stringify(changed.slice(i,i+50)),nonce));
  statements.push(db.prepare(`INSERT INTO server_events(at,actor,operation,revision) SELECT ?,?,?,? WHERE ${guard}`).bind(time,actor,operation,revision,nonce));
  statements.push(...extra.map(make=>make(guard,nonce)));
  const result=await db.batch(statements);
  return result[0].meta.changes===1?revision:null;
}
