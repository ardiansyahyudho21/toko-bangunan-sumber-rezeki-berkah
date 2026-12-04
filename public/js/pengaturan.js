/* TB SRB - pengaturan.js */
(function () {
  'use strict';
  if (!SRB.ok) return;
  const $ = id => document.getElementById(id), S = () => SRB.settings(), D = () => SRB.db.get(), st = S();  // st hanya untuk mengisi formulir saat dibuka; semua penyimpanan memakai S()/D() (data terbaru, bukan salinan lama)
  const fill = (form, obj) => Object.keys(obj).forEach(k => { const el = form.elements[k]; if (!el) return; if (el.type === 'checkbox') el.checked = !!obj[k]; else el.value = obj[k]; });
  fill($('f-toko'), st.toko); fill($('f-nota'), Object.assign({}, st.nota, { bank: st.bank.nama, rek: st.bank.rek, an: st.bank.an }));
  /* Edit profil: foto bulat */
  const paint = () => { const u = SRB.me(); if (!u) return; $('prof-av').innerHTML = SRB.avatarInner(u); $('prof-nama').textContent = u.nama; $('prof-role').textContent = u.role === 'owner' ? 'Owner' : 'Kasir'; $('prof-del').disabled = !u.foto; };
  paint();
  $('profile-name').value=SRB.me()?.nama||'';
  $('f-profile-name').addEventListener('submit',e=>{e.preventDefault();try{SRB.setNama($('profile-name').value);location.reload();}catch(err){SRB.toast(err.message,'err');}});
  $('prof-up').addEventListener('click', () => $('prof-file').click()); $('prof-av').addEventListener('click', () => $('prof-file').click());
  $('prof-file').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (!/^image\//.test(f.type)) return SRB.toast('File harus berupa gambar', 'err'); try { SRB.setFoto(await SRB.avatarFromFile(f)); paint(); SRB.toast('Foto profil diperbarui'); } catch (err) { SRB.toast('Foto gagal disimpan. Coba gambar lain.', 'err'); } });
  $('prof-del').addEventListener('click', () => { SRB.setFoto(null); paint(); SRB.toast('Foto profil dihapus'); });
  $('f-toko').addEventListener('submit', e => { e.preventDefault(); const f = e.target.elements; if (!SRB.validatePhoneField(f.telp, true)) { f.telp.focus(); return; } ['nama', 'gudang', 'subjudul', 'alamat', 'telp'].forEach(k => { S().toko[k] = f[k].value.trim(); }); SRB.db.save(); SRB.toast('Identitas toko disimpan'); });
  const tip = () => { const u = $('f-nota').elements.ukuran.value; $('nota-tip').innerHTML = u === 'a5' ? 'Kertas A5 portrait, margin 10 mm. Di dialog cetak pilih ukuran kertas <b>A5</b> dan skala 100%.' : 'Lebar kertas ' + u + ' mm; tinggi nota menyesuaikan jumlah barang. Di dialog cetak pilih printer thermal, <b>margin: None/Tidak ada</b>, skala 100%, dan matikan "Headers and footers". Jika ukuran kertas tidak muncul, tambahkan kertas kustom ' + u + ' mm di pengaturan printer.'; };
  $('f-nota').elements.ukuran.addEventListener('change', tip); tip();
  $('f-nota').addEventListener('submit', e => { e.preventDefault(); const f = e.target.elements; const c = S(); c.nota.ukuran = f.ukuran.value; c.nota.footer = f.footer.value; c.nota.autoCetak = f.autoCetak.checked; c.bank = { nama: f.bank.value, rek: f.rek.value, an: f.an.value }; SRB.db.save(); SRB.toast('Pengaturan nota disimpan'); });
  $('tes-nota').addEventListener('click', () => { const f = $('f-nota').elements, t = D().tx[D().tx.length - 1]; if (!t) return SRB.toast('Belum ada transaksi', 'err'); SRB.printNota(t, f.ukuran.value); });
  const rpFmt = n => (Math.max(0, Math.round(+n || 0))).toLocaleString('id-ID'), rpRaw = v => SRB.moneyValue(v);
  $('ongkir-rows').innerHTML = st.ongkir.map((o, i) => '<div class="ong-row"><input data-i="' + i + '" data-k="label" value="' + SRB.esc(o.label) + '" aria-label="Nama radius"><div class="rp-in"><span>Rp</span><input inputmode="numeric" data-i="' + i + '" data-k="tarif" value="' + rpFmt(o.tarif) + '" aria-label="Tarif"></div></div>').join('');
  $('ongkir-rows').addEventListener('focusin', e => { const el = e.target; if (el.dataset && el.dataset.k === 'tarif') { SRB.formatMoneyInput(el); el.select(); } });
  $('ongkir-rows').addEventListener('focusout', e => { const el = e.target; if (el.dataset && el.dataset.k === 'tarif') el.value = rpFmt(rpRaw(el.value)); });
  $('f-ongkir').addEventListener('submit', e => { e.preventDefault(); if (![...e.target.querySelectorAll('input[data-k=tarif]')].every(el => SRB.formatMoneyInput(el))) return; e.target.querySelectorAll('input[data-i]').forEach(el => { const o = S().ongkir[+el.dataset.i]; if (!o) return; o[el.dataset.k] = el.dataset.k === 'tarif' ? rpRaw(el.value) : el.value; }); SRB.db.save(); SRB.toast('Tarif ongkir disimpan'); });
  const lb = () => { const t = S().lastBackup; $('last-backup').textContent = t ? 'Cadangan terakhir: ' + SRB.fmtDT(t) : 'Belum pernah dicadangkan'; };
  $('xlsx-all').addEventListener('click', () => SRB.excel.semua());
  $('backup').addEventListener('click', () => { SRB.backupNow(); lb(); SRB.toast('Cadangan diunduh', 'ok'); }); lb();
  const showQ = () => { $('qris-prev').innerHTML = S().qris ? '<img src="' + SRB.esc(S().qris) + '" alt="QRIS toko">' : '<span class="sm-t mut">Belum ada</span>'; $('qris-del').classList.toggle('hide', !S().qris); };
  $('qris-file').addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; try { const img = await SRB.resizeImage(f, 700, 0.92); S().qris = img; SRB.db.save(); showQ(); SRB.toast('QRIS toko disimpan', 'ok'); } catch (err) { SRB.toast('Gambar tidak dapat dibaca', 'err'); } e.target.value = ''; });
  $('qris-del').addEventListener('click', () => { S().qris = ''; SRB.db.save(); showQ(); SRB.toast('QRIS toko dihapus'); }); showQ();
  $('restore').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = async () => { if (!(await SRB.confirm('Data saat ini akan diganti dengan isi cadangan.', 'Pulihkan dari cadangan'))) return; try { const chk = (() => { try { return SRB.validateDB(JSON.parse(r.result)); } catch (x) { return 'file bukan JSON yang valid'; } })(); if (chk) throw new Error('Cadangan ditolak: ' + chk); SRB.backupNow(); SRB.db.importJSON(r.result); SRB.toast('Data dipulihkan'); setTimeout(() => location.reload(), 600); } catch (err) { SRB.toast(err.message, 'err'); } }; r.readAsText(f); });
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
  $('reset-bersih').addEventListener('click', () => doReset('bersih', 'SEMUA barang dan SEMUA riwayat (nota, stok masuk, koreksi, tutup kasir) dihapus. Katalog menjadi kosong, siap diisi barang asli.', 'MULAI', 'Hapus semua data'));
  $('reset-kosong').addEventListener('click', () => doReset('kosong', 'Semua nota, stok masuk, koreksi, dan tutup kasir dihapus. Daftar barang tetap ada, stok menjadi 0.', 'HAPUS', 'Hapus riwayat'));
  $('reset-demo').addEventListener('click', () => doReset(undefined, 'Barang dan riwayat diganti dengan data contoh fiktif.', 'RESET', 'Ganti dengan data contoh'));
  /* Salinan otomatis terakhir (dibuat sebelum reset / pemulihan) */
  const snapInfo = () => { const i = SRB.db.snapshotInfo(); $('snap-info').textContent = i ? 'Salinan server sebelum reset/restore: ' + SRB.fmtDT(i.t) : 'Belum ada salinan server sebelum reset atau pemulihan'; $('snap-restore').classList.toggle('hide', !i); };
  $('snap-restore').addEventListener('click', async () => { if (!(await SRB.confirm('Data saat ini diganti dengan salinan otomatis terakhir.', 'Pulihkan salinan'))) return; try { SRB.db.restoreSnapshot(); SRB.toast('Data dipulihkan'); setTimeout(() => location.reload(), 600); } catch (err) { SRB.toast(err.message, 'err'); } });
  snapInfo();
  /* Kelola akun */
  const renderUsers = () => {
    const me = (SRB.session() || {}).username;
      $('u-rows').innerHTML = SRB.db.get().users.map(u => '<tr><td>' + SRB.esc(u.username) + '</td><td>' + SRB.esc(u.nama) + '</td><td>' + SRB.esc(u.role) + '</td><td><span class="badge ' + (u.aktif === false ? 'red' : 'green') + '">' + (u.aktif === false ? 'Nonaktif' : 'Aktif') + '</span></td><td class="r">' + (u.username === me ? '<span class="sm-t mut">akun Anda</span>' : '<button class="btn sm" data-u="' + SRB.esc(u.username) + '" data-on="' + (u.aktif === false ? 1 : 0) + '">' + (u.aktif === false ? 'Aktifkan' : 'Nonaktifkan') + '</button>') + '</td></tr>').join('');
  };
  renderUsers();
  $('u-rows').addEventListener('click', e => { const b = e.target.closest('[data-u]'); if (!b) return; try { SRB.setUserActive(b.dataset.u, b.dataset.on === '1'); renderUsers(); SRB.toast('Akun diperbarui'); } catch (err) { SRB.toast(err.message, 'err'); } });
  $('f-user').addEventListener('submit', e => { e.preventDefault(); const f = e.target.elements; try { if(f.pw.value!==f.pw2.value)throw Error('Password tidak sama'); SRB.addUser({ username: f.un.value, nama: f.nama.value, role: f.role.value, password: f.pw.value }); e.target.reset(); renderUsers(); SRB.toast('Akun ditambahkan'); } catch (err) { SRB.toast(err.message, 'err'); } });
  window.addEventListener('srb:update', () => { renderUsers(); lb(); showQ(); snapInfo(); });
})();
