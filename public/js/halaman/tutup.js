/* opening float is recorded before closing and cannot be edited afterwards. */
(function(S){
 'use strict';if(!S.ok)return;const $=id=>document.getElementById(id),me=S.session().username;let st;
 S.moneyField($('open-amount'));S.moneyField($('hitung'));S.moneyField($('awal'));
 function calc(){const a=S.activeShift(me),harus=(a?a.awal:0)+st.tunai,h=$('hitung').value,sel=h===''?null:S.moneyValue(h)-harus;$('hasil').textContent='Uang tunai seharusnya di laci: '+S.rp(harus)+(sel===null?'':' · Selisih: '+(sel===0?'Pas':(sel>0?'Lebih ':'Kurang ')+S.rp(Math.abs(sel))));}
 function render(){st=S.shiftState(me);const a=S.activeShift(me);$('open-form').hidden=!!a;$('f').hidden=!a;$('shift-help').textContent=a?'Kasir dibuka '+S.fmtDT(a.openedAt)+'. Uang awal laci dikunci sampai kasir ditutup.':'Hitung uang awal di laci, lalu buka kasir. Penerimaan sejak penutupan terakhir (atau awal hari) tetap ikut diperhitungkan; jangan memasukkannya lagi sebagai uang awal.';$('periode').textContent='Periode sejak '+S.fmtDT(st.from)+' · kasir '+me;$('awal').value=a?S.moneyText(a.awal):'0';$('awal').readOnly=true;$('s-n').textContent=S.num(st.n);$('s-t').textContent=S.rp(st.penjualanTunai);$('s-b').textContent=S.rp(st.transfer);$('s-q').textContent=S.rp(st.qris);$('s-p').textContent=S.num(st.pending);$('cash-adjustments').textContent='Uang masuk tunai: '+S.rp(st.kasMasuk)+' · Uang keluar & retur tunai: '+S.rp(st.kasKeluar);const list=S.db.get().shift.slice().reverse().slice(0,50);$('rows').innerHTML=list.map(x=>'<tr><td>'+S.fmtDT(x.to)+'</td><td>'+S.esc(x.kasir)+'</td><td>'+S.rp(x.awal)+'</td><td>'+S.rp(x.tunai)+'</td><td>'+S.rp(x.hitung)+'</td><td>'+S.rp(x.selisih)+'</td><td>'+S.esc(x.catatan)+'</td></tr>').join('')||'<tr><td colspan="7" class="empty">Belum ada tutup kasir.</td></tr>';S.stockCards($('rows'),['Waktu tutup','Kasir','Uang awal laci','Tunai bersih','Hitung fisik','Selisih','Catatan']);calc();}
 $('open-form').onsubmit=e=>{e.preventDefault();try{S.openShift($('open-amount').value);S.formMessage($('shift-error'),'');S.toast('Kasir aktif. Uang awal laci tersimpan.');if(new URLSearchParams(location.search).get('dari')==='kasir')location.assign('kasir.html');}catch(err){S.formMessage($('shift-error'),err.message);}};
 $('hitung').oninput=calc;
 $('f').onsubmit=async e=>{e.preventDefault();if(st.pending&&!await S.confirm(st.pending+' nota masih menunggu pembayaran. Tetap tutup kasir?'))return;try{S.closeShift({hitung:$('hitung').value,catatan:$('cat').value});$('hitung').value='';$('cat').value='';S.formMessage($('shift-error'),'');S.toast('Kasir ditutup.');render();}catch(err){S.formMessage($('shift-error'),err.message);}};
 window.addEventListener('srb:update',render);render();
})(window.SRB);

/* ===== tutup-easy.js ===== */
/* TB SRB - tutup-easy.js : Buka / Tutup Kasir dibuat bertahap dalam panel, dengan pilihan cepat.
   Isian asli tetap dipakai oleh tutup.js; skrip ini hanya menata dan mengisinya. */
