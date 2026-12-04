/* TB SRB: stock, cash and transaction ledger operations. */
(function (S, w) {
  'use strict';
  const clone = x => JSON.parse(JSON.stringify(x));
  const id = prefix => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2,9);
  const user = owner => { const s = S.session(); if (!s) throw new Error('Login dahulu'); if (owner && s.role !== 'owner') throw new Error('Hanya owner yang boleh melakukan tindakan ini'); return s; };
  let writer = true, lockReason = '', release;
  S.writerState = () => ({allowed:writer, reason:lockReason});
  S.assertWritable = () => { if (!writer) throw new Error(lockReason); };
  const signal = () => w.dispatchEvent(new Event('srb:writer'));
  // One writable tab per origin/profile on browsers supporting Web Locks.
  if (!w.SRB_SERVER_MODE && w.navigator && w.navigator.locks) {
    writer = false; lockReason = 'Tab ini hanya untuk melihat. Tutup tab TB SRB lainnya agar tab ini bisa menyimpan.';
    const acquire = () => w.navigator.locks.request('tbsrb.writer', async () => {
      S.db.reload(); writer = true; signal(); w.dispatchEvent(new Event('srb:update'));
      await new Promise(resolve => { release = resolve; });
      writer = false;
    }).catch(() => { writer = false; lockReason = 'Kunci penyimpanan tidak tersedia. Buka ulang website di browser terbaru.'; signal(); });
    acquire();
    w.addEventListener('pagehide', () => { writer = false; if (release) release(); });
    w.addEventListener('pageshow', e => { if (e.persisted) acquire(); });
  }
  S.metodeLabel = m => ({T:'Tunai',B:'Transfer',Q:'QRIS',BON:'BON / Piutang'})[m] || m;
  S.paymentDescription = tx => tx.batal ? 'NOTA BATAL' : tx.metode === 'BON' ? 'BON · ' + S.bonStatus(tx) : !tx.lunas ? 'BELUM LUNAS · Dana belum dikonfirmasi' : tx.metode === 'T' ? 'LUNAS · Pembayaran tunai' : 'LUNAS · Dikonfirmasi kasir ' + ((tx.lunasInfo || {}).by || tx.kasir) + ' pada ' + S.fmtDT((tx.lunasInfo || {}).t || tx.t) + '. Bukan verifikasi bank otomatis.';
  S.matchesStatus = (x, status) => !status || ({paid:!x.batal && x.lunas, pending:!x.batal && x.metode !== 'BON' && !x.lunas, bon:!x.batal && x.metode === 'BON', void:!!x.batal, return:S.db.get().returns.some(r=>r.no===x.no)})[status];
  S.recordChanges = (old, next) => {
    if (!old) return;
    const changes = [], fields = ['nama','sku','harga_beli','harga_jual','stok','satuan','isi_dus','aktif'];
    const map = new Map(old.products.map(p=>[p.id,p]));
    next.products.forEach(p => { const b = map.get(p.id); if (!b) changes.push({jenis:'Barang ditambahkan',ref:p.sku,after:{nama:p.nama,stok:p.stok,harga_jual:p.harga_jual}}); else { const before={},after={}; fields.forEach(k=>{if (b[k]!==p[k]) {before[k]=b[k]===undefined?null:b[k];after[k]=p[k]===undefined?null:p[k];}}); if(Object.keys(after).length) changes.push({jenis:'Barang diubah',ref:p.sku,before,after}); map.delete(p.id); } });
    map.forEach(p=>changes.push({jenis:'Barang dihapus',ref:p.sku,before:{nama:p.nama,stok:p.stok}}));
    for (const [key,label,ref] of [['tx','Nota','no'],['masuk','Stok masuk','id'],['koreksi','Koreksi stok','id'],['cash','Kas','id'],['returns','Retur','id'],['shift','Tutup kasir','id'],['openShifts','Buka kasir','id']]) {
      const prev = new Map((old[key]||[]).map(x=>[x[ref],x]));
      (next[key]||[]).forEach(x=>{const b=prev.get(x[ref]);if(!b)changes.push({jenis:label+' dibuat',ref:x[ref]});else if(JSON.stringify(b)!==JSON.stringify(x))changes.push({jenis:label+' diperbarui',ref:x[ref]});});
    }
    if(JSON.stringify(old.settings)!==JSON.stringify(next.settings))changes.push({jenis:'Pengaturan diubah',ref:'Toko'});
    if(JSON.stringify(old.users)!==JSON.stringify(next.users))changes.push({jenis:'Akun diperbarui',ref:'Akun pengguna'});
    if(changes.length) next.audit.push({id:id('A'),t:Date.now(),by:(S.session()||{}).username||'',changes});
  };
  // Restore extended operational data only after checking records and references.
  const validate = S.validateDB;
  S.validateDB = o => {
    const base = validate(o); if(base) return base;
    for(const k of ['cash','returns','openShifts','audit']) if(o[k]!==undefined&&!Array.isArray(o[k]))return 'Bagian '+k+' tidak valid';
    for(const k of ['cash','returns','openShifts','audit']) {const ids=new Set();for(const x of o[k]||[]){if(!x||typeof x.id!=='string'||ids.has(x.id))return 'ID ganda / rusak pada '+k;ids.add(x.id);}}
    const users=new Set(o.users.map(u=>u.username)), products=new Map(o.products.map(p=>[p.id,p]));
    const validTime=t=>Number.isSafeInteger(t)&&t>=0;
    const validQty=(n,unit)=>Number.isFinite(n)&&n>0&&Math.abs(n*100-Math.round(n*100))<0.00001&&(['meter','kg','liter'].includes(String(unit).toLowerCase())||Number.isInteger(n));
    for(const c of o.cash||[])if(!Number.isSafeInteger(c.amount)||c.amount<=0||!['in','out','refund'].includes(c.type)||!['T','B','Q'].includes(c.method)||!validTime(c.t)||!users.has(c.by)||typeof c.note!=='string'||!c.note.trim()||(c.method!=='T'&&(typeof c.ref!=='string'||c.ref.trim().length<4)))return 'Riwayat kas rusak';
    const noteMap=new Map(o.tx.map(x=>[x.no,x])), used=new Map();
    const refunded=new Map();
    for(const r of o.returns||[]) {
      const tx=noteMap.get(r.no);
      if(!tx||tx.metode==='BON'||tx.batal||tx.lunas===false||!validTime(r.t)||r.t<tx.t||!Number.isSafeInteger(r.amount)||r.amount<=0||!Number.isFinite(r.cost)||r.cost<0||!Array.isArray(r.lines)||!r.lines.length||!users.has(r.by)||typeof r.reason!=='string'||r.reason.trim().length<3||!['T','B','Q'].includes(r.method)||(r.method!=='T'&&(typeof r.ref!=='string'||r.ref.trim().length<4)))return 'Riwayat retur rusak';
      const indexes=new Set();let cost=0;
      for(const l of r.lines){const line=l&&tx.items[l.index],p=line&&products.get(line[0]);if(!l||!Number.isInteger(l.index)||indexes.has(l.index)||!p||!validQty(l.qty,line[5]||p.satuan)||!['good','damaged'].includes(l.condition))return 'Barang retur tidak valid';indexes.add(l.index);const key=r.no+':'+l.index;used.set(key,(used.get(key)||0)+l.qty);if(used.get(key)>line[1]+0.00001)return 'Jumlah retur melebihi penjualan';cost+=l.qty*line[3];}
      if(Math.abs(cost-r.cost)>0.00001)return 'Harga pokok retur tidak sesuai rincian';
      refunded.set(r.no,(refunded.get(r.no)||0)+r.amount);if(refunded.get(r.no)>tx.total-tx.ongkir)return 'Dana retur melebihi penjualan barang';
      const cash=(o.cash||[]).filter(c=>c.returnId===r.id);if(cash.length!==1||cash[0].type!=='refund'||cash[0].amount!==r.amount||cash[0].method!==r.method||cash[0].by!==r.by||cash[0].t!==r.t)return 'Catatan kas refund tidak sesuai retur';
    }
    const returnIds=new Set((o.returns||[]).map(r=>r.id));
    if((o.cash||[]).some(c=>c.type==='refund'&&!returnIds.has(c.returnId)))return 'Referensi kas refund tidak ditemukan';
    const open=new Map(), activeUsers=new Set();
    for(const a of o.openShifts||[]){if(!Number.isSafeInteger(a.awal)||a.awal<0||!validTime(a.from)||!validTime(a.openedAt)||a.from>a.openedAt||!users.has(a.username)||(a.closedAt!==undefined&&(!validTime(a.closedAt)||a.closedAt<a.openedAt)))return 'Data buka kasir rusak';if(!a.closedAt){if(activeUsers.has(a.username))return 'Kasir memiliki lebih dari satu shift aktif';activeUsers.add(a.username);}open.set(a.id,a);}
    const linked=(x,by)=>x.shiftId===undefined||(open.has(x.shiftId)&&open.get(x.shiftId).username===by);
    for(const x of o.tx){if(!linked(x,x.kasir)||(x.lunasInfo&&!linked(x.lunasInfo,x.lunasInfo.by))||(x.metode==='BON'&&x.bon.payments.some(p=>!linked(p,p.by))))return 'Referensi shift pembayaran tidak valid';}
    if((o.cash||[]).some(c=>!linked(c,c.by))||(o.shift||[]).some(s=>!linked(s,s.kasir)))return 'Referensi shift kas tidak valid';
    for(const a of o.audit||[])if(!validTime(a.t)||!Array.isArray(a.changes)||!a.changes.every(c=>c&&typeof c.jenis==='string'&&typeof c.ref==='string')||typeof a.by!=='string'||(a.by&&!users.has(a.by)))return 'Riwayat perubahan rusak';
    return null;
  };
  S.activeShift = username => S.db.get().openShifts.find(x=>x.username===(username||(S.session()||{}).username)&&!x.closedAt);
  const oldState = S.shiftState;
  S.shiftState = username => {
    const st=oldState(username), active=S.activeShift(username);
    st.awal=active?active.awal:null;
    const range=S.shiftWindow(username),cash=S.db.get().cash.filter(c=>c.by===username&&S.inShift(c,range));
    st.kasMasuk=cash.filter(c=>c.method==='T'&&c.type==='in').reduce((n,c)=>n+c.amount,0);
    st.kasKeluar=cash.filter(c=>c.method==='T'&&c.type!=='in').reduce((n,c)=>n+c.amount,0);
    st.penjualanTunai=st.tunai;
    st.tunai+=st.kasMasuk-st.kasKeluar;
    return st;
  };
  S.openShift = awal => {
    const s=user(false), db=S.db.get();if(S.activeShift(s.username))throw new Error('Kasir sudah dibuka; modal awal dikunci sampai tutup kasir');
    awal=S.moneyValue(awal);if(!Number.isSafeInteger(awal)||awal<0)throw new Error('Modal awal tidak valid');
    const r={id:id('O'),username:s.username,awal,openedAt:Date.now(),from:S.shiftState(s.username).from};db.openShifts.push(r);S.db.save();return r;
  };
  const close=S.closeShift;
  S.closeShift = o => { const s=user(false), a=S.activeShift(s.username);if(!a)throw new Error('Buka kasir dan catat modal awal terlebih dahulu');const r=close(Object.assign({},o,{awal:a.awal}));return r; };
  // Wrapper below turns each business operation into one persistence step.
  S.addCash = o => {
    const s=user(false), amount=S.moneyValue(o.amount), note=String(o.note||'').trim();
    if(!S.activeShift(s.username))throw new Error('Buka kasir dahulu di menu Buka / Tutup Kasir');
    if(!Number.isSafeInteger(amount)||amount<=0)throw new Error('Nominal harus lebih dari Rp 0');
    if(!['in','out'].includes(o.type)||!['T','B','Q'].includes(o.method))throw new Error('Jenis / metode kas tidak valid');
    if(o.type==='in')user(true);
    if(note.length<3)throw new Error('Keterangan wajib diisi, minimal 3 huruf');
    if(o.method!=='T'&&String(o.ref||'').trim().length<4)throw new Error('Isi referensi transfer / QRIS minimal 4 karakter');
    if(o.method==='T'&&o.type==='out'&&amount>S.activeShift(s.username).awal+S.shiftState(s.username).tunai)throw new Error('Saldo uang tunai laci tidak cukup');
    const c={id:id('C'),t:Date.now(),by:s.username,shiftId:S.activeShift(s.username).id,type:o.type,amount,method:o.method,note,ref:String(o.ref||'').trim()};S.db.get().cash.push(c);S.db.save();return c;
  };
  S.returnedQty = (no,index) => S.db.get().returns.filter(r=>r.no===no).reduce((n,r)=>n+r.lines.filter(l=>l.index===index).reduce((a,l)=>a+l.qty,0),0);
  S.returnQuote = (no,lines) => {
    const tx=S.db.get().tx.find(x=>x.no===no);if(!tx||tx.batal||!tx.lunas||tx.metode==='BON')throw new Error('Retur hanya untuk nota lunas non-BON yang belum dibatalkan');
    const seen=new Set();let amount=0,cost=0;
    if(!lines.length)throw new Error('Isi jumlah barang yang dikembalikan');
    const subtotal=tx.items.reduce((n,l)=>n+Math.round(l[1]*l[2]),0), ratio=(subtotal-tx.diskon)/subtotal;
    for(const l of lines){if(!Number.isInteger(l.index)||seen.has(l.index))throw new Error('Baris retur ganda / tidak valid');seen.add(l.index);const line=tx.items[l.index],p=line&&S.P(line[0]);if(!p)throw new Error('Barang retur tidak ditemukan');if(!Number.isFinite(l.qty)||l.qty<=0||Math.abs(S.round2(l.qty)-l.qty)>0.00001||(!S.isDecimalUnit(p)&&!Number.isInteger(l.qty)))throw new Error('Jumlah retur tidak valid');const prev=S.returnedQty(no,l.index);if(prev+l.qty>line[1]+0.00001)throw new Error('Jumlah retur melebihi sisa pada nota');if(!['good','damaged'].includes(l.condition))throw new Error('Pilih kondisi barang');
      // Incremental cumulative rounding avoids excess refunds from repeated partial returns.
      amount+=Math.round((prev+l.qty)*line[2]*ratio)-Math.round(prev*line[2]*ratio);cost+=l.qty*line[3];}
    const paidBack=S.db.get().returns.filter(r=>r.no===no).reduce((n,r)=>n+r.amount,0);amount=Math.min(amount,tx.total-tx.ongkir-paidBack);if(amount<=0)throw new Error('Tidak ada nilai barang yang dapat dikembalikan');return {amount,cost};
  };
  S.returnItems = o => {
    const s=user(true), quote=S.returnQuote(o.no,o.lines), tx=S.db.get().tx.find(x=>x.no===o.no), db=S.db.get(), reason=String(o.reason||'').trim();
    if(reason.length<3)throw new Error('Alasan retur wajib diisi');
    if(!['T','B','Q'].includes(o.method))throw new Error('Metode pengembalian tidak valid');
    if(o.method!=='T'&&String(o.ref||'').trim().length<4)throw new Error('Referensi pengembalian dana wajib diisi');
    if(o.method==='T'&&(!S.activeShift(s.username)||quote.amount>S.activeShift(s.username).awal+S.shiftState(s.username).tunai))throw new Error('Buka kasir dengan saldo tunai yang cukup untuk pengembalian');
    const r={id:id('R'),no:o.no,t:Date.now(),by:s.username,lines:clone(o.lines),amount:quote.amount,cost:quote.cost,reason,method:o.method,ref:String(o.ref||'').trim()};
    o.lines.forEach(l=>{if(l.condition!=='good')return;const line=tx.items[l.index],p=S.P(line[0]);p.harga_beli=Math.round((p.stok*p.harga_beli+l.qty*line[3])/(p.stok+l.qty));p.stok=S.round2(p.stok+l.qty);db.koreksi.push({id:id('K'),t:r.t,pid:p.id,delta:l.qty,alasan:'Retur '+r.id+' / '+o.no+': '+reason,by:s.username});});
    const cash={id:id('C'),t:r.t,by:s.username,type:'refund',amount:r.amount,method:o.method,note:'Pengembalian dana '+r.id+' / '+o.no,ref:r.ref,returnId:r.id},active=S.activeShift(s.username);if(active)cash.shiftId=active.id;
    db.returns.push(r);db.cash.push(cash);S.db.save();return r;
  };
  S.returnTotals = (from,to) => S.db.get().returns.filter(r=>r.t>=from&&r.t<to).reduce((a,r)=>{a.amount+=r.amount;a.cost+=r.cost;return a;},{amount:0,cost:0});
  const rawSave=S.db.save;
  let inside=false;
  S.db.save = function(){ if(!inside)return rawSave(); };
  const atom = (name,owner) => {const fn=S[name];S[name]=function(...args){user(owner);S.assertWritable();if(inside)return fn(...args);S.db.get();inside=true;try{const out=fn(...args);if(name==='closeShift'){const a=S.activeShift();if(a)a.closedAt=out.to;}inside=false;rawSave();return out;}catch(e){inside=false;S.db.reload();S.db.get();throw e;}};};
  for(const n of ['checkout','confirmPayment','receiveBon','closeShift','openShift','addCash'])if(S[n])atom(n,false);
  for(const n of ['addStockIn','approveStockIn','adjustStock','voidTx','voidStockIn','addProducts','deleteProduct','returnItems','addUser','setUserActive'])if(S[n])atom(n,true);
  const voidIn=S.voidStockIn;
  S.voidStockIn=(id,reason)=>{const m=S.db.get().masuk.find(x=>x.id===id),p=m&&S.P(m.pid);if(m&&p&&!m.pending&&m.hb!==p.harga_beli)throw new Error('Harga pokok telah dihitung rata-rata. Gunakan Koreksi stok dan periksa harga pokok agar pembatalan tidak mengubah nilai persediaan secara keliru.');return voidIn(id,reason);};
  const voidTx=S.voidTx;
  S.voidTx=(no,reason)=>{const tx=S.db.get().tx.find(x=>x.no===no);if(tx&&(tx.lunas||S.db.get().returns.some(r=>r.no===no)||(tx.metode==='BON'&&S.bonPaid(tx)>0)))throw new Error('Nota sudah menerima pembayaran. Gunakan Retur barang di Kas & Retur; BON berbayar perlu penyelesaian pengembalian khusus.');return voidTx(no,reason);};
})(window.SRB, window);
