const fs=require('fs');const store={};
global.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>delete store[k]};
global.window=global;global.document={addEventListener(){},documentElement:{addEventListener(){}},contains(){return true}};
global.Event=class{constructor(t){this.type=t}};global.addEventListener=()=>{};global.dispatchEvent=()=>{};global.matchMedia=()=>({matches:false});
global.location={};
for(const f of ['core','seed'])eval(fs.readFileSync(__dirname+'/../../public/js/'+f+'.js','utf8'));
const S=window.SRB;let ok=0,bad=0;const t=(n,c)=>{c?ok++:bad++;console.log(c?'PASS':'FAIL',n)};
const thr=f=>{try{f();return null}catch(e){return e.message}};
S.login('owner','admin123')||S.login('admin','admin123');
const db=S.db.get();
t('migrasi snapshot nota lama',db.v>=2&&db.tx[0].items[0][4]);
t('restore {products,tx} ditolak',/ditolak/.test(thr(()=>S.db.importJSON('{"products":[],"tx":[]}'))));
t('restore bukan JSON ditolak',/JSON/.test(thr(()=>S.db.importJSON('xx'))));
t('data tetap utuh setelah restore gagal',S.db.get().users.length>0);
t('restore valid diterima',thr(()=>S.db.importJSON(S.db.exportJSON()))===null);
const p=S.db.get().products.find(x=>x.stok>5);const st=p.stok;
const tx=S.checkout({items:[{pid:p.id,qty:1}],metode:'Q',bayar:0});
t('checkout simpan snapshot',tx.items[0][4]===p.nama&&tx.items[0][6]===p.sku);
p.nama='GANTI NAMA';t('nota lama tetap nama lama',tx.items[0][4]!=='GANTI NAMA');
const orig=localStorage.setItem;localStorage.setItem=()=>{throw new Error('quota')};
const stb=p.stok,n=S.db.get().tx.length;
t('checkout rollback saat save gagal',/dibatalkan/.test(thr(()=>S.checkout({items:[{pid:p.id,qty:1}],metode:'Q'})))&&p.stok===stb&&S.db.get().tx.length===n);
localStorage.setItem=orig;
t('koreksi tanpa alasan ditolak',/Alasan/.test(thr(()=>S.adjustStock({pid:p.id,delta:-1,alasan:''}))));
t('koreksi beralasan ok',thr(()=>S.adjustStock({pid:p.id,delta:-1,alasan:'rusak pecah'}))===null);
t('stok masuk tanggal masa depan ditolak',/masa depan/.test(thr(()=>S.addStockIn({pid:p.id,qty:1,hb:100,t:Date.now()+400*864e5}))));
t('stok masuk hb tak wajar ditolak',/Harga beli/.test(thr(()=>S.addStockIn({pid:p.id,qty:1,hb:-5,t:Date.now()}))));

// ---- urutan 2: akun, status pembayaran, tutup kasir
const ownerU=S.db.get().users.find(u=>u.role==='owner').username;
t('login owner',!!S.login(ownerU,'admin123'));
t('tambah akun kasir',thr(()=>S.addUser({username:'kasir2',nama:'Budi',role:'kasir',password:'rahasia1'}))===null);
t('username ganda ditolak',/sudah dipakai/.test(thr(()=>S.addUser({username:'kasir2',nama:'X',role:'kasir',password:'rahasia1'}))));
t('password pendek ditolak',/minimal 8/.test(thr(()=>S.addUser({username:'kasir3',nama:'X',role:'kasir',password:'123'}))));
t('tidak bisa nonaktifkan diri sendiri',/sedang dipakai/.test(thr(()=>S.setUserActive(ownerU,false))));
t('login kasir2',!!S.login('kasir2','rahasia1'));
t('kasir tak boleh tambah akun',/owner/.test(thr(()=>S.addUser({username:'k4',nama:'X',role:'kasir',password:'rahasia1'}))));
S.login(ownerU,'admin123');S.setUserActive('kasir2',false);
t('akun nonaktif tak bisa login',S.login('kasir2','rahasia1')===null);
S.setUserActive('kasir2',true);
S.login('kasir2','rahasia1');
const q=S.db.get().products.find(x=>x.stok>10);
const t0=Date.now()-1;
const pend=S.checkout({items:[{pid:q.id,qty:1}],metode:'B',konfirmasi:false});
t('transfer tanpa konfirmasi = menunggu bayar',pend.lunas===false&&pend.bayar===0);
t('nota pending tidak masuk laporan',!S.txBetween(t0,Date.now()+1e3).some(x=>x.no===pend.no));
t('lunas tanpa referensi ditolak',/Referensi/.test(thr(()=>S.checkout({items:[{pid:q.id,qty:1}],metode:'Q',konfirmasi:true,ref:'1'}))));
t('konfirmasi tanpa referensi ditolak',/Referensi/.test(thr(()=>S.confirmPayment(pend.no,''))));
S.confirmPayment(pend.no,'8812');
t('setelah konfirmasi masuk laporan',S.txBetween(t0,Date.now()+1e3).some(x=>x.no===pend.no));
const tn=S.checkout({items:[{pid:q.id,qty:2}],metode:'T',bayar:1e7});
const sh=S.shiftState('kasir2');
t('shift menghitung tunai kasir',sh.tunai===tn.total&&sh.transfer===pend.total);
t('selisih tanpa catatan ditolak',/Catatan/.test(thr(()=>S.closeShift({awal:100000,hitung:100000+tn.total-5000,catatan:''}))));
const rec=S.closeShift({awal:100000,hitung:100000+tn.total,catatan:''});
t('tutup kasir pas',rec.selisih===0&&S.shiftState('kasir2').tunai===0);
for(let i=0;i<5;i++)S.login('kasir2','salah');
t('login terkunci setelah 5x gagal',S.loginLock()>0&&S.login('kasir2','rahasia1')===null);
t('restore dengan shift tetap valid',S.validateDB(JSON.parse(S.db.exportJSON()))===null);

