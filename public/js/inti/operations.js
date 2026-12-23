(function(S){
 'use strict';if(!S.ok)return;const $=id=>document.getElementById(id),owner=S.isKepala(),me=S.session().username;
 let cashLimit=30,returnLimit=30,auditLimit=30,currentNo='';
 document.querySelectorAll('[data-owner-only]').forEach(e=>{if(!owner)e.remove();});
 S.moneyField($('cash-amount'));
 const error=(id,e)=>S.formMessage($(id),e?e.message:'');
 const cashPeriod=()=>{const days=Number($('cash-days').value),from=days?S.addDays(S.startOfDay(Date.now()),-(days-1)):0;return S.db.get().cash.filter(c=>c.t>=from).slice().reverse();};
 const cashList=()=>{const k=$('cash-kat-filter').value;return cashPeriod().filter(c=>k==='all'||S.cashKat(c)===k);};
 function renderCash(){const st=S.shiftState(me),a=S.activeShift(me);$('cash-summary').innerHTML=[['Uang awal laci saya',a?S.rp(a.awal):'Belum buka'],['Uang masuk saya',S.rp(st.kasMasuk)],['Uang keluar saya',S.rp(st.kasKeluar)]].concat(S.isOwner()?[['Ambil pribadi owner (periode ini)',S.rp(cashPeriod().filter(c=>S.cashKat(c)==='prive').reduce((a,c)=>a+c.amount,0))],['Kasbon karyawan berjalan',S.rp(S.employees().reduce((a,e)=>a+S.kasbonSaldo(e),0))],['Perkiraan uang di laci saya',a?S.rp(a.awal+st.kasMasuk-st.kasKeluar):'Belum buka']]:[]).map(x=>'<div>'+S.esc(x[0])+'<b>'+S.esc(x[1])+'</b></div>').join('');const KATS=[['biaya','Biaya toko'],['prive','Ambil pribadi (owner)'],['pinjaman','Kasbon karyawan'],['modal','Tambah modal (deposit)'],['pinjaman_kembali','Kasbon dibayar / owner kembalikan uang'],['refund','Pengembalian dana retur']],per=cashPeriod();$('cash-cat-sum').innerHTML=KATS.map(([k,l])=>{const rows=per.filter(c=>S.cashKat(c)===k);return rows.length?'<div>'+S.esc(l)+' ('+rows.length+')<b>'+S.rp(rows.reduce((a,c)=>a+c.amount,0))+'</b></div>':'';}).join('')||'';const list=cashList();$('cash-list').innerHTML=list.slice(0,cashLimit).map(c=>'<article class="ops-record"><header><b>'+S.esc(S.cashLabel(c))+'</b><b>'+S.rp(c.amount)+'</b></header><p>'+S.esc(c.note)+'</p><div class="rec-foot"><small>'+S.fmtDT(c.t)+' · '+S.esc(c.by)+' · '+S.metodeLabel(c.method)+(c.ref?' · '+S.esc(c.ref):'')+'</small>'+(owner&&c.type!=='refund'?'<button class="btn sm danger" data-cash-del="'+S.esc(c.id)+'" type="button">Hapus</button>':'')+'</div></article>').join('')||'<p class="empty">Belum ada catatan uang pada periode ini.</p>';$('cash-more').hidden=list.length<=cashLimit;}
 $('cash-form').onsubmit=e=>{e.preventDefault();const b=e.submitter;b.disabled=true;try{S.addCash({type:$('cash-type').value,kategori:($('cash-kat')||{}).value||undefined,pihak:($('cash-pihak')||{}).value||undefined,karyawanId:($('cash-karyawan')||{}).value||undefined,amount:$('cash-amount').value,method:$('cash-method').value,note:$('cash-note').value,ref:$('cash-ref').value});$('cash-form').reset();error('cash-error');S.toast('Catatan uang tersimpan');}catch(err){error('cash-error',err);}finally{b.disabled=false;}};
 $('cash-list').onclick=ev=>{const b=ev.target.closest('[data-cash-del]');if(!b)return;const id=b.getAttribute('data-cash-del'),c=S.db.get().cash.find(x=>x.id===id);if(!c)return;S.confirm('Hapus catatan '+S.cashLabel(c)+' '+S.rp(c.amount)+'? Riwayat dan saldo ikut berubah.','Hapus').then(y=>{if(y)delCash(id);});};
 function delCash(id){try{S.deleteCash({id});S.toast('Catatan dihapus','ok');renderCash();renderEmp();renderOwn();}catch(err){S.toast(err.message,'err');}}
 $('cash-days').onchange=()=>{cashLimit=30;renderCash();};$('cash-kat-filter').onchange=()=>{cashLimit=30;renderCash();};$('cash-more').onclick=()=>{cashLimit+=30;renderCash();};
 $('cash-export').onclick=()=>S.csv([['ID','Waktu','Petugas','Kategori','Jenis','Metode','Nominal','Keterangan','Referensi'],...cashList().map(c=>[c.id,S.fmtDT(c.t),c.by,S.cashLabel(c),c.type,S.metodeLabel(c.method),c.amount,c.note,c.ref])],'riwayat-uang-toko.csv');
 const lines=()=>Array.from(document.querySelectorAll('[data-return-qty]')).filter(e=>Number(e.value)>0).map(e=>({index:Number(e.dataset.returnQty),qty:Number(e.value),condition:$('return-condition-'+e.dataset.returnQty).value}));
 const quote=()=>{try{$('return-total').textContent='Dana dikembalikan: '+S.rp(S.returnQuote(currentNo,lines()).amount);error('return-error');}catch(e){$('return-total').textContent='Dana dikembalikan: Rp 0 (isi jumlah kembali di langkah 2)';}};
 $('return-find').onsubmit=e=>{e.preventDefault();$('return-form').hidden=true;try{if(!owner)throw new Error('Hanya owner yang boleh mencatat retur');const no=$('return-no').value.trim(),tx=S.db.get().tx.find(x=>x.no===no);if(!tx||tx.batal||!tx.lunas||tx.metode==='BON')throw new Error('Pilih nota lunas non-BON yang belum dibatalkan');currentNo=no;$('return-customer').textContent=tx.pelanggan+' · '+tx.no+' · '+S.fmtDT(tx.t);$('return-lines').innerHTML=tx.items.map((l,i)=>{const left=S.round2(l[1]-S.returnedQty(no,i)),p=S.P(l[0]);return '<div class="return-line"><div><b>'+S.esc(l[4])+'</b><p>Dibeli: '+S.num(l[1])+' '+S.esc(l[5])+' · Sudah diretur: '+S.num(l[1]-left)+' · Sisa: '+S.num(left)+'</p></div><label>Jumlah kembali<input type="number" data-return-qty="'+i+'" min="0" max="'+left+'" step="'+(S.isDecimalUnit(p)?'0.01':'1')+'" value="0"'+(left<=0?' disabled':'')+'></label><label>Kondisi<select id="return-condition-'+i+'"><option value="good">Layak jual</option><option value="damaged">Rusak / tidak dijual</option></select></label></div>';}).join('');$('return-form').hidden=false;$('return-form').reset();error('return-find-error');error('return-error');quote();}catch(err){error('return-find-error',err);}};
 $('return-lines').oninput=quote;
 $('return-form').onsubmit=e=>{e.preventDefault();const b=e.submitter;b.disabled=true;try{if(!$('return-confirm').checked)throw new Error('Konfirmasi barang dan pengembalian dana terlebih dahulu');S.returnItems({no:currentNo,lines:lines(),reason:$('return-reason').value,method:$('return-method').value,ref:$('return-ref').value});$('return-form').hidden=true;error('return-error');S.toast('Retur tersimpan. Stok layak jual dan catatan pengembalian dana diperbarui.');render();}catch(err){error('return-error',err);}finally{b.disabled=false;}};
 function renderReturns(){if(!owner)return;const list=S.db.get().returns.slice().reverse();$('return-list').innerHTML=list.slice(0,returnLimit).map(r=>'<article class="ops-record"><header><b>'+S.esc(r.no)+'</b><b>'+S.rp(r.amount)+'</b></header><p>'+S.esc(r.reason)+'</p>'+r.lines.map(l=>{const tx=S.db.get().tx.find(x=>x.no===r.no),line=tx.items[l.index];return '<p>'+S.esc(line[4])+' · '+S.num(l.qty)+' '+S.esc(line[5])+' · '+(l.condition==='good'?'Layak jual: stok ditambah':'Rusak: stok jual tidak ditambah')+'</p>';}).join('')+'<small>'+S.fmtDT(r.t)+' · '+S.esc(r.by)+' · '+S.metodeLabel(r.method)+'<br>'+S.esc(r.id)+'</small></article>').join('')||'<p class="empty">Belum ada retur.</p>';$('return-more').hidden=list.length<=returnLimit;}
 function renderAudit(){if(!owner)return;const list=S.db.get().audit.slice().reverse();$('audit-list').innerHTML=list.slice(0,auditLimit).map(a=>'<article class="ops-record"><header><b>'+S.esc(a.by)+'</b><small>'+S.fmtDT(a.t)+'</small></header>'+a.changes.map(c=>'<div class="audit-change"><b>'+S.esc(c.jenis)+' · '+S.esc(c.ref)+'</b>'+(c.before?'<pre>Sebelum: '+S.esc(JSON.stringify(c.before))+'</pre>':'')+(c.after?'<pre>Sesudah: '+S.esc(JSON.stringify(c.after))+'</pre>':'')+'</div>').join('')+'</article>').join('')||'<p class="empty">Perubahan baru akan tampil di sini.</p>';$('audit-more').hidden=list.length<=auditLimit;}
 $('return-more').onclick=()=>{returnLimit+=30;renderReturns();};$('audit-more').onclick=()=>{auditLimit+=30;renderAudit();};$('audit-export').onclick=()=>S.csv([['Waktu','Petugas','Tindakan','Referensi','Sebelum','Sesudah'],...S.db.get().audit.flatMap(a=>a.changes.map(c=>[S.fmtDT(a.t),a.by,c.jenis,c.ref,JSON.stringify(c.before||{}),JSON.stringify(c.after||{})]))],'jejak-perubahan.csv');
 /* ----- Karyawan dan kasbon ----- */
 function empForm(e){const body=document.createElement('div');body.innerHTML='<label class="f">Nama karyawan<input id="ef-nama" maxlength="80" value="'+S.esc(e?e.nama:'')+'"></label><label class="f">Gaji per bulan (Rp), bisa diubah kapan saja<input id="ef-gaji" inputmode="numeric" value="'+(e?S.moneyText(e.gaji):'')+'" placeholder="Contoh: 2.500.000"></label><p class="sm-t mut">Gaji menjadi batas kasbon. Kasbon dipotong saat gajian tanggal '+S.GAJIAN+'.</p>';S.moneyField(body.querySelector('#ef-gaji'));S.modal({title:e?'Ubah karyawan':'Tambah karyawan',body,actions:[{label:'Batal',cls:'ghost'},{label:'Simpan',cls:'primary',onClick(){try{S.saveEmployee({id:e&&e.id,nama:body.querySelector('#ef-nama').value,gaji:body.querySelector('#ef-gaji').value});S.toast('Karyawan tersimpan','ok');renderEmp();}catch(err){S.toast(err.message,'err');return false;}}}]});}
 function empHistory(e){const db=S.db.get(),rows=[...db.cash.filter(c=>c.karyawanId===e.id).map(c=>({t:c.t,jenis:c.kategori==='pinjaman'?'Kasbon diambil':'Kasbon dikembalikan',amount:c.amount,plus:c.kategori==='pinjaman',note:c.note,id:c.id,kind:'cash'})),...(e.potongan||[]).map(p=>({t:p.t,jenis:'Potong gaji',amount:p.amount,plus:false,note:p.note,id:p.id,kind:'pot'}))].sort((a,b)=>b.t-a.t);const body=document.createElement('div');body.innerHTML='<div class="note">Sisa kasbon <b>'+S.rp(S.kasbonSaldo(e))+'</b> · Gaji '+S.rp(e.gaji)+'</div>'+(rows.length?rows.map(r=>'<article class="ops-record"><header><b>'+S.esc(r.jenis)+'</b><b>'+(r.plus?'+':'-')+S.rp(r.amount)+'</b></header><p>'+S.esc(r.note||'')+'</p><small>'+S.fmtDT(r.t)+'</small>'+(owner?'<div class="ops-button-row"><button class="btn sm danger" data-hdel="'+r.kind+':'+S.esc(r.id)+'" type="button">Hapus</button></div>':'')+'</article>').join(''):'<p class="empty">Belum ada riwayat kasbon.</p>');body.onclick=async ev=>{const b=ev.target.closest('[data-hdel]');if(!b)return;const [k,id]=b.getAttribute('data-hdel').split(':');if(!await S.confirm('Hapus catatan ini? Sisa kasbon ikut berubah.','Hapus'))return;try{if(k==='cash')S.deleteCash({id});else S.deletePotongan({karyawanId:e.id,id});S.toast('Catatan dihapus','ok');b.closest('.ops-record').remove();renderEmp();renderCash();renderOwn();}catch(err){S.toast(err.message,'err');}};S.modal({title:'Riwayat kasbon · '+e.nama,body,wide:true,actions:[{label:'Tutup',cls:'ghost'}]});}
 function potongForm(e){const saldo=S.kasbonSaldo(e),body=document.createElement('div');body.innerHTML='<div class="note">'+S.esc(e.nama)+' · Sisa kasbon <b>'+S.rp(saldo)+'</b> · Gaji '+S.rp(e.gaji)+'</div><label class="f">Nominal potongan gaji (Rp)<input id="pg-amount" inputmode="numeric" value="'+S.moneyText(saldo)+'"></label><label class="f">Catatan<input id="pg-note" maxlength="200" value="Potong gaji tgl '+S.GAJIAN+'"></label>';S.moneyField(body.querySelector('#pg-amount'));S.modal({title:'Potong gaji',body,actions:[{label:'Batal',cls:'ghost'},{label:'Simpan potongan',cls:'primary',onClick(){try{S.potongGaji({karyawanId:e.id,amount:body.querySelector('#pg-amount').value,note:body.querySelector('#pg-note').value});S.toast('Potongan gaji tercatat','ok');renderEmp();}catch(err){S.toast(err.message,'err');return false;}}}]});}
 const fifo=(loans,paid)=>{let r=paid;return loans.map(l=>{const p=Math.min(r,l.amount);r-=p;return {...l,paid:p,sisa:l.amount-p};});};
 const stBadge=(l,w)=>l.sisa===0?'<span class="badge green">'+(w?'Sudah dikembalikan':'Lunas')+'</span>':l.paid>0?'<span class="badge amber">'+(w?'Dikembalikan ':'Dibayar ')+S.rp(l.paid)+', sisa '+S.rp(l.sisa)+'</span>':'<span class="badge red">'+(w?'Belum dikembalikan':'Belum dibayar')+'</span>';
 const loanRows=(loans,pays,empId)=>{const del=(k,id)=>owner?'<button class="btn sm danger" data-hdel="'+k+':'+S.esc(id)+':'+S.esc(empId||'')+'" type="button">Hapus</button>':'';const L=loans.slice().reverse().map(l=>'<div class="ln-row"><div><b>'+S.esc(S.fmtDate(l.t))+'</b><small>'+S.esc(l.note||'')+'</small></div><div class="ln-r"><b>'+S.rp(l.amount)+'</b>'+stBadge(l,!empId)+'</div>'+del('cash',l.id)+'</div>').join('')||'<p class="empty">Belum ada pinjaman.</p>';const P=pays.length?'<p class="ln-h">'+(empId?'Pembayaran':'Dikembalikan')+'</p>'+pays.slice().reverse().map(x=>'<div class="ln-row pay"><div><b>'+S.esc(S.fmtDate(x.t))+'</b><small>'+S.esc(x.note||x.jenis||'')+'</small></div><div class="ln-r"><b>'+S.rp(x.amount)+'</b></div>'+del(x.kind,x.id)+'</div>').join(''):'';return '<p class="ln-h">Pinjaman</p>'+L+P;};
 function empLoans(e){const cash=S.db.get().cash.filter(c=>c.karyawanId===e.id).sort((a,b)=>a.t-b.t),loans=cash.filter(c=>c.kategori==='pinjaman'),pays=[...cash.filter(c=>c.kategori==='pinjaman_kembali').map(c=>({t:c.t,amount:c.amount,note:c.note,id:c.id,kind:'cash'})),...(e.potongan||[]).map(p=>({t:p.t,amount:p.amount,note:p.note||'Potong gaji',id:p.id,kind:'pot'}))].sort((a,b)=>a.t-b.t);return {loans:fifo(loans,pays.reduce((a,x)=>a+x.amount,0)),pays};}
 function renderEmp(){const list=$('emp-list');if(!list)return;const emps=S.employees(),tgl=S.nextGajian(),total=emps.reduce((a,e)=>a+S.kasbonSaldo(e),0);$('emp-summary').innerHTML=[['Jumlah karyawan',String(emps.length)],['Total kasbon berjalan',S.rp(total)],['Gajian berikutnya',S.fmtDate(tgl)]].map(x=>'<div>'+S.esc(x[0])+'<b>'+S.esc(x[1])+'</b></div>').join('');list.innerHTML=emps.map(e=>{const k=S.kasbonSaldo(e),h=empLoans(e);return '<article class="ops-record"><header><b>'+S.esc(e.nama)+'</b><b>Gaji '+S.rp(e.gaji)+'</b></header><p>Kasbon berjalan <b>'+S.rp(k)+'</b>'+(k?' · dipotong '+S.fmtDate(tgl)+' · gaji diterima '+S.rp(Math.max(0,e.gaji-k)):'')+'</p><details class="ln-box"><summary>Riwayat pinjaman ('+h.loans.length+')</summary>'+loanRows(h.loans,h.pays,e.id)+'</details><div class="ops-button-row eq"><button class="btn sm" data-emp-edit="'+S.esc(e.id)+'">Ubah nama / gaji</button>'+(k>0?'<button class="btn sm" data-emp-cut="'+S.esc(e.id)+'">Potong gaji</button><button class="btn sm primary" data-emp-pay="'+S.esc(e.id)+'">Catat pembayaran</button>':'')+'</div></article>';}).join('')||'<p class="empty">Belum ada karyawan. Tambahkan karyawan dan isi gajinya.</p>';}
 function goPay(kind,empId){location.hash='kas';const find=t=>[...document.querySelectorAll('#cash-form button')].find(b=>b.textContent.includes(t));const a=find('Kasbon dibayar / uang kembali');if(!a)return;a.click();setTimeout(()=>{const b=find(kind==='emp'?'Karyawan (bayar kasbon)':'Owner (kembalikan uang)');if(b)b.click();if(empId){const s=$('cash-karyawan');if(s){s.value=empId;s.dispatchEvent(new Event('change',{bubbles:true}));}}const am=$('cash-amount');if(am)am.focus();},60);}
 const histDel=async ev=>{const b=ev.target.closest('[data-hdel]');if(!b)return false;const [k,id,emp]=b.getAttribute('data-hdel').split(':');if(!await S.confirm('Hapus catatan ini? Sisa kasbon dan saldo ikut berubah.','Hapus'))return true;try{if(k==='cash')S.deleteCash({id});else S.deletePotongan({karyawanId:emp,id});S.toast('Catatan dihapus','ok');renderEmp();renderOwn();renderCash();}catch(err){S.toast(err.message,'err');}return true;};
 if(owner&&$('emp-tabs')){$('emp-tabs').onclick=ev=>{const b=ev.target.closest('[data-t]');if(!b)return;$('emp-tabs').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));$('emp-pane').hidden=b.dataset.t!=='emp';$('own-pane').hidden=b.dataset.t!=='own';$('emp-add').hidden=b.dataset.t!=='emp';};$('own-list').onclick=histDel;}
 if(owner&&$('emp-add')){$('emp-add').onclick=()=>empForm(null);$('emp-list').onclick=async ev=>{if(await histDel(ev))return;const pb=ev.target.closest('[data-emp-pay]');if(pb){goPay('emp',pb.getAttribute('data-emp-pay'));return;}const g=(a)=>{const b=ev.target.closest('['+a+']');return b?S.employees().find(x=>x.id===b.getAttribute(a)):null;};const ed=g('data-emp-edit'),cu=g('data-emp-cut'),hi=g('data-emp-hist');if(ed)empForm(ed);else if(cu)potongForm(cu);else if(hi)empHistory(hi);};}
 function renderOwn(){const list=$('own-list');if(!list)return;const cash=S.db.get().cash.filter(c=>c.type!=='refund').sort((a,b)=>a.t-b.t),loans=cash.filter(c=>c.type==='out'&&(S.cashKat(c)==='prive'||(c.pihak==='owner'&&c.kategori==='pinjaman'))),pays=cash.filter(c=>c.type==='in'&&c.pihak==='owner'&&c.kategori==='pinjaman_kembali').map(c=>({t:c.t,amount:c.amount,note:c.note,id:c.id,kind:'cash'})),got=loans.reduce((a,c)=>a+c.amount,0),back=pays.reduce((a,x)=>a+x.amount,0);$('own-summary').innerHTML=[['Total diambil owner',S.rp(got)],['Sudah dikembalikan',S.rp(back)],['Belum dikembalikan',S.rp(Math.max(0,got-back))]].map(x=>'<div>'+S.esc(x[0])+'<b>'+S.esc(x[1])+'</b></div>').join('');list.innerHTML='<article class="ops-record"><header><b>Owner</b></header>'+loanRows(fifo(loans,back),pays,'')+'</article>';}
 if(owner&&$('own-all'))$('own-all').onclick=()=>{$('cash-kat-filter').value='all';$('cash-days').value='0';location.hash='kas';renderCash();};
 if(owner&&$('own-pay'))$('own-pay').onclick=()=>goPay('own');
 function render(){renderCash();renderEmp();renderOwn();renderReturns();renderAudit();}
 function tab(){const hash=location.hash.slice(1),active=owner&&['karyawan','retur','jejak'].includes(hash)?hash:'kas';for(const n of ['kas','karyawan','retur','jejak'])$('ops-'+n).hidden=n!==active;document.querySelectorAll('.ops-tabs a').forEach(a=>{const on=a.hash==='#'+active;a.classList.toggle('active',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});}
 window.addEventListener('hashchange',tab);window.addEventListener('srb:update',render);tab();render();
 const no=new URLSearchParams(location.search).get('nota');if(owner&&no){location.hash='retur';$('return-no').value=no;$('return-find').requestSubmit();}
})(window.SRB);

