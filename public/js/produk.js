/* TB SRB - produk.js : katalog barang (lihat/cari untuk semua, ubah untuk owner) */
(function () {
  'use strict';
  if (!SRB.ok) return;
  const $ = id => document.getElementById(id), owner = SRB.isOwner(), PER = 30;
  let page = 0, q = '', kat = '', sts = '';
  const f = new URLSearchParams(location.search).get('f'); if (f) { sts = f; $('sts').value = f; }
  q = new URLSearchParams(location.search).get('q') || ''; $('q').value = q;
  function fillKat() {
    if (kat && !SRB.KATEGORI.includes(kat)) { kat = ''; }
    $('kat').innerHTML = '<option value="">Semua kategori</option>' + SRB.KATEGORI.map(k => '<option' + (k === kat ? ' selected' : '') + '>' + SRB.esc(k) + '</option>').join('');
  }
  fillKat();
  if (!owner) $('add').classList.add('hide');
  $('thead').innerHTML = '<tr><th>Barang</th><th>Kategori</th>' + (owner ? '<th class="r">Harga beli</th>' : '') + '<th class="r">Harga jual</th><th class="r">Stok</th><th>Status</th>' + (owner ? '<th></th>' : '') + '</tr>';
  $('q').addEventListener('input', e => { q = e.target.value; page = 0; render(); });
  $('kat').addEventListener('change', e => { kat = e.target.value; page = 0; render(); });
  $('sts').addEventListener('change', e => { sts = e.target.value; page = 0; render(); });
  $('prev').addEventListener('click', () => { page--; render(); }); $('next').addEventListener('click', () => { page++; render(); });
  function list() {
    const tk = SRB.tokens(q);
    return SRB.db.get().products.filter(p => (sts === 'nonaktif' ? p.aktif === false : p.aktif !== false) && (!kat || p.kategori === kat) && (!sts || sts === 'nonaktif' || (sts === 'habis' ? p.stok <= 0 : p.stok > 0 && p.stok <= p.min)) && SRB.matchProduct(p, tk));
  }
  $('xlsx').addEventListener('click', () => SRB.excel.produk(list(), { label: (kat || 'Semua kategori') + (sts ? ' · status: ' + sts : '') + (q.trim() ? ' · cari "' + q.trim() + '"' : '') }));
  function render() {
    const all = list(), pages = Math.max(1, Math.ceil(all.length / PER)); page = Math.max(0, Math.min(page, pages - 1));
    $('rows').innerHTML = all.slice(page * PER, page * PER + PER).map(p => '<tr><td><div class="pcell"><img data-product-photo class="thumb" src="' + SRB.esc(SRB.img(p)) + '" alt=""><div><b title="' + SRB.esc(p.ket || '') + '">' + SRB.esc(p.nama) + '</b>' + SRB.photoBadge(p) + '<small>' + SRB.esc(p.sku) + ' · ' + SRB.esc(SRB.productSpec(p)) + (SRB.dusInfo(p) ? ' · ' + SRB.esc(SRB.dusInfo(p)) : '') + '</small></div></div></td><td>' + SRB.esc(p.kategori) + '</td>' + (owner ? '<td class="r num">' + SRB.rp(p.harga_beli) + '</td>' : '') + '<td class="r num"><b>' + SRB.rp(p.harga_jual) + '</b><div class="sm-t mut">per ' + SRB.esc(p.satuan) + '</div></td><td class="r num"><b>' + SRB.num(p.stok) + '</b></td><td>' + (p.aktif === false ? '<span class="badge gray">Nonaktif</span>' : SRB.stockBadge(p)) + '</td>' + (owner ? '<td><button class="btn sm" data-id="' + p.id + '">' + SRB.icon('edit', 14) + ' Ubah</button></td>' : '') + '</tr>').join('') || '<tr><td colspan="7" class="empty">Barang tidak ditemukan.</td></tr>';
    $('info').textContent = all.length + ' barang · halaman ' + (page + 1) + '/' + pages; $('prev').disabled = page === 0; $('next').disabled = page >= pages - 1;
  }
  $('rows').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) edit(SRB.P(b.dataset.id)); });
  $('add').addEventListener('click', () => edit(null));

  function edit(p) {
    const isNew = !p, o = p || { kategori: SRB.KATEGORI[0], nama: '', merk: '', jenis: '', ukuran: '', motif: '', satuan: 'pcs', isi_dus: 0, luas_dus: 0, ket: '', harga_beli: 0, harga_jual: 0, stok: 0, min: 5, rak: '', foto: '', aktif: true };
    let foto = o.foto;
    const v = (k, x) => SRB.esc(x == null ? '' : x);
    const body = document.createElement('div');
    body.innerHTML = '<div class="form-grid"><label class="f">Kategori<select id="e-kat">' + SRB.KATEGORI.map(k => '<option' + (k === o.kategori ? ' selected' : '') + '>' + SRB.esc(k) + '</option>').join('') + '</select></label><label class="f">Kategori baru <span style="font-weight:400">— isi hanya jika belum ada di daftar</span><input id="e-katbaru" placeholder="mis. Engsel &amp; Kunci"></label><label class="f">Merk<input id="e-merk" value="' + v('', o.merk) + '"></label>' +
      '<label class="f full">Nama barang<input id="e-nama" value="' + v('', o.nama) + '" required></label>' +
      '<label class="f">Jenis / varian<input id="e-jenis" value="' + v('', o.jenis) + '" placeholder="mis. Interior, Roll, PU"></label><label class="f">Ukuran<input id="e-ukuran" value="' + v('', o.ukuran) + '" placeholder="mis. 60x60 cm, 2&quot;, 5 kg"></label>' +
      '<label class="f">Motif / warna / nomor<input id="e-motif" value="' + v('', o.motif) + '"></label><label class="f">Satuan jual<input id="e-sat" value="' + v('', o.satuan) + '" placeholder="pcs, dus, roll, meter…"></label>' +
      '<label class="f">Isi per dus (pcs) <span style="font-weight:400">— kosongkan jika bukan dus</span><input id="e-isi" type="number" min="0" value="' + (o.isi_dus || '') + '"></label><label class="f">Luas per dus (m²)<input id="e-luas" type="number" min="0" step="0.01" value="' + (o.luas_dus || '') + '"></label>' +
      '<label class="f">Harga beli (Rp)<input id="e-hb" type="number" min="0" step="500" value="' + o.harga_beli + '"></label><label class="f">Harga jual (Rp)<input id="e-hj" type="number" min="0" step="500" value="' + o.harga_jual + '"></label>' +
      (isNew ? '<label class="f">Stok awal<input id="e-stok" type="number" min="0" value="0"></label>' : '<label class="f">Stok sekarang<input value="' + o.stok + '" disabled></label>') + '<label class="f">Stok minimum (peringatan)<input id="e-min" type="number" min="0" value="' + o.min + '"></label>' +
      '<label class="f">Lokasi rak gudang<input id="e-rak" value="' + v('', o.rak) + '"></label><label class="f" style="flex-direction:row;align-items:center;gap:8px;margin-top:20px"><input type="checkbox" id="e-aktif"' + (o.aktif !== false ? ' checked' : '') + '> Barang aktif (tampil di kasir)</label>' +
      '<label class="f full">Keterangan<textarea id="e-ket">' + v('', o.ket) + '</textarea></label>' +
      '<div class="full photo-editor"><img data-product-photo id="e-img" class="thumb" style="width:72px;height:72px" src="' + SRB.esc(SRB.img(o)) + '" alt=""><div><label class="btn sm" style="cursor:pointer"><input type="file" id="e-file" accept="image/*" hidden> ' + SRB.icon('camera', 14) + ' Unggah foto</label> <button type="button" class="btn sm ghost" id="e-nofoto">Pakai foto bawaan</button><div class="sm-t mut" style="margin-top:4px">Foto diperkecil otomatis. Atau isi path file, mis. FOTO-PRODUK/kode-nama-barang.jpg: <input id="e-path" aria-label="Path file foto" style="padding:4px 8px;margin-top:4px" value="' + (/^data:/.test(foto || '') ? '' : v('', foto)) + '"></div></div></div></div>';
    const DEL = { label: 'Hapus barang', cls: 'danger', onClick() {
      const h = SRB.productHistory(o.id);
      if (h.nota + h.masuk + h.koreksi) { SRB.toast('Barang ini sudah punya riwayat (' + h.nota + ' nota, ' + h.masuk + ' stok masuk, ' + h.koreksi + ' koreksi), jadi tidak bisa dihapus. Hilangkan centang "Barang aktif" untuk menyembunyikannya.', 'err'); return false; }
      SRB.confirm('Hapus "' + o.nama + '" dari katalog? Barang ini belum pernah dijual atau dicatat stoknya.', 'Hapus barang').then(ok => { if (!ok) return; try { SRB.deleteProduct(o.id); SRB.toast('Barang dihapus'); m.close(); } catch (e) { SRB.toast(e.message, 'err'); } });
      return false;
    } };
    const m = SRB.modal({ title: isNew ? 'Tambah Barang' : 'Ubah Barang', wide: true, body, actions: [{ label: 'Batal', cls: 'ghost' }].concat(isNew ? [] : [DEL], [{ label: isNew ? 'Tambah barang' : 'Simpan perubahan', cls: 'primary', onClick() {
      const g = id => body.querySelector('#' + id).value, n = id => ['e-hb','e-hj'].includes(id) ? SRB.moneyValue(g(id)) : +g(id) || 0;
      if (!g('e-nama').trim()) { SRB.toast('Nama barang wajib diisi', 'err'); return false; }
      if (n('e-hj') <= 0) { SRB.toast('Harga jual harus diisi', 'err'); return false; }
      const db = SRB.db.get(), path = g('e-path').trim(), fin = path && !/^data:/.test(path) ? path : foto;
      const katBaru = g('e-katbaru').trim().replace(/\s+/g, ' ');
      const katExist = SRB.KATEGORI.find(k => k.toLowerCase() === katBaru.toLowerCase());
      const data = { kategori: katBaru ? (katExist || katBaru) : g('e-kat'), nama: g('e-nama').trim(), merk: g('e-merk').trim() || '-', jenis: g('e-jenis').trim(), ukuran: g('e-ukuran').trim(), motif: g('e-motif').trim(), satuan: g('e-sat').trim() || 'pcs', isi_dus: n('e-isi'), luas_dus: n('e-luas'), harga_beli: n('e-hb'), harga_jual: n('e-hj'), min: n('e-min'), rak: g('e-rak').trim(), ket: g('e-ket').trim(), aktif: body.querySelector('#e-aktif').checked, foto: fin };
      const bad = SRB.validateProduct(Object.assign({}, data, isNew ? { stok: n('e-stok') } : {}), { id: isNew ? undefined : o.id, dup: isNew || SRB.productKey(data) !== SRB.productKey(o) });
      if (bad) { SRB.toast(bad, 'err'); return false; }
      if (n('e-hb') > 0 && n('e-hj') < n('e-hb') && !body._okRugi) { body._okRugi = true; SRB.toast('Peringatan: harga jual (' + SRB.rp(n('e-hj')) + ') di bawah harga beli (' + SRB.rp(n('e-hb')) + '), barang dijual RUGI. Klik Simpan sekali lagi bila memang disengaja.', 'err'); return false; }
      if (isNew) { try { SRB.addProducts([Object.assign({}, data, { stok: n('e-stok') })]); } catch (e) { SRB.toast(e.message, 'err'); return false; } SRB.toast('Barang ditambahkan'); return; }
      const before = Object.assign({}, o); Object.assign(o, data);
      try { SRB.db.save(); } catch (e) { Object.assign(o, before); return false; }
      SRB.toast('Perubahan disimpan');
    } }]) });
    body.querySelector('#e-file').addEventListener('change', async e => { const fl = e.target.files[0]; if (!fl) return; try { foto = await SRB.resizeImage(fl, 360); body.querySelector('#e-path').value = ''; body.querySelector('#e-img').src = foto; } catch (_) { SRB.toast('Gambar tidak dapat dibaca', 'err'); } });
    body.querySelector('#e-nofoto').addEventListener('click', () => { foto = ''; body.querySelector('#e-path').value = ''; body.querySelector('#e-img').src = SRB.img(Object.assign({}, o, { foto: '' })); });
  }
  /* ---------- Import Excel ---------- */
  if (!owner) { $('imp-wrap').classList.add('hide'); $('imp-tpl').classList.add('hide'); }
  const ALIAS = { nama: 'nama', namabarang: 'nama', barang: 'nama', kategori: 'kategori', merk: 'merk', merek: 'merk', jenis: 'jenis', varian: 'jenis', ukuran: 'ukuran', motif: 'motif', warna: 'motif', satuan: 'satuan', hargabeli: 'harga_beli', hb: 'harga_beli', modal: 'harga_beli', hargajual: 'harga_jual', hj: 'harga_jual', harga: 'harga_jual', stok: 'stok', stokawal: 'stok', min: 'min', minimum: 'min', stokminimum: 'min', rak: 'rak', lokasirak: 'rak', ket: 'ket', keterangan: 'ket', kode: 'sku', sku: 'sku', isidus: 'isi_dus', luasdus: 'luas_dus' };
  $('imp-tpl').addEventListener('click', () => SRB.csv([
    ['kode', 'nama', 'kategori', 'merk', 'jenis', 'ukuran', 'motif', 'satuan', 'harga_beli', 'harga_jual', 'stok', 'min', 'rak', 'keterangan', 'isi_dus', 'luas_dus'],
    ['', 'Cat Tembok Interior Putih 5 kg', 'Cat', 'Avian', 'Interior', '5 kg', 'Putih', 'pcs', 185000, 225000, 12, 4, 'A1', '', '', ''],
    ['', 'Kabel NYM 2x1,5 mm', 'Kabel', 'Eterna', '', '2x1,5 mm', '', 'meter', 6500, 8500, 150.5, 50, 'B2', 'Boleh pecahan untuk satuan meter', '', '']
  ], 'template-impor-barang-tb-srb.csv'));
  $('imp-file').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const r = new FileReader(); r.onload = () => importPreview(String(r.result)); r.onerror = () => SRB.toast('File tidak bisa dibaca', 'err'); r.readAsText(f); });
  function importPreview(txt) {
    const rows = SRB.parseCSV(txt);
    if (rows.length < 2) return SRB.toast('File kosong atau hanya berisi judul kolom', 'err');
    if (rows.length > 5001) return SRB.toast('Maksimal 5.000 baris per impor. Pecah filenya.', 'err');
    const idx = {}; rows[0].forEach((h, i) => { const k = ALIAS[String(h).toLowerCase().replace(/[^a-z0-9]/g, '')]; if (k && idx[k] == null) idx[k] = i; });
    if (idx.nama == null || idx.harga_jual == null) return SRB.toast('Baris pertama harus berisi judul kolom, minimal "nama" dan "harga_jual". Unduh Template Excel untuk contoh.', 'err');
    const ok = [], bad = [], seen = new Set(), seenSku = new Set(), kats = new Map(SRB.KATEGORI.map(k => [k.toLowerCase(), k]));
    rows.slice(1).forEach((r, n) => {
      const line = n + 2, get = k => idx[k] == null || r[idx[k]] == null ? '' : String(r[idx[k]]).trim(), errs = [];
      const num = (k, def) => { const t = get(k); if (t === '') return def; const v = SRB.parseNum(t); if (!Number.isFinite(v)) { errs.push('"' + t + '" di kolom ' + k + ' bukan angka'); return def; } return v; };
      const x = { sku: get('sku'), kategori: get('kategori').replace(/\s+/g, ' '), nama: get('nama').replace(/\s+/g, ' '), merk: get('merk') || '-', jenis: get('jenis'), ukuran: get('ukuran'), motif: get('motif'), satuan: get('satuan') || 'pcs', rak: get('rak'), ket: get('ket'), harga_beli: num('harga_beli', 0), harga_jual: num('harga_jual', NaN), stok: num('stok', 0), min: num('min', 5), isi_dus: num('isi_dus', 0), luas_dus: num('luas_dus', 0), aktif: true, foto: '' };
      if (errs.length) return bad.push([line, errs[0]]);
      if (!x.kategori) x.kategori = 'Lainnya'; else if (kats.has(x.kategori.toLowerCase())) x.kategori = kats.get(x.kategori.toLowerCase());
      const why = SRB.validateProduct(x); if (why) return bad.push([line, why]);
      const key = SRB.productKey(x); if (seen.has(key)) return bad.push([line, 'Kembar dengan baris lain di file ini']);
      if (x.sku && seenSku.has(x.sku.toLowerCase())) return bad.push([line, 'Kode ' + x.sku + ' dipakai dua kali di file ini']);
      seen.add(key); if (x.sku) seenSku.add(x.sku.toLowerCase()); kats.set(x.kategori.toLowerCase(), x.kategori); ok.push(x);
    });
    const body = document.createElement('div');
    body.innerHTML = '<p style="margin:0 0 8px"><b>' + ok.length + '</b> barang siap ditambahkan' + (bad.length ? ', <b style="color:var(--red)">' + bad.length + '</b> baris dilewati' : '') + '.</p>' +
      (SRB.db.get().demo ? '<div class="note warn" style="margin-bottom:8px">Data contoh masih ada di aplikasi. Untuk toko sungguhan, jalankan dulu Pengaturan → Mulai dari nol, baru impor.</div>' : '') +
      (bad.length ? '<div class="sm-t" style="max-height:180px;overflow:auto">' + bad.slice(0, 12).map(b => 'Baris ' + b[0] + ': ' + SRB.esc(b[1])).join('<br>') + (bad.length > 12 ? '<br>…dan ' + (bad.length - 12) + ' lainnya' : '') + '</div>' : '') +
      (ok.length ? '<div class="sm-t mut" style="margin-top:8px">Contoh: ' + ok.slice(0, 3).map(x => SRB.esc(x.nama)).join('; ') + '</div>' : '');
    SRB.modal({ title: 'Impor barang dari CSV', body, actions: [{ label: ok.length ? 'Batal' : 'Tutup', cls: 'ghost' }].concat(ok.length ? [{ label: 'Impor ' + ok.length + ' barang', cls: 'primary', onClick() { try { SRB.addProducts(ok); } catch (e) { SRB.toast(e.message, 'err'); return false; } SRB.toast(ok.length + ' barang ditambahkan', 'ok'); } }] : []) });
  }
  window.addEventListener('srb:update', () => { fillKat(); render(); });
  render();
})();

/* ===== produk-back.js ===== */
/* TB SRB - produk-back.js : untuk owner, Daftar Barang adalah bagian dari menu Barang & Stok.
   Tombol panah kembali ditaruh di kiri kotak pencarian. */
(function (S) {
  'use strict';
  if (!S.ok || !S.isOwner()) return;
  const search = document.querySelector('#q') && document.querySelector('#q').closest('.search'); if (!search) return;
  const a = document.createElement('a');
  a.className = 'search-back kasir-up'; a.href = 'stok.html'; a.setAttribute('aria-label', 'Kembali ke Barang & Stok'); a.title = 'Kembali ke Barang & Stok';
  a.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
  const wrap = document.createElement('div'); wrap.className = 'search-with-back';
  search.before(wrap); wrap.append(a, search);
  document.title = 'Daftar Barang · TB SRB';
})(window.SRB);