// ---- reset tidak menyentuh akun/pengaturan, mulai bersih, data rusak tidak ditimpa, pencarian multi-kata, impor
localStorage.removeItem('tbsrb.lock.v1');   // kunci login dari tes sebelumnya
t('login owner sebelum tes reset',!!S.login(ownerU,'admin123')&&S.isOwner());
const hashBaru=S.hash('rahasiaBaru1');
S.db.get().users.find(u=>u.username===ownerU).hash=hashBaru;
S.db.get().settings.toko.nama='Toko Uji';S.db.get().settings.bank.rek='9998887776';S.db.save();
const nUsers=S.db.get().users.length,nProd=S.db.get().products.length;
S.db.reset('kosong');
const d2=S.db.get();
t('Kosongkan: password tetap',d2.users.find(u=>u.username===ownerU).hash===hashBaru);
t('Kosongkan: akun tambahan (kasir2) tetap',d2.users.length===nUsers&&d2.users.some(u=>u.username==='kasir2'));
t('Kosongkan: nama toko & rekening tetap',d2.settings.toko.nama==='Toko Uji'&&d2.settings.bank.rek==='9998887776');
t('Kosongkan: riwayat hilang, barang tetap, stok 0',d2.tx.length===0&&d2.masuk.length===0&&d2.koreksi.length===0&&d2.shift.length===0&&d2.products.length===nProd&&d2.products.every(x=>x.stok===0));
t('Kosongkan: barang kustom ikut bertahan (tidak kembali ke katalog contoh)',(()=>{S.addProducts([{nama:'Barang Kustom Uji',kategori:'Cat',harga_beli:1000,harga_jual:2000,satuan:'pcs',min:1,stok:3}]);S.db.reset('kosong');return S.db.get().products.some(x=>x.nama==='Barang Kustom Uji'&&x.stok===0);})());
t('salinan otomatis dibuat sebelum reset',!!S.db.snapshotInfo());
S.db.reset('bersih');
const d3=S.db.get();
t('Mulai dari nol: barang & riwayat kosong, flag demo mati',d3.products.length===0&&d3.tx.length===0&&d3.demo===false);
t('Mulai dari nol: akun & pengaturan tetap',d3.users.some(u=>u.username==='kasir2')&&d3.settings.toko.nama==='Toko Uji');
t('pulihkan salinan otomatis mengembalikan data sebelum reset',(()=>{S.db.restoreSnapshot();return S.db.get().products.length>0;})());
S.db.reset();
t('Reset data contoh: flag demo menyala & akun tetap',S.db.get().demo===true&&S.db.get().products.length>100&&S.db.get().users.some(u=>u.username==='kasir2'));

// data rusak tidak boleh ditimpa
S.toast=()=>{};   // lingkungan uji tidak punya DOM; toast hanya tampilan
S.db.reload();localStorage.setItem('tbsrb.db.v1','{"products":[{"id":"P1"');   // JSON terpotong
const rusak=localStorage.getItem('tbsrb.db.v1');
S.db.get();
t('data rusak terdeteksi, bukan diganti data contoh',!!S.db.corrupt()&&S.db.get().products.length===0&&localStorage.getItem('tbsrb.db.v1')===rusak);
t('simpan diblokir saat data rusak (data lama aman)',/rusak/.test(thr(()=>S.db.save()))&&localStorage.getItem('tbsrb.db.v1')===rusak);
t('salinan data rusak tersimpan terpisah',localStorage.getItem('tbsrb.rusak.v1')===rusak);
localStorage.setItem('tbsrb.db.v1','{"products":[],"tx":[]}');S.db.reload();S.db.get();
t('struktur tidak lengkap juga dianggap rusak',!!S.db.corrupt());
const cadangan=(()=>{S.db.reload();localStorage.removeItem('tbsrb.db.v1');const o=S.seed();return JSON.stringify(o);})();
localStorage.setItem('tbsrb.db.v1','xx');S.db.reload();S.db.get();
t('pulihkan dari cadangan saat rusak',thr(()=>S.db.importJSON(cadangan))===null&&!S.db.corrupt()&&S.db.get().products.length>100);
S.login(ownerU,'admin123');
// save() setelah cache dikosongkan tab lain tidak boleh menulis "null"
S.db.reload();S.db.save();
t('save() setelah cache dibuang tidak menulis null',localStorage.getItem('tbsrb.db.v1')!=='null'&&S.db.get().products.length>100);

