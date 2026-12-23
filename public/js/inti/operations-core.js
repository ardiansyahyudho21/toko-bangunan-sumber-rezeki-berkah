/* TB SRB: stock, cash and transaction ledger operations. */
(function (S, w) {
  'use strict';
  const clone = x => JSON.parse(JSON.stringify(x));
  const id = prefix => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2,9);
  const user = need => { const s = S.session(); if (!s) throw new Error('Login dahulu'); if (need === 'owner' && s.role !== 'owner') throw new Error('Hanya owner yang boleh melakukan tindakan ini'); if (need === true && !['owner', 'kepala'].includes(s.role)) throw new Error('Teknis toko dikerjakan oleh Kepala Toko'); return s; };   // true = Kepala Toko (server membatasi owner)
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
  S.metodeLabel = m => ({T:'Tunai',B:'Transfer',Q:'QRIS',BON:'BON Pelanggan'})[m] || m;
  S.paymentDescription = tx => tx.batal ? 'NOTA BATAL' : tx.metode === 'BON' ? 'BON · ' + S.bonStatus(tx) : !tx.lunas ? (tx.metode === 'T' ? 'BELUM LUNAS · Dibayar tunai nanti' : 'BELUM LUNAS · Dana belum dikonfirmasi') : tx.metode === 'T' ? 'LUNAS · Pembayaran tunai' : 'LUNAS · Dikonfirmasi kasir ' + ((tx.lunasInfo || {}).by || tx.kasir) + ' pada ' + S.fmtDT((tx.lunasInfo || {}).t || tx.t) + '. Bukan verifikasi bank otomatis.';
  S.matchesStatus = (x, status) => !status || ({paid:!x.batal && x.lunas, pending:!x.batal && x.metode !== 'BON' && !x.lunas, bon:!x.batal && x.metode === 'BON', void:!!x.batal, return:S.db.get().returns.some(r=>r.no===x.no)})[status];
  S.recordChanges = (old, next) => {
    if (!old) return;
    const changes = [], fields = ['nama','sku','harga_beli','harga_jual','harga_min','stok','satuan','isi_dus','aktif'];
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
    for(const k of ['cash','returns','openShifts','audit','opname']) if(o[k]!==undefined&&!Array.isArray(o[k]))return 'Bagian '+k+' tidak valid';
    for(const k of ['cash','returns','openShifts','audit','opname']) {const ids=new Set();for(const x of o[k]||[]){if(!x||typeof x.id!=='string'||ids.has(x.id))return 'ID ganda / rusak pada '+k;ids.add(x.id);}}
    if(o.customers!==undefined){if(!Array.isArray(o.customers))return 'Daftar pelanggan tidak valid';const cid=new Set(),ckey=new Set();for(const c of o.customers){if(!c||typeof c.id!=='string'||cid.has(c.id)||typeof c.nama!=='string'||!c.nama.trim()||ckey.has(S.custKey(c.nama))||typeof c.telepon!=='string'||typeof c.alamat!=='string')return 'Daftar pelanggan rusak atau ada nama ganda';cid.add(c.id);ckey.add(S.custKey(c.nama));}}
    const users=new Set(o.users.map(u=>u.username)), products=new Map(o.products.map(p=>[p.id,p]));
    for(const p of o.products){if(p.stokWarna===undefined)continue;if(!S.hasWarna(p)||!p.stokWarna||typeof p.stokWarna!=='object'||Array.isArray(p.stokWarna))return 'Stok per warna tidak valid: '+p.nama;let sum=0;for(const w of Object.keys(p.stokWarna)){const v=p.stokWarna[w];if(!p.warna.includes(w)||!Number.isFinite(v)||v<-0.00001)return 'Stok warna tidak valid: '+p.nama+' / '+w;sum+=v;}if(Math.abs(S.round2(sum)-S.round2(p.stok))>0.001)return 'Jumlah stok per warna tidak sama dengan stok barang: '+p.nama;}
    for(const k of ['masuk','koreksi'])for(const x of o[k]||[])if(x.warna!==undefined&&(typeof x.warna!=='string'||!x.warna||x.warna.length>40))return 'Warna pada '+k+' tidak valid';
    const validTime=t=>Number.isSafeInteger(t)&&t>=0;
    const validQty=(n,unit)=>Number.isFinite(n)&&n>0&&Math.abs(n*100-Math.round(n*100))<0.00001&&(['meter','kg','liter'].includes(String(unit).toLowerCase())||Number.isInteger(n));
    for(const k of ['supplierProfiles','supplierBills'])if(o[k]!==undefined){if(!Array.isArray(o[k]))return 'Daftar '+k+' tidak valid';const sid=new Set();for(const x of o[k]){if(!x||typeof x.id!=='string'||sid.has(x.id)||typeof x.supplier!=='string'&&typeof x.nama!=='string')return 'Data supplier tidak valid';sid.add(x.id);if(k==='supplierBills'){if(!['tagihan','titip'].includes(x.jenis)||!Array.isArray(x.pays)||x.pays.some(p=>!Number.isSafeInteger(p.amount)||p.amount<=0)||(x.jenis==='tagihan'&&!Number.isSafeInteger(x.total)&&!Array.isArray(x.masukIds)&&!Array.isArray(x.items))||(x.jenis==='titip'&&!(x.qty>0&&x.hb>0&&x.sold>=0&&x.returned>=0&&x.sold+x.returned<=x.qty+1e-9)))return 'Tagihan supplier tidak valid';}}}
    if(o.employees!==undefined){if(!Array.isArray(o.employees))return 'Daftar karyawan tidak valid';const eid=new Set(),ekey=new Set();for(const e of o.employees){if(!e||typeof e.id!=='string'||eid.has(e.id)||typeof e.nama!=='string'||!e.nama.trim()||ekey.has(S.custKey(e.nama))||!Number.isSafeInteger(e.gaji)||e.gaji<0||(e.potongan!==undefined&&(!Array.isArray(e.potongan)||e.potongan.some(p=>!p||!Number.isSafeInteger(p.amount)||p.amount<=0))))return 'Daftar karyawan rusak atau ada nama ganda';eid.add(e.id);ekey.add(S.custKey(e.nama));}}
    for(const c of o.cash||[])if(c.pihak!==undefined&&(!['karyawan','owner'].includes(c.pihak)||(c.pihak==='karyawan'&&!(o.employees||[]).some(e=>e.id===c.karyawanId))))return 'Riwayat uang toko: pihak pinjaman tidak valid';
    for(const c of o.cash||[])if(!Number.isSafeInteger(c.amount)||c.amount<=0||!['in','out','refund'].includes(c.type)||!['T','B','Q'].includes(c.method)||!validTime(c.t)||!users.has(c.by)||(c.kategori!==undefined&&!S.CASH_KAT[c.type+':'+c.kategori])||typeof c.note!=='string'||!c.note.trim()||(c.method!=='T'&&(typeof c.ref!=='string'||c.ref.trim().length<4)))return 'Riwayat uang toko rusak';
    const noteMap=new Map(o.tx.map(x=>[x.no,x])), used=new Map();
    const refunded=new Map();
    for(const r of o.returns||[]) {
      const tx=noteMap.get(r.no);
      if(!tx||tx.metode==='BON'||tx.batal||tx.lunas===false||!validTime(r.t)||r.t<tx.t||!Number.isSafeInteger(r.amount)||r.amount<=0||!Number.isFinite(r.cost)||r.cost<0||!Array.isArray(r.lines)||!r.lines.length||!users.has(r.by)||typeof r.reason!=='string'||r.reason.trim().length<3||!['T','B','Q'].includes(r.method)||(r.method!=='T'&&(typeof r.ref!=='string'||r.ref.trim().length<4)))return 'Riwayat retur rusak';
      const indexes=new Set();let cost=0;
      for(const l of r.lines){const line=l&&tx.items[l.index],p=line&&products.get(line[0]);if(!l||!Number.isInteger(l.index)||indexes.has(l.index)||!p||!validQty(l.qty,line[5]||p.satuan)||!['good','damaged'].includes(l.condition))return 'Barang retur tidak valid';indexes.add(l.index);const key=r.no+':'+l.index;used.set(key,(used.get(key)||0)+l.qty);if(used.get(key)>line[1]+0.00001)return 'Jumlah retur melebihi penjualan';cost+=l.qty*line[3];}
      if(Math.abs(cost-r.cost)>0.00001)return 'Harga beli retur tidak sesuai rincian';
      refunded.set(r.no,(refunded.get(r.no)||0)+r.amount);if(refunded.get(r.no)>tx.total-tx.ongkir)return 'Dana retur melebihi penjualan barang';
      const cash=(o.cash||[]).filter(c=>c.returnId===r.id);if(cash.length!==1||cash[0].type!=='refund'||cash[0].amount!==r.amount||cash[0].method!==r.method||cash[0].by!==r.by||cash[0].t!==r.t)return 'Catatan pengembalian dana tidak sesuai retur';
    }
    const returnIds=new Set((o.returns||[]).map(r=>r.id));
    if((o.cash||[]).some(c=>c.type==='refund'&&!returnIds.has(c.returnId)))return 'Referensi pengembalian dana tidak ditemukan';
    const open=new Map(), activeUsers=new Set();
    for(const a of o.openShifts||[]){if(!Number.isSafeInteger(a.awal)||a.awal<0||!validTime(a.from)||!validTime(a.openedAt)||a.from>a.openedAt||!users.has(a.username)||(a.closedAt!==undefined&&(!validTime(a.closedAt)||a.closedAt<a.openedAt)))return 'Data buka kasir rusak';if(!a.closedAt){if(activeUsers.has(a.username))return 'Kasir memiliki lebih dari satu shift aktif';activeUsers.add(a.username);}open.set(a.id,a);}
    const linked=(x,by)=>x.shiftId===undefined||open.has(x.shiftId);
    for(const x of o.tx){if(!linked(x,x.kasir)||(x.lunasInfo&&!linked(x.lunasInfo,x.lunasInfo.by))||(x.metode==='BON'&&x.bon.payments.some(p=>!linked(p,p.by))))return 'Referensi shift pembayaran tidak valid';}
    if((o.cash||[]).some(c=>!linked(c,c.by))||(o.shift||[]).some(s=>!linked(s,s.kasir)))return 'Referensi tutup kasir tidak valid';
    for(const a of o.audit||[])if(!validTime(a.t)||!Array.isArray(a.changes)||!a.changes.every(c=>c&&typeof c.jenis==='string'&&typeof c.ref==='string')||typeof a.by!=='string'||(a.by&&!users.has(a.by)))return 'Riwayat perubahan rusak';
    return null;
  };
  S.activeShift = () => S.db.get().openShifts.find(x=>!x.closedAt);
  const oldState = S.shiftState;
  S.shiftState = username => {
    const st=oldState(username), active=S.activeShift(username);
    st.awal=active?active.awal:null;
    const range=S.shiftWindow(username),cash=S.db.get().cash.filter(c=>S.inShift(c,range));
    st.kasMasuk=cash.filter(c=>c.method==='T'&&c.type==='in').reduce((n,c)=>n+c.amount,0);
    st.kasKeluar=cash.filter(c=>c.method==='T'&&c.type!=='in').reduce((n,c)=>n+c.amount,0);
    st.penjualanTunai=st.tunai;
    st.tunai+=st.kasMasuk-st.kasKeluar;
    return st;
  };
  S.openShift = awal => {
    const s=user(false), db=S.db.get();if(S.activeShift())throw new Error('Kasir sudah dibuka; uang awal laci dikunci sampai tutup kasir');
    awal=S.moneyValue(awal);if(!Number.isSafeInteger(awal)||awal<0)throw new Error('Uang awal laci tidak valid');
    const r={id:id('O'),username:s.username,awal,openedAt:Date.now(),from:S.shiftState(s.username).from};db.openShifts.push(r);S.db.save();return r;
  };
  const close=S.closeShift;
  S.closeShift = o => { const s=user(false), a=S.activeShift();if(!a)throw new Error('Buka kasir dan catat uang awal laci terlebih dahulu');const r=close(Object.assign({},o,{awal:a.awal}));return r; };
  // Wrapper below turns each business operation into one persistence step.
  /* Kategori uang toko. Ambil pribadi dan pinjaman mengurangi modal / menjadi tagihan, bukan biaya, sehingga tidak mengurangi untung. */
  S.CASH_KAT = { 'out:biaya': 'Biaya toko', 'out:prive': 'Ambil pribadi (owner)', 'out:pinjaman': 'Kasbon karyawan', 'out:supplier': 'Bayar supplier', 'in:modal': 'Tambah modal (deposit)', 'in:pinjaman_kembali': 'Kasbon dibayar' };
  S.cashKat = c => c.type === 'refund' ? 'refund' : (c.kategori || (c.type === 'in' ? 'modal' : 'biaya'));
  S.cashLabel = c => (c.type === 'refund' ? 'Pengembalian dana' : c.pihak === 'owner' && S.cashKat(c) === 'pinjaman_kembali' ? 'Owner mengembalikan uang' : c.pihak === 'owner' && S.cashKat(c) === 'pinjaman' ? 'Pinjaman owner (catatan lama)' : S.CASH_KAT[c.type + ':' + S.cashKat(c)] || c.type) + (c.pihak === 'karyawan' ? ' · Karyawan ' + ((S.employees().find(e => e.id === c.karyawanId) || {}).nama || '-') : '');
  /* Karyawan dan kasbon: kasbon dipotong dari gaji pada tanggal gajian (28). */
  S.GAJIAN = 28;
  S.employees = () => S.db.get().employees || [];
  S.nextGajian = now => { const n = now || Date.now(), d = new Date(n), at = (y, m) => new Date(y, m, Math.min(S.GAJIAN, new Date(y, m + 1, 0).getDate()), 23, 59, 59, 999).getTime(); let t = at(d.getFullYear(), d.getMonth()); if (t < n) t = at(d.getFullYear(), d.getMonth() + 1); return t; };
  S.kasbonSaldo = e => { const cash = S.db.get().cash, sum = (kat, type) => cash.filter(c => c.karyawanId === e.id && c.type === type && c.kategori === kat).reduce((a, c) => a + c.amount, 0); return sum('pinjaman', 'out') - sum('pinjaman_kembali', 'in') - (e.potongan || []).reduce((a, p) => a + p.amount, 0); };
  S.saveEmployee = o => {
    const s = user(true), db = S.db.get(); if (!Array.isArray(db.employees)) db.employees = [];
    const nama = String(o.nama || '').trim().replace(/\s+/g, ' '), key = S.custKey(nama), gaji = S.moneyValue(o.gaji);
    if (!nama || nama.length > 80 || !key) throw new Error('Nama karyawan wajib diisi (maksimal 80 karakter)');
    if (!Number.isSafeInteger(gaji) || gaji < 0 || gaji > 1e9) throw new Error('Gaji harus berupa rupiah bulat, 0 sampai 1.000.000.000');
    if (db.employees.some(e => S.custKey(e.nama) === key && e.id !== o.id)) throw new Error('Nama karyawan sudah ada. Beri pembeda pada nama.');
    let e = o.id ? db.employees.find(x => x.id === o.id) : null; if (o.id && !e) throw new Error('Karyawan tidak ditemukan');
    const before = e ? JSON.stringify(e) : null;
    if (e) { e.nama = nama; e.gaji = gaji; if (o.aktif !== undefined) e.aktif = !!o.aktif; if (e.aktif === false && S.kasbonSaldo(e) > 0) { Object.assign(e, JSON.parse(before)); throw new Error('Karyawan masih punya kasbon. Lunasi atau potong gaji dulu sebelum dinonaktifkan.'); } }
    else { e = { id: 'K' + String(db.employees.reduce((m, x) => Math.max(m, parseInt(String(x.id).slice(1), 10) || 0), 0) + 1).padStart(3, '0'), nama, gaji, aktif: true, potongan: [], dibuat: Date.now(), by: s.username }; db.employees.push(e); }
    try { S.db.save(); } catch (err) { if (before) Object.assign(e, JSON.parse(before)); else db.employees.pop(); throw err; }
    return e;
  };
  S.potongGaji = o => {
    const s = user(true), e = S.employees().find(x => x.id === o.karyawanId), amount = S.moneyValue(o.amount);
    if (!e) throw new Error('Karyawan tidak ditemukan');
    if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('Nominal potongan harus lebih dari Rp 0');
    if (amount > S.kasbonSaldo(e)) throw new Error('Potongan melebihi sisa kasbon ' + S.rp(S.kasbonSaldo(e)));
    const p = { id: id('G'), t: Date.now(), amount, by: s.username, note: String(o.note || '').trim().slice(0, 200) };
    (e.potongan = e.potongan || []).push(p);
    try { S.db.save(); } catch (err) { e.potongan.pop(); throw err; }
    return p;
  };
  S.addCash = o => {
    const s=user(false), amount=S.moneyValue(o.amount), note=String(o.note||'').trim();
    // Owner tidak membuka kasir: uang toko owner dicatat tanpa laci; kasir tetap wajib membuka kasir.
    if(s.role!=='owner'&&!S.activeShift(s.username))throw new Error('Buka kasir dahulu di menu Buka / Tutup Kasir');
    if(!Number.isSafeInteger(amount)||amount<=0)throw new Error('Nominal harus lebih dari Rp 0');
    if(!['in','out'].includes(o.type)||!['T','B','Q'].includes(o.method))throw new Error('Jenis / metode uang tidak valid');
    const kategori=o.kategori||(o.type==='in'?'modal':'biaya');
    if(!S.CASH_KAT[o.type+':'+kategori]||kategori==='supplier')throw new Error('Kategori uang toko tidak valid. Pembayaran supplier dicatat dari menu Supplier.');
    if(o.type==='in'||kategori!=='biaya')user(true);
    let pihak,karyawanId;
    if(kategori==='pinjaman'||kategori==='pinjaman_kembali'){
      pihak=o.pihak;if(!['karyawan','owner'].includes(pihak))throw new Error('Pilih pihaknya: karyawan atau owner');
      if(kategori==='pinjaman'&&pihak!=='karyawan')throw new Error('Kasbon hanya untuk karyawan. Owner yang mengambil uang toko dicatat lewat Ambil pribadi.');
      if(pihak==='karyawan'){
        const e=S.employees().find(x=>x.id===o.karyawanId&&x.aktif!==false);if(!e)throw new Error('Pilih karyawan dari daftar');karyawanId=e.id;const saldo=S.kasbonSaldo(e);
        if(kategori==='pinjaman'){if(!(e.gaji>0))throw new Error('Isi gaji karyawan dahulu di tab Karyawan dan kasbon');if(saldo+amount>e.gaji)throw new Error('Kasbon melebihi gaji. Batas kasbon '+S.rp(Math.max(0,e.gaji-saldo))+'. Ubah gaji di tab Karyawan bila perlu.');}
        else if(amount>saldo)throw new Error('Melebihi sisa kasbon karyawan ('+S.rp(saldo)+')');
      }
    }else if(o.pihak||o.karyawanId)throw new Error('Pihak hanya untuk kasbon karyawan atau pengembalian');
    if(note.length<3)throw new Error('Keterangan wajib diisi, minimal 3 huruf');
    if(o.method!=='T'&&String(o.ref||'').trim().length<4)throw new Error('Isi referensi transfer / QRIS minimal 4 karakter');
    const shiftNow=S.activeShift(s.username);
    if(shiftNow&&s.role!=='owner'&&o.method==='T'&&o.type==='out'&&amount>shiftNow.awal+S.shiftState(s.username).tunai)throw new Error('Uang tunai di laci tidak cukup');
    const c={id:id('C'),t:Date.now(),by:s.username,type:o.type,kategori,amount,method:o.method,note,ref:String(o.ref||'').trim()};if(shiftNow)c.shiftId=shiftNow.id;if(pihak){c.pihak=pihak;if(karyawanId)c.karyawanId=karyawanId;}S.db.get().cash.push(c);S.db.save();return c;
  };
  S.deleteCash = o => {
    user(true); const list = S.db.get().cash, i = list.findIndex(c => c.id === o.id);
    if (i < 0) throw new Error('Catatan tidak ditemukan');
    if (list[i].kategori === 'supplier') throw new Error('Pembayaran supplier tidak bisa dihapus dari sini');
    if (list[i].type === 'refund') throw new Error('Pengembalian dana retur dihapus lewat Pengaturan, Hapus riwayat retur');
    const [c] = list.splice(i, 1);
    try { S.db.save(); } catch (err) { list.splice(i, 0, c); throw err; }
    return c;
  };
  S.deletePotongan = o => {
    user(true); const e = S.employees().find(x => x.id === o.karyawanId), i = e ? (e.potongan || []).findIndex(p => p.id === o.id) : -1;
    if (i < 0) throw new Error('Potongan gaji tidak ditemukan');
    const [p] = e.potongan.splice(i, 1);
    try { S.db.save(); } catch (err) { e.potongan.splice(i, 0, p); throw err; }
    return p;
  };
  S.returnedQty = (no,index) => S.db.get().returns.filter(r=>r.no===no).reduce((n,r)=>n+r.lines.filter(l=>l.index===index).reduce((a,l)=>a+l.qty,0),0);
  S.returnQuote = (no,lines) => {
    const tx=S.db.get().tx.find(x=>x.no===no);if(!tx||tx.batal||!tx.lunas||tx.metode==='BON')throw new Error('Retur hanya untuk nota lunas non-BON yang belum dibatalkan');
    const seen=new Set();let amount=0,cost=0;
    if(!lines.length)throw new Error('Isi jumlah barang yang dikembalikan');
    const subtotal=tx.items.reduce((n,l)=>n+Math.round(l[1]*l[2]),0), ratio=(subtotal-tx.diskon)/subtotal;
    for(const l of lines){if(!Number.isInteger(l.index)||seen.has(l.index))throw new Error('Baris retur ganda / tidak valid');seen.add(l.index);const line=tx.items[l.index],p=line&&S.P(line[0]);if(!p)throw new Error('Barang retur tidak ditemukan');if(!Number.isFinite(l.qty)||l.qty<=0||Math.abs(S.round2(l.qty)-l.qty)>0.00001||(!S.isDecimalName(line[5]||p.satuan)&&!Number.isInteger(l.qty)))throw new Error('Jumlah retur tidak valid');const prev=S.returnedQty(no,l.index);if(prev+l.qty>line[1]+0.00001)throw new Error('Jumlah retur melebihi sisa pada nota');if(!['good','damaged'].includes(l.condition))throw new Error('Pilih kondisi barang');
      // Incremental cumulative rounding avoids excess refunds from repeated partial returns.
      amount+=Math.round((prev+l.qty)*line[2]*ratio)-Math.round(prev*line[2]*ratio);cost+=l.qty*line[3];}
    const paidBack=S.db.get().returns.filter(r=>r.no===no).reduce((n,r)=>n+r.amount,0);amount=Math.min(amount,tx.total-tx.ongkir-paidBack);if(amount<=0)throw new Error('Tidak ada nilai barang yang dapat dikembalikan');return {amount,cost};
  };
  S.returnItems = o => {
    const s=user(true), quote=S.returnQuote(o.no,o.lines), tx=S.db.get().tx.find(x=>x.no===o.no), db=S.db.get(), reason=String(o.reason||'').trim();
    if(reason.length<3)throw new Error('Alasan retur wajib diisi');
    if(!['T','B','Q'].includes(o.method))throw new Error('Metode pengembalian tidak valid');
    if(o.method!=='T'&&String(o.ref||'').trim().length<4)throw new Error('Referensi pengembalian dana wajib diisi');
    if(o.method==='T'&&s.role!=='owner'&&(!S.activeShift(s.username)||quote.amount>S.activeShift(s.username).awal+S.shiftState(s.username).tunai))throw new Error('Buka kasir dengan uang tunai yang cukup untuk pengembalian');
    const r={id:id('R'),no:o.no,t:Date.now(),by:s.username,lines:clone(o.lines),amount:quote.amount,cost:quote.cost,reason,method:o.method,ref:String(o.ref||'').trim()};
    o.lines.forEach(l=>{if(l.condition!=='good')return;const line=tx.items[l.index],p=S.P(line[0]),isi=S.lineIsi(line),base=S.round2(l.qty*isi);p.harga_beli=Math.round((p.stok*p.harga_beli+base*(line[3]/isi))/(p.stok+base));p.stok=S.round2(p.stok+base);S.moveWarna(p,line[9],base);const kr={id:id('K'),t:r.t,pid:p.id,delta:base,alasan:'Retur '+r.id+' / '+o.no+': '+reason,by:s.username};if(S.hasWarna(p)&&line[9])kr.warna=line[9];db.koreksi.push(kr);});
    const cash={id:id('C'),t:r.t,by:s.username,type:'refund',amount:r.amount,method:o.method,note:'Pengembalian dana '+r.id+' / '+o.no,ref:r.ref,returnId:r.id},active=S.activeShift(s.username);if(active)cash.shiftId=active.id;
    db.returns.push(r);db.cash.push(cash);S.db.save();return r;
  };
  S.returnTotals = (from,to) => S.db.get().returns.filter(r=>r.t>=from&&r.t<to).reduce((a,r)=>{a.amount+=r.amount;a.cost+=r.cost;return a;},{amount:0,cost:0});

  /* Supplier: tagihan (utang ke supplier), titip jual, dan jadwal kunjungan sales. */
  S.supplierProfiles = () => S.db.get().supplierProfiles || [];
  S.supplierBills = () => S.db.get().supplierBills || [];
  S.RSI = /^Retur (?:Sell In|barang masuk) (\S+)/;
  /* Rincian tagihan yang tertaut ke Barang Masuk: tiap baris = satu catatan masuk, dikurangi barang yang diretur ke supplier. */
  S.billLines = b => {
    if (b.pesan === 'dipesan') return (b.items || []).map(it => { const p = S.P(it.pid); return { m: { id: '', pid: it.pid, warna: it.warna }, p, merk: (p && p.merk && p.merk !== '-' ? p.merk : (p && p.jenis) || 'Lainnya'), qty: it.qty, ret: 0, hb: it.hb, sub: Math.round(it.qty * it.hb), potong: 0, planned: true }; });
    if (!b.masukIds) return [];
    const db = S.db.get(), back = {};
    db.koreksi.forEach(k => { const m = S.RSI.exec(k.alasan || ''); if (m) back[m[1]] = (back[m[1]] || 0) - k.delta; });
    return b.masukIds.map(id => db.masuk.find(x => x.id === id)).filter(m => m && !m.batal).map(m => { const p = S.P(m.pid), ret = S.round2(back[m.id] || 0); return { m, p, merk: (p && p.merk && p.merk !== '-' ? p.merk : (p && p.jenis)) || 'Lainnya', qty: m.qty, ret, hb: m.hb, sub: Math.round(m.qty * m.hb), potong: Math.round(ret * m.hb), pending: !!m.pending }; });
  };
  S.billOfMasuk = mid => S.supplierBills().find(b => !b.batal && b.masukIds && b.masukIds.includes(mid));
  S.billTotal = b => b.jenis === 'titip' ? Math.round((b.sold || 0) * b.hb) : (b.masukIds || b.items) ? S.billLines(b).reduce((a, l) => a + l.sub - l.potong, 0) : b.total;
  /* Dipanggil saat Barang Masuk disimpan dengan pilihan "catat sebagai utang". */
  S.tagihMasuk = (m, hari) => {
    const db = S.db.get(); if (!Array.isArray(db.supplierBills)) db.supplierBills = [];
    if (!m.supplier) throw new Error('Isi nama supplier untuk mencatat utang');
    const day = S.startOfDay(m.t), same = db.supplierBills.find(b => !b.batal && b.masukIds && b.supplier === m.supplier && (m.sj ? b.no === m.sj : (!b.no && S.startOfDay(b.t) === day)));
    if (same) { same.masukIds.push(m.id); m.billId = same.id; return same; }
    const d = Math.max(0, Math.min(365, Math.floor(Number(hari) || 30)));
    const b = { id: id('B'), jenis: 'tagihan', supplier: m.supplier, no: m.sj || '', t: m.t, due: day + d * 864e5 + 864e5 - 1, ket: 'Dari Barang Masuk', masukIds: [m.id], pays: [], by: m.by, dibuat: Date.now() };
    db.supplierBills.push(b); m.billId = b.id; return b;
  };
  S.billPaid = b => (b.pays || []).reduce((a, p) => a + p.amount, 0);
  S.billSisa = b => b.batal ? 0 : Math.max(0, S.billTotal(b) - S.billPaid(b));
  /* Jadwal tenor: uang muka (DP) lalu N cicilan tiap 7 / 14 / 30 hari. Status tiap cicilan dihitung dari total yang sudah dibayar. */
  S.billJadwal = (b, now) => {
    const tm = b.termin; if (!tm || tm.jenis !== 'tenor' || b.batal) return [];
    const n = now || Date.now(), total = S.billTotal(b), dp = tm.dp || 0, rest = Math.max(0, total - dp), k = tm.kali, base = Math.floor(rest / k), paid = S.billPaid(b);
    let cum = dp, firstOpen = true;
    return Array.from({ length: k }, (_, i) => { const plan = i === k - 1 ? rest - base * (k - 1) : base; cum += plan; const due = S.startOfDay(b.t) + (i + 1) * tm.interval * 864e5 + 864e5 - 1; let state = paid >= cum ? 'ok' : due < n ? 'telat' : firstOpen ? 'next' : 'later'; if (state !== 'ok') firstOpen = false; return { i: i + 1, due, plan, state }; });
  };
  S.billState = (b, now) => {
    const n = now || Date.now(); if (b.batal) return 'batal';
    if (b.pesan === 'dipesan' && !S.billPaid(b)) return 'dipesan';
    if (b.jenis === 'tagihan' && S.billSisa(b) === 0 && b.pesan !== 'dipesan') return 'lunas';
    if (b.jenis === 'titip') { const open = b.qty - (b.sold || 0) - (b.returned || 0); if (open <= 0 && S.billSisa(b) === 0) return 'lunas'; return S.billSisa(b) > 0 && b.due && b.due < n ? 'telat' : 'buka'; }
    if (S.billSisa(b) === 0) return 'lunas';
    const js = S.billJadwal(b, n); if (js.length) { if (js.some(x => x.state === 'telat')) return 'telat'; const nx = js.find(x => x.state === 'next'); return nx && nx.due - n <= 3 * 864e5 ? 'segera' : 'buka'; }
    if (!b.due) return 'buka';
    return b.due < n ? 'telat' : b.due - n <= 3 * 864e5 ? 'segera' : 'buka';
  };
  S.saveSupplier = o => {
    const s = user(true), db = S.db.get(); if (!Array.isArray(db.supplierProfiles)) db.supplierProfiles = [];
    const nama = String(o.nama || '').trim().replace(/\s+/g, ' '), key = S.custKey(nama);
    if (!nama || nama.length > 80 || !key) throw new Error('Nama supplier wajib diisi (maksimal 80 karakter)');
    const sales = String(o.sales || '').trim().slice(0, 80), catatan = String(o.catatan || '').trim().slice(0, 200);
    let telepon = String(o.telepon || '').trim(); if (telepon) { const ph = S.phoneCheck(telepon, { required: true }); if (!ph.valid) throw new Error(ph.error); telepon = ph.national; }
    const hari = [...new Set((o.hari || []).map(Number))].filter(d => Number.isInteger(d) && d >= 0 && d <= 6).sort();
    if (db.supplierProfiles.some(x => S.custKey(x.nama) === key && x.id !== o.id)) throw new Error('Supplier "' + nama + '" sudah terdaftar');
    let p = o.id ? db.supplierProfiles.find(x => x.id === o.id) : null; if (o.id && !p) throw new Error('Supplier tidak ditemukan');
    const before = p ? JSON.stringify(p) : null;
    if (p) Object.assign(p, { nama, sales, telepon, hari, catatan });
    else { p = { id: 'S' + String(db.supplierProfiles.reduce((m, x) => Math.max(m, parseInt(String(x.id).slice(1), 10) || 0), 0) + 1).padStart(3, '0'), nama, sales, telepon, hari, catatan, dibuat: Date.now(), by: s.username }; db.supplierProfiles.push(p); }
    if (!db.suppliers.includes(nama)) db.suppliers.push(nama);
    try { S.db.save(); } catch (err) { if (before) Object.assign(p, JSON.parse(before)); else db.supplierProfiles.pop(); throw err; }
    return p;
  };
  S.addSupplierBill = o => {
    const s = user(true), db = S.db.get(); if (!Array.isArray(db.supplierBills)) db.supplierBills = [];
    const jenis = o.jenis === 'titip' ? 'titip' : 'tagihan', supplier = String(o.supplier || '').trim().slice(0, 80);
    if (!supplier) throw new Error('Pilih atau isi nama supplier');
    const t = Number.isSafeInteger(o.t) ? o.t : Date.now(), due = Number.isSafeInteger(o.due) ? o.due : 0;
    if (due && due < S.startOfDay(t)) throw new Error('Jatuh tempo tidak boleh sebelum tanggal faktur');
    const b = { id: id('B'), jenis, supplier, no: String(o.no || '').trim().slice(0, 60), t, due, ket: String(o.ket || '').trim().slice(0, 200), pays: [], by: s.username, dibuat: Date.now() };
    if (jenis === 'tagihan') { const total = S.moneyValue(o.total); if (!Number.isSafeInteger(total) || total <= 0 || total > 1e10) throw new Error('Total tagihan harus lebih dari Rp 0'); b.total = total; }
    else {
      const p = S.P(o.pid), qty = Number(o.qty), hb = S.moneyValue(o.hb);
      if (!p) throw new Error('Pilih barang titipan'); if (!(qty > 0) || qty > 1e6) throw new Error('Jumlah titipan harus lebih dari 0');
      if (!Number.isSafeInteger(hb) || hb <= 0) throw new Error('Harga setor ke supplier harus lebih dari Rp 0');
      Object.assign(b, { pid: p.id, qty: S.round2(qty), hb, sold: 0, returned: 0 });
    }
    if (!db.suppliers.includes(supplier)) db.suppliers.push(supplier);
    ensureProfile(db, supplier, s.username);
    db.supplierBills.push(b);
    try { S.db.save(); } catch (err) { db.supplierBills.pop(); throw err; }
    return b;
  };
  /* Pembayaran ke supplier selalu punya sumber dana (tunai laci / transfer / QRIS) dan tercatat sebagai uang keluar. */
  const sumberDana = (s, o, amount, billId, label) => {
    const method = o.method;
    if (!['T', 'B', 'Q'].includes(method)) throw new Error('Pilih sumber dana pembayaran: tunai, transfer, atau QRIS');
    const ref = String(o.ref || '').trim().slice(0, 80);
    if (method !== 'T' && ref.length < 4) throw new Error('Isi referensi transfer / QRIS minimal 4 karakter');
    const c = { id: id('C'), t: Date.now(), by: s.username, type: 'out', kategori: 'supplier', amount, method, note: label, ref, billId };
    if (method === 'T') {
      const sh = S.activeShift(s.username); if (!sh) throw new Error('Buka kasir dahulu untuk bayar tunai dari laci');
      if (amount > sh.awal + S.shiftState(s.username).tunai) throw new Error('Uang tunai di laci tidak cukup');
      c.shiftId = sh.id;
    }
    return c;
  };
  const catatBayar = (s, o, b, amount, note, t) => {
    const c = sumberDana(s, o, amount, b.id, (note || 'Bayar supplier') + ' · ' + b.supplier);
    const p = { id: id('Y'), t: t || Date.now(), amount, by: s.username, note, method: c.method, ref: c.ref, cashId: c.id }; c.payId = p.id;
    return { p, c };
  };
  S.paySupplierBill = o => {
    const s = user(true), b = S.supplierBills().find(x => x.id === o.id), amount = S.moneyValue(o.amount);
    if (!b || b.batal) throw new Error('Tagihan tidak ditemukan');
    if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('Nominal bayar harus lebih dari Rp 0');
    if (amount > S.billSisa(b)) throw new Error('Nominal melebihi sisa tagihan ' + S.rp(S.billSisa(b)));
    const { p, c } = catatBayar(s, o, b, amount, String(o.note || '').trim().slice(0, 200));
    const cash = S.db.get().cash; b.pays.push(p); cash.push(c);
    try { S.db.save(); } catch (err) { b.pays.pop(); cash.pop(); throw err; }
    return p;
  };
  S.titipUpdate = o => {
    user(true); const b = S.supplierBills().find(x => x.id === o.id);
    if (!b || b.batal || b.jenis !== 'titip') throw new Error('Titip jual tidak ditemukan');
    const sold = Number(o.sold || 0), ret = Number(o.returned || 0);
    if (!(sold >= 0) || !(ret >= 0) || !(sold + ret > 0)) throw new Error('Isi jumlah terjual atau dikembalikan');
    if (S.round2(b.sold + b.returned + sold + ret) > b.qty) throw new Error('Melebihi jumlah titipan (sisa ' + S.num(S.round2(b.qty - b.sold - b.returned)) + ')');
    const bs = b.sold, br = b.returned; b.sold = S.round2(b.sold + sold); b.returned = S.round2(b.returned + ret);
    try { S.db.save(); } catch (err) { b.sold = bs; b.returned = br; throw err; }
    return b;
  };
  S.voidSupplierBill = o => {
    user(true); const b = S.supplierBills().find(x => x.id === o.id);
    if (!b || b.batal) throw new Error('Catatan tidak ditemukan');
    if (b.pays.length) throw new Error('Sudah ada pembayaran, tidak bisa dibatalkan');
    const reason = String(o.reason || '').trim(); if (reason.length < 3) throw new Error('Alasan pembatalan wajib diisi');
    b.batal = { t: Date.now(), reason };
    try { S.db.save(); } catch (err) { delete b.batal; throw err; }
    return b;
  };
  /* Pesan / catat barang dari supplier: banyak barang, cara bayar (lunas / tempo / tenor), barang sudah datang atau baru dipesan. */
  const terimaBarang = b => {
    b.items.forEach(it => { if (it.masukId) return; const m = S.addStockIn({ pid: it.pid, warna: it.warna, qty: it.qty, hb: it.hb, supplier: b.supplier, sj: b.no }); it.masukId = m.id; m.billId = b.id; b.masukIds.push(m.id); });
    b.pesan = 'diterima'; b.terimaT = Date.now();
  };
  const ensureProfile = (db, nama, by) => {
    if (!Array.isArray(db.supplierProfiles)) db.supplierProfiles = [];
    const key = S.custKey(nama); if (!key || db.supplierProfiles.some(x => S.custKey(x.nama) === key)) return;
    db.supplierProfiles.push({ id: 'S' + String(db.supplierProfiles.reduce((m, x) => Math.max(m, parseInt(String(x.id).slice(1), 10) || 0), 0) + 1).padStart(3, '0'), nama, sales: '', telepon: '', hari: [], catatan: '', dibuat: Date.now(), by });
  };
  S.pesanSupplier = o => {
    const s = user(true), db = S.db.get(); if (!Array.isArray(db.supplierBills)) db.supplierBills = [];
    const supplier = String(o.supplier || '').trim().slice(0, 80); if (!supplier) throw new Error('Pilih atau isi nama supplier');
    if (!Array.isArray(o.items) || !o.items.length || o.items.length > 200) throw new Error('Tambahkan minimal satu barang');
    const seen = new Set(), items = o.items.map(x => {
      const p = S.P(x.pid), qty = Number(x.qty), hb = S.moneyValue(x.hb), warna = String(x.warna || '').trim();
      if (!p) throw new Error('Barang tidak ditemukan, pilih dari daftar');
      if (S.hasWarna(p) && !p.warna.includes(warna)) throw new Error('Pilih warna untuk ' + p.nama); if (!S.hasWarna(p) && warna) throw new Error(p.nama + ' tidak punya pilihan warna');
      const dk = p.id + '|' + warna; if (seen.has(dk)) throw new Error(p.nama + (warna ? ' (' + warna + ')' : '') + ' dobel, gabungkan jumlahnya');
      if (!(qty > 0) || qty > 1e6) throw new Error('Jumlah ' + p.nama + ' harus lebih dari 0'); if (!S.isDecimalUnit(p) && !Number.isInteger(qty)) throw new Error('Jumlah ' + p.nama + ' harus bilangan bulat');
      if (!Number.isSafeInteger(hb) || hb < 0) throw new Error('Harga beli ' + p.nama + ' tidak valid'); seen.add(dk); const row = { pid: p.id, qty: S.round2(qty), hb }; if (warna) row.warna = warna; return row;
    });
    const total = items.reduce((a, it) => a + Math.round(it.qty * it.hb), 0); if (total <= 0) throw new Error('Total pesanan harus lebih dari Rp 0');
    const t = Date.now(), jenis = ['lunas', 'tempo', 'tenor'].includes(o.bayar) ? o.bayar : 'lunas';
    const cashNew = [];
    const b = { id: id('B'), jenis: 'tagihan', supplier, no: String(o.no || '').trim().slice(0, 60), t, due: 0, ket: String(o.ket || '').trim().slice(0, 200), items, pesan: 'dipesan', masukIds: [], pays: [], termin: { jenis }, by: s.username, dibuat: t };
    const hari = Math.max(0, Math.min(365, Math.floor(Number(o.hari) || 30)));
    if (jenis === 'tempo') { b.termin.hari = hari; b.due = S.startOfDay(t) + hari * 864e5 + 864e5 - 1; }
    if (jenis === 'tenor') {
      const kali = Math.floor(Number(o.kali)), interval = Number(o.interval), dp = S.moneyValue(o.dp || 0);
      if (!(kali >= 2 && kali <= 12)) throw new Error('Jumlah cicilan 2 sampai 12 kali'); if (![7, 14, 30].includes(interval)) throw new Error('Jarak cicilan 7, 14, atau 30 hari');
      if (!Number.isSafeInteger(dp) || dp < 0 || dp >= total) throw new Error('Uang muka (DP) harus kurang dari total ' + S.rp(total));
      b.termin = { jenis, kali, interval, dp }; b.due = S.startOfDay(t) + kali * interval * 864e5 + 864e5 - 1;
      if (dp > 0) { const r = catatBayar(s, o, b, dp, 'Uang muka (DP)', t); b.pays.push(r.p); cashNew.push(r.c); }
    }
    if (jenis === 'lunas') { const r = catatBayar(s, o, b, total, 'Lunas saat pesan', t); b.pays.push(r.p); cashNew.push(r.c); }
    if (cashNew.length) { if (!Array.isArray(db.cash)) db.cash = []; db.cash.push(...cashNew); }
    db.supplierBills.push(b);
    if (!db.suppliers.includes(supplier)) db.suppliers.push(supplier);
    ensureProfile(db, supplier, s.username);
    if (o.terima) terimaBarang(b);
    S.db.save();
    return b;
  };
  S.terimaPesanan = o => {
    user(true); const b = S.supplierBills().find(x => x.id === o.id);
    if (!b || b.batal || b.pesan !== 'dipesan') throw new Error('Pesanan tidak ditemukan atau sudah diterima');
    terimaBarang(b); S.db.save(); return b;
  };
  /* Pengingat: sales datang hari ini (menurut jadwal) dan tagihan yang jatuh tempo. */
  S.supplierReminders = now => {
    const n = now || Date.now(), day = new Date(n).getDay();
    const visits = S.supplierProfiles().filter(p => (p.hari || []).includes(day));
    const due = S.supplierBills().filter(b => ['telat', 'segera'].includes(S.billState(b, n)) && S.billSisa(b) > 0);
    return { visits, due };
  };
  const rawSave=S.db.save;
  let inside=false;
  S.db.save = function(){ if(!inside)return rawSave(); };
  const atom = (name,owner) => {const fn=S[name];S[name]=function(...args){user(owner);S.assertWritable();if(inside)return fn(...args);S.db.get();inside=true;try{const out=fn(...args);if(name==='closeShift'){S.db.get().openShifts.forEach(x=>{if(!x.closedAt)x.closedAt=out.to;});}inside=false;rawSave();return out;}catch(e){inside=false;S.db.reload();S.db.get();throw e;}};};
  for(const n of ['checkout','confirmPayment','receiveBon','closeShift','openShift','addCash','addStockIn','adjustStock','addProducts'])if(S[n])atom(n,false);   // peran dicek di fungsinya
  for(const n of ['addUser','setUserActive'])if(S[n])atom(n,'owner');   // owner: akun
  for(const n of ['approveStockIn','voidTx','voidStockIn','deleteProduct','returnItems','saveEmployee','potongGaji','deleteCash','deletePotongan','saveSupplier','addSupplierBill','paySupplierBill','titipUpdate','voidSupplierBill','pesanSupplier','terimaPesanan'])if(S[n])atom(n,true);
  const voidIn=S.voidStockIn;
  S.voidStockIn=(id,reason)=>{const m=S.db.get().masuk.find(x=>x.id===id),p=m&&S.P(m.pid);if(m&&p&&!m.pending&&m.hb!==p.harga_beli)throw new Error('Harga beli telah dihitung rata-rata. Gunakan Koreksi stok dan periksa harga beli agar pembatalan tidak mengubah nilai stok barang secara keliru.');return voidIn(id,reason);};
  const voidTx=S.voidTx;
  S.voidTx=(no,reason)=>{const tx=S.db.get().tx.find(x=>x.no===no);if(tx&&(tx.lunas||S.db.get().returns.some(r=>r.no===no)||(tx.metode==='BON'&&S.bonPaid(tx)>0)))throw new Error('Nota sudah menerima pembayaran. Gunakan Retur barang di Kas & Retur; BON berbayar perlu penyelesaian pengembalian khusus.');return voidTx(no,reason);};
})(window.SRB, window);
