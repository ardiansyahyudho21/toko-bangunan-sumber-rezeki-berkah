import {createEngine} from './engine.mjs';
import {readStore,commitStore,readAccess,readRevision} from './store.mjs';
import {localIdentity,token,limit} from './auth.mjs';
import {createCredential,validatePassword} from './password-provider.mjs';
const clone=x=>JSON.parse(JSON.stringify(x));
const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const ownOps=new Set(['approveStockIn','adjustStock','voidTx','voidStockIn','addProducts','deleteProduct','returnItems','setUserActive','addUser','patch','reset','restore','restoreSnapshot']);
const sharedOps=new Set(['addStockIn','checkout','confirmPayment','receiveBon','closeShift','openShift','addCash','profile']);
const productFields=['nama','sku','kategori','merk','jenis','ukuran','motif','satuan','isi_dus','luas_dus','ket','harga_beli','harga_jual','min','rak','foto','aktif'];
const userFields=['username','nama','role','aktif','foto'];
function json(body,status=200){return Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});}
function member(data,id){return data.members.find(m=>m.active!==false&&(m.subject===id.subject||(!m.subject&&m.email===id.email)));}
function actorFor(data,m){const u=data.users.find(u=>u.username===m.username);if(!u||u.aktif===false)fail(403,'Akun tidak aktif.');return {username:m.username,nama:u.nama,role:m.role,t:Date.now()};}
function visible(data,actor){
  const out=clone(data);delete out.members;delete out.requests;delete out.serverSnapshot;
  out.users=out.users.map(u=>Object.fromEntries(userFields.filter(k=>u[k]!==undefined).map(k=>[k,u[k]])));
  if(actor.role!=='owner'){
    out.products.forEach(p=>{p.harga_beli=0;});out.tx.forEach(t=>t.items.forEach(l=>l[3]=0));
    out.masuk=out.masuk.map(m=>({...m,hb:0}));out.koreksi=[];out.audit=[];out.cash=out.cash.filter(c=>c.by===actor.username);out.shift=out.shift.filter(s=>s.kasir===actor.username);out.openShifts=out.openShifts.filter(s=>s.username===actor.username);
  }
  return out;
}
function payload(row,actor,result){return {revision:row.revision,session:actor,data:visible(row.data,actor),result};}
function safePhoto(v){if(typeof v!=='string'||v.length>220000||!(/^(?:$|data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$|(?:FOTO-PRODUK|assets)\/[A-Za-z0-9_./-]+$)/.test(v))||v.includes('..'))fail(422,'Gunakan foto PNG/JPEG/WebP berukuran kecil atau berkas foto proyek.');return v;}
function validSettings(s){
  if(!s||!s.toko||!s.nota||!s.bank||!Array.isArray(s.ongkir)||s.ongkir.length>30)fail(422,'Pengaturan tidak lengkap.');
  for(const o of [s.toko,s.nota,s.bank])for(const v of Object.values(o))if(typeof v==='string'&&v.length>1000)fail(422,'Teks pengaturan terlalu panjang.');
  if(!['58','80','a5',58,80].includes(s.nota.ukuran))fail(422,'Ukuran nota tidak valid.');
  if(!s.ongkir.every(o=>typeof o.label==='string'&&o.label.length<150&&Number.isSafeInteger(o.tarif)&&o.tarif>=0))fail(422,'Tarif ongkir tidak valid.');
  if(s.qris)safePhoto(s.qris);
}
function prepareRestore(S,txt,controlled){
  let data;try{data=JSON.parse(txt);}catch{fail(422,'Cadangan bukan JSON valid.');}
  if(data.data&&/^tbsrb-server(?:-v\d+)?$/.test(data.format||''))data=data.data;
  delete data.members;delete data.requests;delete data.serverSnapshot;
  // Exported files never carry credentials; hashes are inert legacy fields.
  if(Array.isArray(data.users))data.users.forEach(u=>u.hash='credential-managed');
  for(const u of controlled){if(!data.users?.some(x=>x.username===u.username))data.users?.push({...u,hash:'credential-managed'});else Object.assign(data.users.find(x=>x.username===u.username),{role:u.role,aktif:u.aktif,hash:'credential-managed'});}
  const why=S.validateDB(data);if(why)fail(422,'Cadangan ditolak: '+why);
  data.products.forEach(p=>safePhoto(p.foto||''));validSettings(data.settings);
  return data;
}
// Foto bukti pembayaran disimpan di tabel sendiri supaya data toko tetap ringan saat dimuat.
const TABEL_BUKTI='CREATE TABLE IF NOT EXISTS payment_proofs (no TEXT PRIMARY KEY, image TEXT NOT NULL, uploaded_by TEXT NOT NULL, uploaded_at INTEGER NOT NULL)';
async function fotoBukti(db,no){
  let foto;try{foto=(await db.batch([db.prepare('SELECT image FROM payment_proofs WHERE no=?').bind(no)]))[0].results[0]?.image;}catch{}
  const m=/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(foto||'');if(!m)fail(404,'Foto bukti tidak ditemukan.');
  return new Response(Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0)),{headers:{'Content-Type':m[1],'Content-Disposition':'inline'}});
}
export async function handleApi(request,env,trustedIdentity){
  try{
    if(!trustedIdentity)fail(401,'Masuk dengan akun TB SRB untuk mengakses toko.');
    const id=trustedIdentity,url=new URL(request.url),db=env.DB?.withSession?env.DB.withSession('first-primary'):env.DB;
    if(!db)fail(503,'Database belum terhubung.');
    if(request.method==='GET'&&url.pathname==='/api/revision'){
      if(!await readAccess(db,id.subject))fail(403,'Akun tidak aktif atau belum diberi akses.');
      return json({revision:await readRevision(db)});
    }
    if(request.method!=='GET'){
      if(request.headers.get('Origin')!==url.origin||request.headers.get('X-SRB-Request')!=='app'||!request.headers.get('Content-Type')?.startsWith('application/json'))fail(403,'Permintaan harus berasal dari aplikasi toko ini.');
      if(Number(request.headers.get('Content-Length')||0)>8_000_000)fail(413,'Berkas terlalu besar (maksimal 8 MB).');
    }
    if(request.method==='GET'&&url.pathname.startsWith('/api/bukti/')){
      if(!await readAccess(db,id.subject))fail(403,'Akun tidak aktif atau belum diberi akses.');
      return await fotoBukti(db,decodeURIComponent(url.pathname.slice(11)));
    }
    let row=await readStore(db);
    if(!row){
      // Only the authenticated setup flow supplies the initial owner identity.
      if(id.subject!=='local:admin')fail(503,'Aktivasi toko belum selesai.');
      const owner={username:'admin',nama:'M.S Ardiansyah. Y',role:'owner',aktif:true,hash:'credential-managed'};
      const engine=createEngine({v:4,demo:false,products:[],suppliers:[],tx:[],masuk:[],koreksi:[],shift:[],users:[owner],settings:{}},{...owner,t:Date.now()});
      const data=engine.db.get();data.settings=engine.defaultSettings();data.settings.toko={nama:'TB SRB',subjudul:'Material Bangunan dan Kelistrikan',alamat:'',telp:'',gudang:'Gudang Utama'};data.settings.bank={nama:'',rek:'',an:''};data.settings.nota.footer='Terima kasih sudah berbelanja di TB SRB.';
      data.members=[{subject:id.subject,email:id.email,username:'admin',role:'owner',active:true}];data.requests=[];
      await commitStore(db,null,data,'admin','initialize');row=await readStore(db);
    }
    let m=member(row.data,id);if(!m)fail(403,'Akun Anda belum diberi akses oleh owner toko.');
    const actor=actorFor(row.data,m);
    if(!m.subject){const next=clone(row.data);next.members.find(x=>x.username===m.username).subject=id.subject;const rev=await commitStore(db,row,next,actor.username,'bindIdentity');if(!rev)fail(409,'Data berubah. Muat ulang halaman.');row={revision:rev,data:next};}
    if(request.method==='GET'){
      if(url.pathname==='/api/bootstrap')return json(payload(row,actor));
      if(url.pathname==='/api/revision')return json({revision:row.revision});
      if(url.pathname==='/api/backup'){
        if(actor.role!=='owner')fail(403,'Hanya owner yang boleh mencadangkan seluruh toko.');
        return json({format:'tbsrb-server',exportedAt:new Date().toISOString(),revision:row.revision,data:visible(row.data,actor)});
      }
      if(url.pathname==='/api/snapshot-info')return json({snapshot:actor.role==='owner'&&row.data.serverSnapshot?{t:row.data.serverSnapshot.t}:null});
      fail(404,'API tidak ditemukan.');
    }
    if(request.method!=='POST'||url.pathname!=='/api/operation')fail(404,'API tidak ditemukan.');
    const raw=await request.text();if(raw.length>8_000_000)fail(413,'Berkas terlalu besar.');
    let input;try{input=JSON.parse(raw);}catch{fail(400,'JSON tidak valid.');}
    const {operation,args=[],revision,requestId}=input;
    if(!ownOps.has(operation)&&!sharedOps.has(operation))fail(400,'Operasi tidak didukung.');
    if(ownOps.has(operation)&&actor.role!=='owner')fail(403,'Hanya owner yang boleh melakukan tindakan ini.');
    if(!Array.isArray(args)||args.length>4||typeof requestId!=='string'||!/^[a-zA-Z0-9-]{16,80}$/.test(requestId))fail(400,'Identitas permintaan tidak valid.');
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([actor.username,operation,args]))))).map(b=>b.toString(16).padStart(2,'0')).join('');
    const prior=row.data.requests.find(x=>x.id===requestId);
    if(prior){if(prior.digest!==digest)fail(409,'Identitas permintaan telah dipakai untuk data berbeda.');return json(payload(row,actor,prior.result));}
    if(revision!==row.revision)return json({...payload(row,actor),error:'Data berubah di perangkat lain. Periksa data terbaru sebelum mengulangi.'},409);
    const next=clone(row.data), S=createEngine(next,actor);let result=null,authWrites=[];
    if(operation==='patch'){
      const p=args[0]||{};if(Object.keys(p).some(k=>!['products','settings'].includes(k)))fail(422,'Perubahan di luar izin.');
      if(p.settings){validSettings(p.settings);S.db.get().settings=clone(p.settings);}
      for(const patch of p.products||[]){const old=S.P(patch.id);if(!old)fail(422,'Barang tidak ditemukan.');if(Object.keys(patch).some(k=>k!=='id'&&!productFields.includes(k)))fail(422,'Kolom barang tidak boleh diubah langsung.');const value={...old,...patch};const why=S.validateProduct(value,{id:old.id});if(why)fail(422,why);safePhoto(value.foto||'');Object.assign(old,value);}
      S.db.save();
    }else if(operation==='addProducts'){
      if(!Array.isArray(args[0])||!args[0].length||args[0].length>5000)fail(422,'Daftar barang tidak valid.');
      for(const p of args[0]){const why=S.validateProduct(p);if(why)fail(422,why);safePhoto(p.foto||'');}
      // Detect duplicates inside one bulk input as well as against persisted rows.
      const keys=new Set(),skus=new Set();for(const p of args[0]){const key=S.productKey(p),sku=(p.sku||'').toLowerCase();if(keys.has(key)||(sku&&skus.has(sku)))fail(422,'Barang/kode ganda dalam impor.');keys.add(key);if(sku)skus.add(sku);}
      result=S.addProducts(args[0]);
    }else if(operation==='addUser'){
      const u=args[0]||{},username=String(u.username||'').trim().toLowerCase();
      if(!/^[a-z0-9_.]{3,20}$/.test(username)||typeof u.nama!=='string'||!u.nama.trim()||u.nama.length>100||!['owner','kasir'].includes(u.role))fail(422,'Username, nama, atau peran tidak valid.');
      await limit(db,'add-user:'+actor.username,10);
      validatePassword(u.password,username);
      const historical=S.db.get().users.find(x=>x.username===username);
      if(historical&&!next.members.some(x=>x.username===username)){
        Object.assign(historical,{nama:u.nama.trim(),role:u.role,aktif:true,hash:'credential-managed'});S.db.save();
      }else result=S.addUser({...u,username,password:crypto.randomUUID()});
      const passwordHash=await createCredential(u.password,env);
      next.members.push({...localIdentity(username),username,role:u.role,active:true});
      authWrites.push((guard,nonce)=>db.prepare(`INSERT INTO auth_credentials(username,password_hash,epoch,created_at) SELECT ?,?,?,? WHERE ${guard}`).bind(username,passwordHash,token(),Date.now(),nonce));
    }else if(operation==='setUserActive'){
      result=S.setUserActive(...args);const target=next.members.find(x=>x.username===args[0]);if(target)target.active=!!args[1];
      authWrites.push((guard,nonce)=>db.prepare(`DELETE FROM auth_sessions WHERE username=? AND ${guard}`).bind(args[0],nonce));
    }else if(operation==='profile'){
      const value=args[0],u=S.db.get().users.find(u=>u.username===actor.username);
      if(value&&typeof value==='object'&&!Array.isArray(value)){
        if(!Object.keys(value).length||Object.keys(value).some(k=>!['nama','foto'].includes(k)))fail(422,'Perubahan profil di luar izin.');
        if(Object.hasOwn(value,'nama')){const nama=typeof value.nama==='string'?value.nama.trim():'';if(!nama||nama.length>100||/[\u0000-\u001f]/.test(nama))fail(422,'Nama wajib diisi, maksimal 100 karakter.');u.nama=nama;}
        if(Object.hasOwn(value,'foto'))u.foto=safePhoto(value.foto);
      }else u.foto=safePhoto(value||'');
      S.db.save();
    }else if(operation==='reset'||operation==='restore'||operation==='restoreSnapshot'){
      const old=clone(row.data);delete old.serverSnapshot;delete old.requests;delete old.members;
      const controlled=row.data.users.filter(u=>row.data.members.some(m=>m.username===u.username));
      if(operation==='restore'||operation==='restoreSnapshot'){
        const txt=operation==='restore'?args[0]:row.data.serverSnapshot?.text;
        if(!txt)fail(422,'Belum ada salinan server sebelum reset/restore.');
        S.db.importJSON(JSON.stringify(prepareRestore(S,txt,controlled)));
      }else{if(![undefined,null,'bersih','kosong'].includes(args[0]))fail(422,'Mode reset tidak valid.');S.db.reset(args[0]??undefined);}
      S.db.get().serverSnapshot={t:Date.now(),text:JSON.stringify(old)};
    }else if(operation==='checkout'||operation==='confirmPayment'){
      const jual=operation==='checkout',{bukti:lampiran,...isi}=jual?args[0]||{}:{},bukti=jual?lampiran:args[2];
      if(bukti&&(typeof bukti!=='string'||bukti.length>220000||!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(bukti)))fail(422,'Foto bukti terlalu besar atau bukan gambar.');
      if(bukti&&!['B','Q'].includes(jual?isi.metode:S.db.get().tx.find(x=>x.no===args[0])?.metode))fail(422,'Foto bukti hanya untuk transfer atau QRIS.');
      result=jual?S.checkout(isi):S.confirmPayment(args[0],args[1],undefined,args[3]);
      if(bukti){
        const no=jual?result.no:args[0],alamat='/api/bukti/'+encodeURIComponent(no);
        S.db.get().tx.find(x=>x.no===no).bukti=alamat;if(result&&typeof result==='object')result.bukti=alamat;S.db.save();
        await db.batch([db.prepare(TABEL_BUKTI)]);
        authWrites.push((guard,nonce)=>db.prepare(`INSERT OR REPLACE INTO payment_proofs(no,image,uploaded_by,uploaded_at) SELECT ?,?,?,? WHERE ${guard}`).bind(no,bukti,actor.username,Date.now(),nonce));
      }
    }else result=S[operation](...args);
    const data=S.db.get();data.members=next.members;data.requests=next.requests;data.users.forEach(u=>u.hash='credential-managed');
    // Restore/reset never changes authenticated memberships or their authoritative roles.
    for(const controlled of row.data.members){const u=data.users.find(u=>u.username===controlled.username);if(!u){const old=row.data.users.find(u=>u.username===controlled.username);data.users.push({...old});}else{u.role=controlled.role;u.aktif=controlled.active!==false;}}
    if(operation==='setUserActive'){const u=data.users.find(u=>u.username===args[0]);u.aktif=!!args[1];}
    const invalid=S.validateDB(data);if(invalid)fail(422,'Perubahan ditolak: '+invalid);
    const resultCopy=result==null?null:clone(result);if(resultCopy&&typeof resultCopy==='object'&&!Array.isArray(resultCopy)){delete resultCopy.hash;if(actor.role!=='owner'&&resultCopy.items)resultCopy.items.forEach(l=>l[3]=0);}
    data.requests.push({id:requestId,digest,result:resultCopy});data.requests=data.requests.slice(-500);
    const rev=await commitStore(db,row,data,actor.username,operation,authWrites,id.epoch?{username:actor.username,epoch:id.epoch}:null);
    if(!rev){const fresh=await readStore(db);return json({...payload(fresh,actor),error:'Data berubah di perangkat lain. Periksa lalu ulangi.'},409);}
    return json(payload({revision:rev,data},actorFor(data,member(data,id)),resultCopy));
  }catch(err){return json({error:err.status||err.name!=='Error'?err.message:'Operasi ditolak: '+err.message},err.status||422);}
}