// pencarian multi-kata
const hit=q=>S.db.get().products.filter(x=>S.matchProduct(x,S.tokens(q))).length;
t('cari "cat putih" menemukan barang',hit('cat putih')>0);
t('cari "tembok cat" (urutan terbalik) menemukan barang',hit('tembok cat')>0);
t('cari "avian cat" menemukan barang',hit('avian cat')>0);
t('cari kata yang tidak ada = 0',hit('cat zzzxx')===0);
t('kata dengan spasi ganda/koma tetap jalan',hit('  cat   putih ')===hit('cat,putih')&&hit('cat putih')>0);

// validasi barang
const base={nama:'Paku Uji 5cm',kategori:'Lem',harga_beli:100,harga_jual:200,satuan:'pcs',min:2,stok:1};
t('barang valid lolos',S.validateProduct(base)===null);
t('stok minus ditolak',/Stok tidak boleh minus/.test(S.validateProduct(Object.assign({},base,{stok:-5}))));
t('minimum minus ditolak',/minimum tidak boleh minus/.test(S.validateProduct(Object.assign({},base,{min:-3}))));
t('stok pecahan untuk pcs ditolak',/bilangan bulat/.test(S.validateProduct(Object.assign({},base,{stok:2.5}))));
t('stok pecahan untuk meter diterima',S.validateProduct(Object.assign({},base,{nama:'Kabel Uji',satuan:'meter',stok:2.5}))===null);
t('harga beli minus ditolak',/Harga beli/.test(S.validateProduct(Object.assign({},base,{harga_beli:-1}))));
const exist=S.db.get().products[0];
t('nama kembar ditolak',/sudah ada/.test(S.validateProduct({nama:exist.nama,merk:exist.merk,jenis:exist.jenis,ukuran:exist.ukuran,motif:exist.motif,kategori:exist.kategori,harga_beli:1,harga_jual:2,satuan:'pcs',min:1})));
t('ubah barang sendiri tidak dianggap kembar',S.validateProduct({nama:exist.nama,merk:exist.merk,jenis:exist.jenis,ukuran:exist.ukuran,motif:exist.motif,harga_beli:1,harga_jual:2,satuan:exist.satuan,min:1},{id:exist.id})===null);

// tambah / hapus barang
const added=S.addProducts([Object.assign({},base,{nama:'Paku Uji A'}),Object.assign({},base,{nama:'Paku Uji B'})]);
t('addProducts membuat id & kode unik',added.length===2&&added[0].id!==added[1].id&&added[0].sku!==added[1].sku&&!!S.P(added[0].id));
t('barang tanpa riwayat boleh dihapus',thr(()=>S.deleteProduct(added[0].id))===null&&!S.P(added[0].id));
const dipakai=S.db.get().tx[0].items[0][0];
t('barang yang punya riwayat tidak boleh dihapus',/sudah punya riwayat/.test(thr(()=>S.deleteProduct(dipakai)))&&!!S.P(dipakai));
const origSet=localStorage.setItem;localStorage.setItem=()=>{throw new Error('quota')};
const nBefore=S.db.get().products.length;
t('addProducts rollback bila simpan gagal',/tidak ada yang ditambahkan/i.test(thr(()=>S.addProducts([Object.assign({},base,{nama:'Paku Uji C'})])))&&S.db.get().products.length===nBefore);
t('deleteProduct rollback bila simpan gagal',/tidak jadi dihapus/.test(thr(()=>S.deleteProduct(added[1].id)))&&!!S.P(added[1].id));
localStorage.setItem=origSet;
S.db.reload();

// CSV & angka
const rowsC=S.parseCSV('\ufeffnama;harga_jual;ket\r\n"Cat; Putih";"15.000";"ada ""kutip"""\r\nPaku;2500;x\r\n\r\n');
t('parseCSV: titik koma, kutip, BOM, baris kosong',rowsC.length===3&&rowsC[1][0]==='Cat; Putih'&&rowsC[1][2]==='ada "kutip"');
t('parseCSV: pemisah koma terdeteksi',S.parseCSV('a,b\n1,2').length===2&&S.parseCSV('a,b\n1,2')[1][1]==='2');
t('parseNum format Indonesia',[['15000',15000],['15.000',15000],['Rp 15.000',15000],['1.500,50',1500.5],['2,5',2.5],['1,500,000',1500000],['0',0]].every(([a,b])=>S.parseNum(a)===b));
t('parseNum teks bukan angka = NaN',Number.isNaN(S.parseNum('abc'))&&Number.isNaN(S.parseNum('12abc')));

console.log(ok+' lulus, '+bad+' gagal');
