/* Kelola foto: tidak memerlukan izin menulis folder dari browser. */
(function () {
  'use strict';
  if (!SRB.ok) return;
  const $ = id => document.getElementById(id), owner = SRB.isOwner(), PER = 18;
  let page = 0, selectedId = null;
  const status = p => p.foto ? 'pribadi' : (SRB.photoRecord(p) || {}).status || 'belum';
  const labels = { cocok: 'Cocok dengan rincian sumber', referensi: 'Foto referensi · cek varian', belum: 'Belum terverifikasi', pribadi: 'Foto sendiri / path pilihan' };
  function render() {
    const tokens = SRB.tokens($('photo-search').value), filter = $('photo-status').value;
    const all = SRB.db.get().products.filter(p => SRB.matchProduct(p, tokens) && (!filter || status(p) === filter));
    const pages = Math.max(1, Math.ceil(all.length / PER)); page = Math.max(0, Math.min(page, pages - 1));
    $('photo-count').textContent = all.length + ' barang ditemukan. Daftar sumber dan status awal tersedia di FOTO-PRODUK/DAFTAR-FOTO.csv.';
    $('photo-grid').innerHTML = all.slice(page * PER, (page + 1) * PER).map(p => {
      const r = SRB.photoRecord(p), s = status(p);
      return '<article class="card photo-item"><img data-product-photo loading="lazy" src="' + SRB.esc(SRB.img(p)) + '" alt="Foto ' + SRB.esc(p.nama) + '"><span class="badge ' + (s === 'cocok' || s === 'pribadi' ? 'green' : 'gray') + '">' + labels[s] + '</span><h3>' + SRB.esc(p.nama) + '</h3><b>' + SRB.esc(p.sku) + '</b><code class="filename">' + SRB.esc(SRB.photoFilename(p)) + '</code><p class="sm-t mut">' + SRB.esc(p.foto ? 'Foto unggahan atau path pilihan Anda diprioritaskan.' : (r ? r.note : 'Gunakan foto barang yang sesuai dengan merek, model dan ukuran.')) + '</p>' + (r && r.source ? '<p><a target="_blank" rel="noopener noreferrer" href="' + SRB.esc(r.source) + '">Lihat sumber foto</a></p>' : '') + (owner ? '<div class="actions"><button class="btn primary" data-upload="' + SRB.esc(p.id) + '">Ganti foto</button><button class="btn" data-folder="' + SRB.esc(p.id) + '">Pakai berkas folder</button></div>' : '') + '</article>';
    }).join('') || '<div class="card photo-item">Barang tidak ditemukan.</div>';
    $('photo-page').textContent = (page + 1) + ' / ' + pages;
    $('photo-prev').disabled = page === 0; $('photo-next').disabled = page >= pages - 1;
  }
  ['photo-search', 'photo-status'].forEach(id => $(id).addEventListener(id === 'photo-search' ? 'input' : 'change', () => { page = 0; render(); }));
  $('photo-prev').onclick = () => { page--; render(); $('photo-grid').scrollIntoView({ block: 'start' }); };
  $('photo-next').onclick = () => { page++; render(); $('photo-grid').scrollIntoView({ block: 'start' }); };
  $('photo-grid').addEventListener('click', async e => {
    if (!owner) return;
    const upload = e.target.closest('[data-upload]'), folder = e.target.closest('[data-folder]');
    if (upload) { selectedId = upload.dataset.upload; $('photo-file').value = ''; $('photo-file').click(); }
    if (folder) {
      const p = SRB.P(folder.dataset.folder); if (!p) return;
      const path = SRB.photoPath(p);
      if (!await SRB.confirm('Pastikan Anda sudah menaruh foto yang sesuai di ' + path + '. Foto folder akan menggantikan foto pilihan yang aktif pada data toko.', 'Ya, pakai foto folder')) return;
      const probe = new Image();
      probe.onerror = () => SRB.toast('Berkas tidak ditemukan atau tidak dapat dibaca. Periksa nama dan foldernya.', 'err');
      probe.onload = () => {
        const old = p.foto;
        p.foto = path;
        try { SRB.db.save(); render(); SRB.toast('Foto dari folder dipakai.'); }
        catch (_) { p.foto = old; }
      };
      probe.src = path + '?cek=' + Date.now();
    }
  });
  $('photo-file').addEventListener('change', async e => {
    const file = e.target.files[0], p = SRB.P(selectedId); if (!file || !p || !owner) return;
    try {
      const jpg = await SRB.resizeImage(file, 800, 0.88), small = await SRB.resizeImage(file, 360, 0.82);
      const filename = SRB.photoFilename(p), body = document.createElement('div');
      const im = document.createElement('img'); im.className = 'photo-preview'; im.src = jpg; im.alt = p.nama; body.append(im);
      const note = document.createElement('p'); note.textContent = 'Cocokkan merek, ukuran, warna dan kemasan dengan ' + p.nama + '. Nama unduhan: ' + filename; body.append(note);
      SRB.modal({ title: 'Periksa foto barang', body, actions: [{ label: 'Batal', cls: 'ghost' }, { label: 'Pakai & unduh JPG', cls: 'primary', onClick() {
        const old = p.foto; p.foto = small;
        try { SRB.db.save(); } catch (_) { p.foto = old; SRB.toast('Foto belum tersimpan. Periksa koneksi atau ukuran foto, lalu coba lagi.', 'err'); return false; }
        const bytes = Uint8Array.from(atob(jpg.split(',')[1]), c => c.charCodeAt(0));
        const url = URL.createObjectURL(new Blob([bytes], {type:'image/jpeg'}));
        const a = document.createElement('a'); a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        render(); SRB.toast('Foto disimpan di data toko. JPG unduhan dapat disimpan sebagai arsip.');
      } }] });
    } catch (_) { SRB.toast('Foto tidak dapat dibaca. Gunakan JPG, PNG atau WebP.', 'err'); }
  });
  render();
})();
