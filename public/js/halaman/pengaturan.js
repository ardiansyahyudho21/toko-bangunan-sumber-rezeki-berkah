/* TB SRB - pengaturan.js */
(function () {
  'use strict';
  if (!SRB.ok) return;
  const $ = id => document.getElementById(id), S = () => SRB.settings(), D = () => SRB.db.get(), st = S();  // st hanya untuk mengisi formulir saat dibuka; semua penyimpanan memakai S()/D() (data terbaru, bukan salinan lama)
  const fill = (form, obj) => Object.keys(obj).forEach(k => { const el = form.elements[k]; if (!el) return; if (el.type === 'checkbox') el.checked = !!obj[k]; else el.value = obj[k]; });
  fill($('f-toko'), st.toko); fill($('f-nota'), Object.assign({}, st.nota, { bank: st.bank.nama, rek: st.bank.rek, an: st.bank.an }));
  /* Edit profil: foto bulat */
  const paint = () => { const u = SRB.me(); if (!u) return; $('prof-av').innerHTML = SRB.avatarInner(u); $('prof-nama').textContent = u.nama; $('prof-role').textContent = SRB.roleLabel(u.role); $('prof-del').disabled = !u.foto; };
  paint();
  $('profile-name').value=SRB.me()?.nama||'';
  $('f-profile-name').addEventListener('submit',e=>{e.preventDefault();try{SRB.setNama($('profile-name').value);location.reload();}catch(err){SRB.toast(err.message,'err');}});
  $('prof-up').addEventListener('click', () => $('prof-file').click()); $('prof-av').addEventListener('click', () => $('prof-file').click());
  $('prof-file').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (!/^image\//.test(f.type)) return SRB.toast('File harus berupa gambar', 'err'); try { SRB.setFoto(await SRB.avatarFromFile(f)); paint(); SRB.toast('Foto profil diperbarui'); } catch (err) { SRB.toast('Foto gagal disimpan. Coba gambar lain.', 'err'); } });
  $('prof-del').addEventListener('click', () => { SRB.setFoto(null); paint(); SRB.toast('Foto profil dihapus'); });
  $('f-toko').addEventListener('submit', e => { e.preventDefault(); const f = e.target.elements; if (!SRB.validatePhoneField(f.telp, true)) { f.telp.focus(); return; } ['nama', 'gudang', 'subjudul', 'alamat', 'telp'].forEach(k => { S().toko[k] = f[k].value.trim(); }); SRB.db.save(); SRB.toast('Identitas toko disimpan'); });
  const tip = () => { const u = $('f-nota').elements.ukuran.value; $('nota-tip').innerHTML = u === 'a5' ? 'Kertas A5 portrait, margin 10 mm. Di dialog cetak pilih ukuran kertas <b>A5</b> dan skala 100%.' : 'Lebar kertas ' + u + ' mm; tinggi nota menyesuaikan jumlah barang. Di dialog cetak pilih printer thermal, <b>margin: None/Tidak ada</b>, skala 100%, dan matikan "Headers and footers". Jika ukuran kertas tidak muncul, tambahkan kertas kustom ' + u + ' mm di pengaturan printer.'; };
  $('f-nota').elements.ukuran.addEventListener('change', tip); tip();
  try { $('f-nota').elements.trim.value = (localStorage.getItem('srbNotaTrim2') ?? 0); } catch (e) {}
  $('f-nota').addEventListener('submit', e => { e.preventDefault(); const f = e.target.elements; const c = S(); c.nota.ukuran = f.ukuran.value; c.nota.footer = f.footer.value; c.nota.autoCetak = f.autoCetak.checked; try { localStorage.setItem('srbNotaTrim2', String(Math.max(0, Math.min(40, Math.round(+f.trim.value || 0))))); } catch (e) {} c.bank = { nama: f.bank.value, rek: f.rek.value, an: f.an.value }; SRB.db.save(); SRB.toast('Pengaturan nota disimpan'); });
  $('tes-nota').addEventListener('click', () => { const f = $('f-nota').elements; try { localStorage.setItem('srbNotaTrim2', String(Math.max(0, Math.min(40, Math.round(+f.trim.value || 0))))); } catch (e) {} const t = D().tx[D().tx.length - 1]; if (!t) return SRB.toast('Belum ada transaksi', 'err'); SRB.printNota(t, f.ukuran.value); });
  const rpFmt = n => (Math.max(0, Math.round(+n || 0))).toLocaleString('id-ID'), rpRaw = v => SRB.moneyValue(v);
  $('ongkir-rows').innerHTML = st.ongkir.map((o, i) => '<div class="ong-row"><input data-i="' + i + '" data-k="label" value="' + SRB.esc(o.label) + '" aria-label="Nama radius"><div class="rp-in"><span>Rp</span><input inputmode="numeric" data-i="' + i + '" data-k="tarif" value="' + rpFmt(o.tarif) + '" aria-label="Tarif"></div></div>').join('');
  $('ongkir-rows').addEventListener('focusin', e => { const el = e.target; if (el.dataset && el.dataset.k === 'tarif') { SRB.formatMoneyInput(el); el.select(); } });
  $('ongkir-rows').addEventListener('focusout', e => { const el = e.target; if (el.dataset && el.dataset.k === 'tarif') el.value = rpFmt(rpRaw(el.value)); });
  $('f-ongkir').addEventListener('submit', e => { e.preventDefault(); if (![...e.target.querySelectorAll('input[data-k=tarif]')].every(el => SRB.formatMoneyInput(el))) return; e.target.querySelectorAll('input[data-i]').forEach(el => { const o = S().ongkir[+el.dataset.i]; if (!o) return; o[el.dataset.k] = el.dataset.k === 'tarif' ? rpRaw(el.value) : el.value; }); SRB.db.save(); SRB.toast('Tarif ongkir disimpan'); });
  const lb = () => { const t = S().lastBackup; $('last-backup').textContent = t ? 'Terakhir disimpan: ' + SRB.fmtDT(t) : 'Belum pernah disimpan'; };
  $('xlsx-all').addEventListener('click', () => SRB.excel.semua());
  $('backup').addEventListener('click', () => { SRB.backupNow(); lb(); SRB.toast('Cadangan tersimpan di komputer ini', 'ok'); }); lb();
  const showQ = () => { $('qris-prev').innerHTML = S().qris ? '<img src="' + SRB.esc(S().qris) + '" alt="QRIS toko">' : '<span class="sm-t mut">Belum ada</span>'; $('qris-del').classList.toggle('hide', !S().qris); };
  $('qris-file').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; try { const img = await SRB.resizeImage(f, 700, 0.92); S().qris = img; SRB.db.save(); showQ(); SRB.toast('QRIS toko disimpan', 'ok'); } catch (err) { SRB.toast('Gambar tidak dapat dibaca', 'err'); } e.target.value = ''; });
  $('qris-del').addEventListener('click', () => { S().qris = ''; SRB.db.save(); showQ(); SRB.toast('QRIS toko dihapus'); }); showQ();
  $('restore').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = async () => { if (!(await SRB.confirm('Data yang sekarang akan diganti dengan isi file cadangan. Lanjutkan?', 'Kembalikan data'))) return; try { const chk = (() => { try { return SRB.validateDB(JSON.parse(r.result)); } catch (x) { return 'isi file tidak dikenali'; } })(); if (chk) throw new Error('File cadangan tidak bisa dipakai: ' + chk); SRB.backupNow(); SRB.db.importJSON(r.result); SRB.toast('Data berhasil dikembalikan'); setTimeout(() => location.reload(), 600); } catch (err) { SRB.toast(err.message, 'err'); } }; r.readAsText(f); });
  // Tindakan berbahaya: harus mengetik kata konfirmasi. Cadangan (file JSON) diunduh otomatis sebelum data diubah,
  // dan 1 salinan otomatis juga disimpan di browser. Akun, password, identitas toko, dan pengaturan nota TIDAK ikut direset.
  const doReset = (mode, msg, kata, aksi) => {
    const body = document.createElement('div');
    body.innerHTML = '<p style="margin:0 0 8px">' + SRB.esc(msg) + '</p><p class="sm-t mut" style="margin:0 0 12px">Akun, password, identitas toko, dan pengaturan nota tidak berubah. Cadangan (file) diunduh otomatis lebih dulu.</p><label class="f">Ketik <b>' + kata + '</b> untuk melanjutkan<input id="cf-kata" autocomplete="off" placeholder="' + kata + '"></label>';
    SRB.modal({ title: 'Konfirmasi', body, actions: [{ label: 'Batal', cls: 'ghost' }, { label: aksi, cls: 'danger', onClick() {
      if (body.querySelector('#cf-kata').value.trim().toUpperCase() !== kata) { SRB.toast('Ketik ' + kata + ' dengan benar', 'err'); return false; }
      try { SRB.backupNow(); } catch (e) { /* unduhan gagal: salinan otomatis di browser tetap dibuat oleh reset() */ }
      try { SRB.db.reset(mode); } catch (e) { SRB.toast('Gagal: ' + e.message, 'err'); return false; }
      SRB.toast('Selesai. Memuat ulang…'); setTimeout(() => location.reload(), 600);
    } }] });
  };
  document.querySelectorAll('#zona [data-part]').forEach(b => b.addEventListener('click', () => doReset('part:' + b.dataset.part, b.dataset.judul + '. ' + b.dataset.desc, 'HAPUS', b.dataset.aksi)));
  $('reset-bersih').addEventListener('click', () => doReset('bersih', 'SEMUA barang dan SEMUA riwayat (nota, stok masuk, koreksi, tutup kasir) dihapus. Katalog menjadi kosong, siap diisi barang asli.', 'MULAI', 'Hapus semua data'));
  $('reset-kosong').addEventListener('click', () => doReset('kosong', 'Semua nota, stok masuk, koreksi, dan tutup kasir dihapus. Daftar barang tetap ada, stok menjadi 0.', 'HAPUS', 'Hapus riwayat'));
  /* Salinan otomatis terakhir (dibuat sebelum reset / pemulihan) */
  const snapInfo = () => { const i = SRB.db.snapshotInfo(); $('snap-info').textContent = i ? 'Dibuat otomatis pada ' + SRB.fmtDT(i.t) + ', sebelum data terakhir dikosongkan atau dikembalikan. Pakai ini bila salah menghapus.' : 'Belum ada. Muncul otomatis setelah data dikosongkan atau dikembalikan dari cadangan.'; $('snap-restore').classList.toggle('hide', !i); };
  $('snap-restore').addEventListener('click', async () => { if (!(await SRB.confirm('Data yang sekarang akan diganti dengan data sebelum perubahan terakhir. Lanjutkan?', 'Kembalikan data'))) return; try { SRB.db.restoreSnapshot(); SRB.toast('Data berhasil dikembalikan'); setTimeout(() => location.reload(), 600); } catch (err) { SRB.toast(err.message, 'err'); } });
  snapInfo();
  /* Kelola akun */
  const renderUsers = () => {
    const me = (SRB.session() || {}).username;
      $('u-rows').innerHTML = SRB.db.get().users.map(u => '<tr><td>' + SRB.esc(u.username) + '</td><td>' + SRB.esc(u.nama) + '</td><td>' + SRB.esc(SRB.roleLabel(u.role)) + '</td><td><span class="badge ' + (u.aktif === false ? 'red' : 'green') + '">' + (u.aktif === false ? 'Nonaktif' : 'Aktif') + '</span></td><td class="r">' + '<button class="btn sm" data-rc="' + SRB.esc(u.username) + '" title="Buat kode untuk reset password">Kode pemulihan</button> ' + (u.username === me ? '<span class="sm-t mut">akun Anda</span>' : '<button class="btn sm" data-u="' + SRB.esc(u.username) + '" data-on="' + (u.aktif === false ? 1 : 0) + '">' + (u.aktif === false ? 'Aktifkan' : 'Nonaktifkan') + '</button>') + '</td></tr>').join('');
  };
  renderUsers();
  /* Kode pemulihan: owner membuat kode sekali pakai (24 jam) agar pengguna bisa atur ulang password dari halaman login. */
  $('u-rows').addEventListener('click', e => {
    const rb = e.target.closest('[data-rc]'); if (!rb) return;
    const target = rb.dataset.rc, body = document.createElement('div'); let done = false;
    body.innerHTML = '<p style="margin:0 0 10px">Buat kode pemulihan untuk <b>' + SRB.esc(target) + '</b>. Kode berlaku 24 jam, hanya bisa dipakai sekali, dan kode lama akun ini diganti.</p><label class="f">Password Anda (owner)<input id="rc-pw" type="password" autocomplete="current-password" maxlength="72"></label><div id="rc-out"></div>';
    SRB.modal({ title: 'Kode pemulihan', body, actions: [{ label: 'Tutup', cls: 'ghost' }, { label: 'Buat kode', cls: 'primary', onClick() {
      if (done) return;
      const pw = body.querySelector('#rc-pw').value; if (!pw) { SRB.toast('Masukkan password Anda', 'err'); return false; }
      fetch('/api/auth/recovery/create', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-SRB-Request': 'app' }, body: JSON.stringify({ username: target, currentPassword: pw }) })
        .then(r => r.json().then(j => ({ ok: r.ok, j }))).then(({ ok, j }) => {
          if (!ok) throw Error(j.error || 'Gagal membuat kode.');
          done = true; body.querySelector('#rc-pw').closest('label').style.display = 'none';
          const exp = new Date(j.expiresAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
          body.querySelector('#rc-out').innerHTML = '<div style="margin-top:6px;padding:14px;border-radius:14px;background:#eef5ff;border:1px solid #cfe1ff;text-align:center"><div class="sm-t mut">Kode untuk ' + SRB.esc(j.username) + '</div><div style="font:700 26px/1.3 ui-monospace,Menlo,monospace;letter-spacing:.08em;user-select:all">' + SRB.esc(j.code) + '</div><div class="sm-t mut">Berlaku sampai ' + SRB.esc(exp) + '. Catat sekarang: kode tidak ditampilkan lagi.</div></div>';
        }).catch(err => SRB.toast(err.message, 'err'));
      return false;
    } }] });
  });
  $('u-rows').addEventListener('click', e => { const b = e.target.closest('[data-u]'); if (!b) return; try { SRB.setUserActive(b.dataset.u, b.dataset.on === '1'); renderUsers(); SRB.toast('Akun diperbarui'); } catch (err) { SRB.toast(err.message, 'err'); } });
  // Tambah akun: kartu bertahap (1 peran > 2 nama & username > 3 password > Tambah akun)
  (() => {
    const ROLES = [
      ['kasir', 'Kasir', 'Menjalankan penjualan di kasir.'],
      ['kepala', 'Kepala Toko', 'Stok masuk, data barang, persetujuan harga, dan urusan teknis toko.'],
      ['owner', 'Owner', 'Memantau keuangan, target, laporan, akun, dan pengaturan.']
    ];
    const EYE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
    let st, ov;
    const close = () => { if (ov) { ov.remove(); ov = null; } document.removeEventListener('keydown', esc); };
    const esc = e => { if (e.key === 'Escape') close(); };
    const unOk = v => /^[a-z0-9_.]{3,20}$/.test(v);
    const strength = v => [v.length >= 8, /[A-Za-z]/.test(v) && /\d/.test(v), v.length >= 12].filter(Boolean).length;
    function draw() {
      const stepNames = ['Peran', 'Data akun', 'Password'];
      let body = '';
      if (st.step === 0) body = '<div class="ua-roles">' + ROLES.map(r => '<button type="button" class="ua-role' + (st.role === r[0] ? ' on' : '') + '" data-role="' + r[0] + '"><b>' + r[1] + '</b><small>' + r[2] + '</small></button>').join('') + '</div>';
      if (st.step === 1) body = '<label class="ua-f">Nama<input id="ua-nama" maxlength="100" placeholder="mis. Budi" autocomplete="off" value="' + SRB.esc(st.nama) + '"></label>' +
        '<label class="ua-f">Username<input id="ua-un" maxlength="20" placeholder="mis. kepala_toko" autocomplete="off" value="' + SRB.esc(st.un) + '"></label><div class="ua-hint" id="ua-h1">3–20 karakter: huruf kecil, angka, titik (.) atau garis bawah (_). Tanpa spasi.</div>';
      if (st.step === 2) body = '<label class="ua-f">Password awal<span class="ua-pw"><input id="ua-pw" type="password" maxlength="72" autocomplete="new-password" value="' + SRB.esc(st.pw) + '"><button type="button" class="ua-eye" data-eye="ua-pw" aria-label="Lihat password">' + EYE + '</button></span></label>' +
        '<label class="ua-f">Ulangi password<span class="ua-pw"><input id="ua-pw2" type="password" maxlength="72" autocomplete="new-password" value="' + SRB.esc(st.pw2) + '"><button type="button" class="ua-eye" data-eye="ua-pw2" aria-label="Lihat password">' + EYE + '</button></span></label>' +
        '<div class="ua-bars"><i></i><i></i><i></i></div><ul class="ua-rules"><li data-r="0">Minimal 8 karakter</li><li data-r="1">Ada huruf dan angka</li><li data-r="2">Dua kolom password sama</li></ul>';
      const last = st.step === 2;
      ov.innerHTML = '<div class="ua-card" role="dialog" aria-modal="true" aria-label="Tambah akun"><div class="ua-head"><span class="ua-ic">' + '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10" cy="8" r="4"/><path d="M2 21a8 8 0 0 1 16 0"/><path d="M19 8v6M16 11h6"/></svg>' + '</span><div><h3>Tambah akun</h3><p>' + (['Pilih peran akun.', 'Isi nama dan username.', 'Buat password untuk akun ini.'][st.step]) + '</p></div><button type="button" class="ua-x" data-act="x" aria-label="Tutup">×</button></div>' +
        '<div class="ua-steps">' + stepNames.map((n, i) => '<span class="' + (i === st.step ? 'on' : i < st.step ? 'ok' : '') + '"><em>' + (i + 1) + '</em>' + n + '</span>').join('') + '</div>' +
        '<div class="ua-body">' + body + '</div><div class="ua-err" id="ua-err" role="alert"></div>' +
        '<div class="ua-foot"><button type="button" class="btn" data-act="' + (st.step ? 'back' : 'x') + '">' + (st.step ? 'Kembali' : 'Batal') + '</button><button type="button" class="btn primary" data-act="' + (last ? 'save' : 'next') + '">' + (last ? 'Tambah akun' : 'Lanjut') + '</button></div></div>';
      if (st.step === 2) live();
      const f = ov.querySelector('input'); if (f) f.focus();
    }
    function live() {
      const a = ov.querySelector('#ua-pw').value, b = ov.querySelector('#ua-pw2').value, sc = strength(a);
      const ok = [a.length >= 8, /[A-Za-z]/.test(a) && /\d/.test(a), a && a === b];
      ov.querySelectorAll('.ua-rules li').forEach((li, i) => li.classList.toggle('ok', !!ok[i]));
      ov.querySelectorAll('.ua-bars i').forEach((el, i) => { el.className = i < sc ? 's' + sc : ''; });
    }
    const err = m => { const e = ov.querySelector('#ua-err'); e.textContent = m || ''; };
    function save() {
      st.pw = ov.querySelector('#ua-pw').value; st.pw2 = ov.querySelector('#ua-pw2').value;
      if (st.pw.length < 8) return err('Password minimal 8 karakter.');
      if (st.pw !== st.pw2) return err('Password tidak sama.');
      try { SRB.addUser({ username: st.un, nama: st.nama, role: st.role, password: st.pw }); close(); renderUsers(); SRB.toast('Akun ditambahkan'); }
      catch (e) { err(e.message); }
    }
    function next() {
      if (st.step === 0) { if (!st.role) return err('Pilih peran dulu.'); }
      if (st.step === 1) {
        st.nama = ov.querySelector('#ua-nama').value.trim(); st.un = ov.querySelector('#ua-un').value.trim();
        if (!st.nama) return err('Nama wajib diisi.');
        if (!unOk(st.un)) return err('Username 3–20 karakter: huruf kecil, angka, titik atau garis bawah, tanpa spasi (contoh: kepala_toko).');
      }
      st.step++; draw();
    }
    function open() {
      st = { step: 0, role: '', nama: '', un: '', pw: '', pw2: '' };
      ov = document.createElement('div'); ov.className = 'ua-ov';
      ov.addEventListener('click', e => {
        if (e.target === ov) return close();
        const r = e.target.closest('[data-role]'); if (r) { st.role = r.dataset.role; draw(); return; }
        const ey = e.target.closest('[data-eye]'); if (ey) { const i = ov.querySelector('#' + ey.dataset.eye); i.type = i.type === 'password' ? 'text' : 'password'; return; }
        const a = e.target.closest('[data-act]'); if (!a) return;
        if (a.dataset.act === 'x') close(); else if (a.dataset.act === 'back') { if (st.step === 1) { st.nama = ov.querySelector('#ua-nama').value; st.un = ov.querySelector('#ua-un').value; } if (st.step === 2) { st.pw = ov.querySelector('#ua-pw').value; st.pw2 = ov.querySelector('#ua-pw2').value; } st.step--; draw(); }
        else if (a.dataset.act === 'next') next(); else if (a.dataset.act === 'save') save();
      });
      ov.addEventListener('input', () => { err(''); if (st.step === 2) live(); });
      ov.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); st.step === 2 ? save() : next(); } });
      document.body.appendChild(ov); document.addEventListener('keydown', esc); draw();
    }
    $('ua-open').addEventListener('click', open);
  })();
  window.addEventListener('srb:update', () => { renderUsers(); lb(); showQ(); snapInfo(); });
})();