(function (S) {
  'use strict';
  if (!S.ok) return;
  const $ = id => document.getElementById(id);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const setVal = (input, v) => { input.value = v; input.dispatchEvent(new Event('input', { bubbles: true })); };
  const step = (n, text) => el('div', 'choice-step', text);
  const panel = (n, text, ...nodes) => { const p = el('section', 'easy-panel full'); p.append(step(n, text), ...nodes.filter(Boolean)); return p; };
  const chips = (items, onPick) => {
    const box = el('div', 'choice-chips');
    items.forEach(it => {
      const b = el('button', 'choice-chip', S.esc(it.label)); b.type = 'button';
      b.onclick = () => { box.querySelectorAll('.choice-chip').forEach(x => x.classList.toggle('on', x === b)); onPick(it); };
      box.appendChild(b);
    });
    return box;
  };
  const label = i => i.closest('label');
  const nominal = (input, list) => chips(list.map(n => ({ label: S.rp(n).replace('Rp ', 'Rp'), v: n })), it => { setVal(input, S.num(it.v)); input.focus(); });

  /* ---------- Buka kasir ---------- */
  const open = $('open-form'), oa = $('open-amount');
  if (open && oa) {
    open.classList.remove('ops-button-row'); open.classList.add('easy-cash');
    label(oa).firstChild.textContent = 'Jumlah uang awal (Rp) ';
    const btn = open.querySelector('button[type=submit]');
    open.prepend(
      panel(1, 'Hitung uang awal yang ada di laci sekarang', el('p', 'choice-hint', 'Modal = uang kembalian yang disiapkan sebelum toko mulai jualan. Ketuk nominal atau ketik sendiri.'), nominal(oa, [50000, 100000, 200000, 300000, 500000]), label(oa)),
      panel(2, 'Buka kasir', el('p', 'choice-hint', 'Setelah dibuka, uang awal dikunci sampai kasir ditutup. Kalau salah, minta pemilik membetulkan.'), btn)
    );
  }

  /* ---------- Tutup kasir ---------- */
  const f = $('f'), awal = $('awal'), hitung = $('hitung'), cat = $('cat'), hasil = $('hasil');
  if (f && hitung) {
    f.classList.add('easy-cash');
    // Uang awal laci: tampilkan sebagai angka terkunci, bukan kotak ketik
    label(awal).hidden = true;
    const lock = el('div', 'lock-box', '<span class="lock-l"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg> Uang awal laci (terkunci)</span><b id="awal-show">Rp 0</b><small>Diisi saat buka kasir, tidak bisa diubah di sini.</small>');
    const laci = el('div', 'laci-box');
    const showAwal = () => {
      $('awal-show').textContent = 'Rp ' + (awal.value || '0');
      const me0 = S.session().username, st = S.shiftState(me0), a = S.activeShift(me0), m = a ? a.awal : 0, total = m + st.tunai;
      const row = (l, v, sign, cls) => '<div class="laci-r ' + (cls || '') + '"><span>' + l + '</span><b>' + sign + S.rp(v) + '</b></div>';
      laci.innerHTML = '<p class="laci-h">Uang tunai di laci sekarang</p>' + row('Uang awal laci', m, '') + row('Penjualan tunai', st.penjualanTunai, '+ ', 'in') + row('Uang masuk tunai (Uang Toko)', st.kasMasuk, '+ ', 'in') + row('Uang keluar & retur tunai', st.kasKeluar, '− ', 'out') + '<div class="laci-r tot"><span>Seharusnya ada di laci</span><b>' + S.rp(total) + '</b></div><small>Uang masuk tunai dari menu Uang Toko otomatis ditambahkan di sini.</small>';
    };
    label(hitung).firstChild.textContent = 'Jumlah uang tunai di laci (Rp) ';
    hitung.placeholder = 'Contoh: 1.500.000';
    label(cat).firstChild.textContent = 'Catatan ';
    const reasons = chips(['Kembalian kurang', 'Salah input harga', 'Uang terselip / belum ketemu', 'Uang lebih dari pelanggan', 'Lainnya (ketik sendiri)'].map(t => ({ label: t })), it => {
      if (it.label.startsWith('Lainnya')) { setVal(cat, ''); cat.focus(); } else setVal(cat, it.label);
    });
    const btn = f.querySelector('button[type=submit]');
    const p3 = panel(3, 'Kalau ada selisih, kenapa?', el('p', 'choice-hint', 'Wajib diisi bila uang di laci tidak sama dengan seharusnya. Kalau pas, lewati langkah ini.'), reasons, label(cat));
    f.prepend(
      panel(1, 'Lihat isi laci sekarang', lock, laci),
      panel(2, 'Hitung semua uang tunai di laci, lalu tulis jumlahnya', label(hitung), hasil),
      p3,
      panel(4, 'Tutup kasir', btn)
    );
    [...f.children].forEach(c => { if (!c.classList.contains('easy-panel') && !c.hidden && !c.matches('label[hidden]')) c.remove(); });
    hasil.classList.add('cash-result');
    new MutationObserver(showAwal).observe(awal, { attributes: true });
    const tick = () => { showAwal(); const t = hasil.textContent; hasil.classList.toggle('bad', /Kurang|Lebih/.test(t)); hasil.classList.toggle('good', /Pas/.test(t)); };
    hitung.addEventListener('input', tick); window.addEventListener('srb:update', () => setTimeout(tick, 0)); setInterval(showAwal, 15000);
    f.addEventListener('reset', () => setTimeout(tick, 0)); setTimeout(tick, 0);
  }

  /* ---------- Pilihan awal: dua kartu Buka kasir / Tutup kasir ---------- */
  const sec = $('f') && $('f').closest('section');
  if (sec) {
    const [, stats, help] = sec.children;
    stats.classList.add('kasir-stats'); help.classList.add('kasir-help');
    sec.dataset.mode = 'pilih';
    const pick = el('div', 'kasir-choice card-b');
    pick.innerHTML =
      '<p class="kasir-q">Mau apa sekarang?</p>' +
      '<div class="kasir-cards">' +
      '<button type="button" class="kasir-card" data-go="buka"><span class="ic"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/></svg></span><b>Buka kasir</b><small>Sebelum mulai jualan. Isi uang kembalian di laci.</small><em id="kc-buka"></em></button>' +
      '<button type="button" class="kasir-card" data-go="tutup"><span class="ic"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></span><b>Tutup kasir</b><small>Setelah selesai jualan. Hitung uang di laci dan cocokkan.</small><em id="kc-tutup"></em></button>' +
      '</div>';
    sec.children[0].after(pick);
    const back = el('button', 'btn kasir-back', '← Kembali'); back.type = 'button';
    sec.before(back);
    const syncBack = () => { back.hidden = !(sec.dataset.mode === 'buka' || sec.dataset.mode === 'tutup'); };
    syncBack(); new MutationObserver(syncBack).observe(sec, { attributes: true, attributeFilter: ['data-mode'] });
    const me = S.session().username;
    const status = () => {
      const a = S.activeShift(me);
      $('kc-buka').textContent = a ? 'Kasir sudah dibuka ' + S.fmtDT(a.openedAt) : 'Kasir belum dibuka';
      $('kc-tutup').textContent = a ? 'Siap ditutup' : 'Buka kasir dulu';
      pick.querySelector('[data-go=buka]').classList.toggle('dim', !!a);
      pick.querySelector('[data-go=tutup]').classList.toggle('dim', !a);
      return a;
    };
    pick.addEventListener('click', e => {
      const b = e.target.closest('[data-go]'); if (!b) return;
      const a = status(), go = b.dataset.go;
      if (go === 'buka' && a) return S.toast('Kasir sudah dibuka. Pilih "Tutup kasir" kalau sudah selesai jualan.');
      if (go === 'tutup' && !a) return S.toast('Kasir belum dibuka. Pilih "Buka kasir" dulu.');
      sec.dataset.mode = go; sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    back.onclick = () => { sec.dataset.mode = 'pilih'; status(); };
    window.addEventListener('srb:update', () => { const a = status(); if ((sec.dataset.mode === 'buka' && a) || (sec.dataset.mode === 'tutup' && !a)) sec.dataset.mode = 'pilih'; });
    status();
  }
})(window.SRB);