/* ===== ops-easy.js ===== */
/* TB SRB - ops-easy.js : Uang Toko & Retur dibuat bisa diisi dengan ketukan (pilihan), tanpa banyak mengetik.
   Isian asli tetap dipakai oleh operations.js; skrip ini hanya mengisinya. */
(function (S) {
  'use strict';
  if (!S.ok || document.body.dataset.page !== 'operasional') return;
  const $ = id => document.getElementById(id), owner = S.isKepala();
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const setVal = (input, v) => { input.value = v; input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })); };
  const chips = (items, onPick, cls) => {
    const box = el('div', 'choice-chips' + (cls ? ' ' + cls : ''));
    items.forEach(it => {
      const b = el('button', 'choice-chip', it.html || S.esc(it.label)); b.type = 'button'; b.dataset.v = it.value;
      b.onclick = () => { box.querySelectorAll('.choice-chip').forEach(x => x.classList.toggle('on', x === b)); onPick(it, b); };
      box.appendChild(b);
    });
    return box;
  };
  const mark = (box, v) => box.querySelectorAll('.choice-chip').forEach(x => x.classList.toggle('on', x.dataset.v === v));
  const step = (n, text) => el('div', 'choice-step', text);
  const panel = (n, text, ...nodes) => { const p = el('section', 'easy-panel full'); p.append(step(n, text), ...nodes.filter(Boolean)); return p; };

  /* ---------- Uang masuk / keluar ---------- */
  const form = $('cash-form'), type = $('cash-type'), method = $('cash-method'), amount = $('cash-amount'), note = $('cash-note');
  if (form && type) {
    const KEPERLUAN = {
      out: ['Bayar listrik', 'Beli bensin / solar', 'Makan & minum karyawan'],
      'out:prive': [],
      'out:pinjaman': [],
      in: ['Tambah uang ke laci (deposit)'],
      'in:pinjaman_kembali': ['Kasbon dibayar karyawan', 'Owner mengembalikan uang ke laci']
    };
    const NOMINAL = [10000, 20000, 50000, 100000, 200000, 500000];
    const wrap = el('div', 'easy-cash full');
    const labelOf = i => i.closest('label');

    // 1. Jenis
    // Hidden: kategori pencatatan (biaya / prive / pinjaman / modal / pinjaman dikembalikan)
    const kat = el('input'); kat.type = 'hidden'; kat.id = 'cash-kat'; kat.value = 'biaya'; form.append(kat);
    const KAT_ITEMS = [
      { value: 'out:biaya', html: '<b>Biaya toko</b><small>Bensin, listrik, kebutuhan toko</small>' },
      { value: 'out:prive', owner: 1, html: '<b>Ambil pribadi (owner)</b><small>Khusus owner: mengambil uang toko untuk keperluan pribadi</small>' },
      { value: 'out:pinjaman', owner: 1, html: '<b>Kasbon karyawan</b><small>Uang yang dipinjam karyawan</small>' },
      { value: 'in:modal', owner: 1, html: '<b>Tambah modal (deposit)</b><small>Owner menambah uang ke toko / laci</small>' },
      { value: 'in:pinjaman_kembali', owner: 1, html: '<b>Kasbon dibayar / uang kembali</b><small>Karyawan membayar kasbon, atau owner mengembalikan uang ke laci</small>' }
    ].filter(it => owner || !it.owner);
    const pihak = el('input'); pihak.type = 'hidden'; pihak.id = 'cash-pihak'; form.append(pihak);
    const empSel = el('select'); empSel.id = 'cash-karyawan'; empSel.setAttribute('aria-label', 'Pilih karyawan');
    const empWrap = el('div', 'full'); empWrap.append(empSel);
    const pihakInfo = el('p', 'choice-hint');
    const pihakBox = chips([{ value: 'karyawan', label: 'Karyawan (bayar kasbon)' }, { value: 'owner', label: 'Owner (kembalikan uang)' }], it => { pihak.value = it.value; renderPihak(); const kembali = kat.value === 'pinjaman_kembali'; setVal(note, it.value === 'karyawan' ? (kembali ? 'Kasbon dibayar karyawan' : 'Kasbon karyawan') : 'Owner mengembalikan uang ke laci'); });
    const pihakPanel = panel('•', '<span id="cash-pihak-q">Siapa pihaknya?</span>', pihakBox, empWrap, pihakInfo); pihakPanel.hidden = true;
    function renderPihak() {
      const loan = kat.value === 'pinjaman' || kat.value === 'pinjaman_kembali';
      pihakPanel.hidden = !loan; if (!loan) { pihak.value = ''; empSel.innerHTML = ''; return; }
      const kembali = kat.value === 'pinjaman_kembali'; $('cash-pihak-q').textContent = kembali ? 'Dikembalikan oleh siapa?' : 'Kasbon untuk karyawan siapa?';
      pihakBox.hidden = !kembali; if (!kembali) { pihak.value = 'karyawan'; setVal(note, 'Kasbon karyawan'); } mark(pihakBox, pihak.value);
      empWrap.hidden = pihak.value !== 'karyawan'; pihakInfo.textContent = '';
      if (pihak.value === 'karyawan') {
        const emps = S.employees().filter(e => e.aktif !== false && (!kembali || S.kasbonSaldo(e) > 0)), cur = empSel.value;
        empSel.innerHTML = '<option value="">Pilih karyawan…</option>' + emps.map(e => '<option value="' + S.esc(e.id) + '">' + S.esc(e.nama) + ' · kasbon ' + S.rp(S.kasbonSaldo(e)) + (kembali ? '' : ' · batas ' + S.rp(Math.max(0, e.gaji - S.kasbonSaldo(e)))) + '</option>').join(''); empSel.value = cur;
        pihakInfo.textContent = emps.length ? (kembali ? 'Pilih karyawan yang masih punya kasbon.' : 'Batas kasbon sebesar gaji karyawan.') : (kembali ? 'Tidak ada karyawan dengan kasbon berjalan.' : 'Belum ada karyawan. Tambahkan dulu di tab Karyawan dan kasbon.');
      }
    }
    const AUTO = ['Ambil pribadi owner', 'Kasbon karyawan', 'Kasbon dibayar karyawan', 'Owner mengembalikan uang ke laci'];
    const pickKat = v => { const [t, k] = v.split(':'); setVal(type, t); kat.value = k; pihak.value = ''; if (AUTO.includes(note.value)) setVal(note, ''); if (k === 'prive') setVal(note, 'Ambil pribadi owner'); renderNeeds(); renderPihak(); };
    const typeBox = chips(KAT_ITEMS, it => pickKat(it.value), 'big');
    // 2. Untuk apa
    const needWrap = el('div');
    // 3. Berapa
    const nomBox = chips(NOMINAL.map(n => ({ value: String(n), label: S.rp(n).replace('Rp ', 'Rp') })), it => { setVal(amount, S.num(+it.value)); amount.focus(); });
    // 4. Bayar pakai
    const methodBox = chips([{ value: 'T', label: 'Tunai (laci)' }, { value: 'B', label: 'Transfer' }, { value: 'Q', label: 'QRIS' }], it => { setVal(method, it.value); hintM(); });

    const mHint = el('p', 'choice-hint');
    function hintM() {
      const out = type.value !== 'in', m = method.value, ref = $('cash-ref');
      const H = {
        T: out ? 'Uang diambil dari laci kasir yang sedang buka. Saat Tutup Kasir, uang tunai seharusnya ikut berkurang.' : 'Uang dimasukkan ke laci kasir yang sedang buka. Otomatis tercatat di Buka / Tutup Kasir sebagai "Uang masuk tunai", jadi uang tunai seharusnya di laci ikut bertambah.',
        B: out ? 'Toko mentransfer dari rekening. Tidak mengubah uang di laci. Isi bukti di bawah.' : 'Uang masuk ke rekening toko, tidak masuk laci kasir. Isi bukti di bawah supaya bisa dicocokkan dengan mutasi bank.',
        Q: out ? 'Toko membayar dengan scan QRIS. Tidak mengubah uang di laci. Isi bukti di bawah.' : 'Uang masuk lewat QRIS toko, tidak masuk laci kasir. Isi bukti di bawah dari notifikasi QRIS.'
      };
      mHint.textContent = H[m] || '';
      ref.closest('label').firstChild.textContent = m === 'B' ? 'Bukti transfer (wajib) ' : 'Bukti QRIS (wajib) ';
      ref.placeholder = m === 'B' ? 'Contoh: BCA a.n. Budi, jam 14.20, atau 4 angka terakhir no. referensi' : 'Contoh: 4 angka terakhir no. transaksi di struk / notifikasi QRIS';
    }
    function renderNeeds() {
      const list = KEPERLUAN[type.value + ':' + kat.value] || KEPERLUAN[type.value] || [];
      needWrap.innerHTML = ''; hintM();
      note.placeholder = type.value === 'in' ? 'Ketik sendiri, misalnya: tambah uang kecil dari pemilik' : 'Contoh: beli kantong plastik';
      note.closest('label').firstChild.textContent = list.length ? 'Keterangan (otomatis terisi, boleh ditambah) ' : 'Keterangan ';
      if (!list.length) { $('cash-step2-q').textContent = type.value === 'in' ? 'Uang dari mana? Ketik sendiri' : 'Catatan'; return; }
      needWrap.appendChild(chips(list.map(t => ({ value: t, label: t })).concat([{ value: '__lain', label: type.value === 'in' ? 'Ketik sendiri' : 'Lainnya (ketik sendiri)' }]), it => {
        if (it.value === '__lain') { setVal(note, ''); note.placeholder = type.value === 'in' ? 'Tulis asal uangnya, misalnya: modal dari pemilik' : 'Tulis keperluannya, misalnya: beli sapu'; note.focus(); }
        else { setVal(note, it.value); if (/laci/i.test(it.value)) { setVal(method, 'T'); mark(methodBox, 'T'); hintM(); } }
      }));
      $('cash-step2-q').textContent = type.value === 'in' ? 'Uang dari mana?' : 'Untuk keperluan apa?';
    }

    labelOf(type).hidden = true; labelOf(method).hidden = true;
    labelOf(amount).firstChild.textContent = 'Nominal (Rp) ';
    labelOf(note).firstChild.textContent = 'Keterangan (otomatis terisi, boleh ditambah) ';
    const shiftNote = el('p', 'choice-hint cash-shift');
    const shiftTick = () => { const a = S.activeShift(S.session().username); shiftNote.innerHTML = a ? S.icon('check', 14) + ' Kasir sedang buka sejak ' + S.esc(S.fmtDT(a.openedAt)) + '. Uang tunai yang dicatat di sini masuk ke laci kasir ini.' : S.icon('alert', 14) + ' Kasir belum dibuka. <a href="tutup.html">Buka kasir dulu</a> sebelum mencatat uang.'; shiftNote.classList.toggle('off', !a); };
    shiftTick(); window.addEventListener('srb:update', shiftTick); window.addEventListener('srb:update', renderPihak);
    wrap.append(panel(1, 'Pilih jenisnya', shiftNote, typeBox), pihakPanel,
      panel(2, '<span id="cash-step2-q">Untuk keperluan apa?</span>', needWrap, labelOf(note)),
      panel(3, 'Berapa rupiah? Ketuk atau ketik sendiri', nomBox, labelOf(amount)),
      panel(4, 'Dibayar / diterima pakai apa?', methodBox, mHint, labelOf($('cash-ref'))));
    form.prepend(wrap);
    const sync = () => { mark(typeBox, type.value + ':' + kat.value); mark(methodBox, method.value); };
    form.addEventListener('reset', () => setTimeout(() => { kat.value = type.value === 'in' ? 'modal' : 'biaya'; pihak.value = ''; sync(); renderNeeds(); renderPihak(); nomBox.querySelectorAll('.on').forEach(x => x.classList.remove('on')); }, 0));
    renderNeeds(); sync();
  }

  /* ---------- Retur: pilih nota dari daftar ---------- */
  const find = $('return-find');
  if (owner && find) {
    const box = el('section', 'easy-return easy-panel');
    box.innerHTML = '<div class="choice-step">Pilih nota yang barangnya dikembalikan</div>' +
      '<input type="search" id="return-pick-q" placeholder="Cari nama pelanggan atau nomor nota" aria-label="Cari nota">' +
      '<div class="return-pick" id="return-pick" role="list"></div>' ;
    find.before(box); box.append(find);
    const RCPT = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>';
    const CHK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>';
    const renderPick = () => {
      const q = $('return-pick-q').value.trim().toLowerCase(), from = S.addDays(S.startOfDay(Date.now()), -29);
      const list = S.db.get().tx.filter(t => !t.batal && t.lunas && t.metode !== 'BON' && t.t >= from && (!q || t.no.toLowerCase().includes(q) || (t.pelanggan || '').toLowerCase().includes(q))).slice(-40).reverse().slice(0, 12);
      const cur = $('return-no').value;
      $('return-pick').innerHTML = list.map(t => '<button type="button" role="listitem" class="return-pick-i mc-item' + (t.no === cur ? ' on' : '') + '" data-no="' + S.esc(t.no) + '"><span class="mc-ico">' + RCPT + '</span><span class="mc-txt"><b>' + S.esc(t.pelanggan || 'Umum') + '</b><small>' + S.esc(t.no) + ' · ' + S.fmtDT(t.t) + '</small><span class="mc-price">' + S.rp(t.total) + ' <small>· ' + t.items.length + ' barang</small></span></span><span class="mc-check">' + CHK + '</span></button>').join('') || '<p class="empty">Tidak ada nota yang cocok.</p>';
    };
    $('return-pick-q').addEventListener('input', renderPick);
    $('return-pick').addEventListener('click', e => {
      const b = e.target.closest('[data-no]'); if (!b) return;
      $('return-pick').querySelectorAll('.on').forEach(x => x.classList.remove('on')); b.classList.add('on');
      $('return-no').value = b.dataset.no; find.requestSubmit();
      setTimeout(() => $('return-form').scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    });
    $('return-no').closest('label').firstChild.textContent = 'Atau ketik nomor nota ';
    window.addEventListener('srb:update', renderPick); renderPick();

    // Alasan retur: pilihan cepat
    const reason = $('return-reason');
    const rBox = chips(['Ukuran tidak sesuai', 'Barang rusak / cacat', 'Salah warna / motif', 'Salah ambil barang', 'Kelebihan beli'].map(t => ({ value: t, label: t })).concat([{ value: '__lain', label: 'Lainnya' }]), it => {
      if (it.value === '__lain') { setVal(reason, ''); reason.focus(); } else setVal(reason, it.value);
    });
    const mBox = chips([{ value: 'T', label: 'Tunai dari laci' }, { value: 'B', label: 'Transfer' }, { value: 'Q', label: 'QRIS' }], it => { setVal($('return-method'), it.value); hintR(); });
    rBox.classList.add('full'); mBox.classList.add('full');
    const rHint = el('p', 'choice-hint');
    const lines = $('return-lines'), mLabel = $('return-method').closest('label'), rLabel = reason.closest('label'), refLabel = $('return-ref').closest('label');
    mLabel.hidden = true;
    const p2 = el('section', 'easy-panel full'); lines.before(p2); p2.append(step(2, 'Isi jumlah barang yang dikembalikan dan kondisinya'), lines);
    const p3 = panel(3, 'Uang dikembalikan pakai apa?', mBox, rHint, mLabel, refLabel); p2.after(p3);
    p3.after(panel(4, 'Kenapa dikembalikan?', rBox, rLabel));
    function hintR() {
      const m = $('return-method').value, ref = $('return-ref');
      rHint.textContent = { T: 'Uang dikembalikan tunai dari laci kasir. Kolom bukti tidak perlu diisi.', B: 'Uang dikembalikan lewat transfer ke rekening pelanggan. Isi bukti transfernya di bawah supaya bisa dicocokkan dengan mutasi bank.', Q: 'Uang dikembalikan lewat QRIS. Isi bukti dari struk / notifikasi QRIS di bawah.' }[m] || '';
      refLabel.firstChild.textContent = m === 'B' ? 'Bukti transfer pengembalian (wajib) ' : m === 'Q' ? 'Bukti QRIS pengembalian (wajib) ' : 'Bukti pengembalian ';
      ref.placeholder = m === 'B' ? 'Contoh: BCA ke a.n. Budi, jam 14.20, atau 4 angka terakhir no. referensi' : m === 'Q' ? 'Contoh: 4 angka terakhir no. transaksi QRIS' : 'Tidak perlu diisi untuk tunai';
    }
    const syncR = () => { mark(mBox, $('return-method').value); hintR(); };
    $('return-form').addEventListener('reset', () => setTimeout(() => { syncR(); rBox.querySelectorAll('.on').forEach(x => x.classList.remove('on')); }, 0));
    syncR();

    // Gaya kios: jumlah pakai tombol − / +, kondisi pakai dua pilihan besar, total + simpan menempel di bawah
    const enhance = () => lines.querySelectorAll('.return-line:not(.mc-line)').forEach(row => {
      row.classList.add('mc-line');
      const inp = row.querySelector('[data-return-qty]'), i = inp.dataset.returnQty, sel = $('return-condition-' + i);
      const qty = el('div', 'mc-qty'), mk = (t, d) => { const b = el('button', 'mc-qb', t); b.type = 'button'; b.dataset.noIcon = ''; b.setAttribute('aria-label', d > 0 ? 'Tambah' : 'Kurangi'); b.disabled = inp.disabled; b.onclick = () => { const st = Number(inp.step) || 1, mx = Number(inp.max); inp.value = S.round2(Math.min(mx, Math.max(0, (Number(inp.value) || 0) + d * st))); inp.dispatchEvent(new Event('input', { bubbles: true })); }; return b; };
      inp.closest('label').before(qty); qty.append(mk('−', -1), inp, mk('+', 1)); row.querySelector('label').remove();
      const sl = sel.closest('label'); sl.hidden = true;
      const cb = chips([{ value: 'good', label: 'Layak jual' }, { value: 'damaged', label: 'Rusak' }], it => { sel.value = it.value; sel.dispatchEvent(new Event('change', { bubbles: true })); });
      cb.classList.add('mc-cond'); mark(cb, sel.value); sl.after(cb);
    });
    new MutationObserver(enhance).observe(lines, { childList: true }); enhance();
    const rf = $('return-form'), bar = el('div', 'mc-bar');
    bar.append($('return-total'), rf.querySelector('button[type=submit]')); rf.append(bar);
  }

  /* ---------- Pilihan awal: kartu menu halaman ---------- */
  const nav = document.querySelector('.ops-tabs');
  if (nav) {
    const ic = d => '<span class="ic"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg></span>';
    const CARDS = [
      { h: 'kas', t: 'Uang masuk / keluar', d: 'Catat uang toko di luar penjualan: bayar listrik, beli bensin, tambah uang ke laci.', i: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>' },
      { h: 'karyawan', t: 'Karyawan & kasbon', d: 'Daftar karyawan, gaji, kasbon, dan potong gaji tanggal 28.', i: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', owner: 1 },
      { h: 'retur', t: 'Retur penjualan', d: 'Pelanggan mengembalikan barang dari nota yang sudah dibayar.', i: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>', owner: 1 },
      { h: 'jejak', t: 'Riwayat perubahan', d: 'Lihat siapa mengubah apa dan kapan di aplikasi.', i: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', owner: 1 }
    ].filter(c => !c.owner || owner);
    const wrapC = el('section', 'card ops-choice');
    wrapC.innerHTML = '<div class="card-b"><p class="kasir-q">Mau mencatat apa?</p><div class="kasir-cards">' +
      CARDS.map(c => '<a class="kasir-card" href="' + (c.href || '#' + c.h) + '">' + ic(c.i) + '<b>' + c.t + '</b><small>' + c.d + '</small>' + (c.id ? '<em id="' + c.id + '"></em>' : '') + '</a>').join('') + '</div></div>' +
      '<div class="card-b ops-today"><p class="kasir-q">Hari ini</p><div class="ops-stats" id="oc-stats"></div></div>' +
      '<div class="card-b ops-recent"><p class="kasir-q">Catatan terakhir</p><div id="oc-recent"></div></div>';
    nav.before(wrapC);
    const me = S.session().username;
    const today = () => {
      const from = S.startOfDay(Date.now()), cash = S.db.get().cash;
      const td = cash.filter(c => c.t >= from), sum = t => td.filter(c => c.type === t).reduce((a, c) => a + c.amount, 0);
      const tile = (l, v, sub, cls) => '<div class="ops-stat ' + (cls || '') + '"><span>' + l + '</span><b>' + v + '</b><small>' + sub + '</small></div>';
      const nIn = td.filter(c => c.type === 'in').length, nOut = td.filter(c => c.type === 'out').length, nRf = td.filter(c => c.type === 'refund').length;
      $('oc-stats').innerHTML = tile('Uang masuk', S.rp(sum('in')), nIn + ' catatan', 'in') + tile('Uang keluar', S.rp(sum('out')), nOut + ' catatan', 'out') + tile('Dana retur', S.rp(sum('refund')), nRf + ' retur', 'rf') + tile('Selisih hari ini', S.rp(sum('in') - sum('out') - sum('refund')), 'Masuk − keluar − retur', 'on');
            const rec = cash.slice(-6).reverse();
      $('oc-recent').innerHTML = rec.length ? rec.map(c => '<div class="ops-rec ' + c.type + '"><div><b>' + S.esc(c.note || S.cashLabel(c)) + '</b><small>' + S.cashLabel(c) + ' · ' + S.metodeLabel(c.method) + ' · ' + S.fmtDT(c.t) + (owner ? ' · ' + S.esc(c.by) : '') + '</small></div><b class="amt">' + (c.type === 'in' ? '+' : '−') + S.rp(c.amount) + '</b></div>').join('') : '<p class="empty">Belum ada catatan uang.</p>';
    };
    window.addEventListener('srb:update', today); today();
    const back = el('a', 'btn kasir-back ops-back', '← Kembali'); back.href = '#';
    nav.after(back);
    const main = nav.closest('main') || document.body;
    const mode = () => { main.dataset.ops = location.hash.length > 1 ? 'isi' : 'pilih'; };
    back.onclick = e => { e.preventDefault(); history.pushState(null, '', location.pathname); mode(); scrollTo(0, 0); };
    window.addEventListener('hashchange', () => { mode(); scrollTo(0, 0); });
    mode();
  }
})(window.SRB);
