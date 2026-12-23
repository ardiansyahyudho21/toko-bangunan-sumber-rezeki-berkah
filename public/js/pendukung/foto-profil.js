/* TB SRB - foto-profil.js : ganti foto profil. Pensil -> pilih foto -> potong bulat (geser & perbesar) -> Pilih -> "Menerapkan…".
   Foto disimpan lewat SRB.setFoto yang sudah ada, jadi berlaku untuk akun yang sedang masuk saja. */
(function (S) {
  'use strict';
  if (!S) return;
  const UKURAN = 320, PENSIL = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg>';
  const gambar = () => { const u = S.me(); if (!u) return;
    document.querySelectorAll('.mobile-profile-avatar').forEach(a => { a.innerHTML = u.foto ? S.avatarInner(u) : S.icon('user', 21); });
    document.querySelectorAll('.pp-av').forEach(a => { a.innerHTML = S.avatarInner(u); });
    S.refreshAvatar(); };
  const proses = () => { const o = document.createElement('div'); o.className = 'save-fx'; o.dataset.st = 'load'; o.setAttribute('role', 'status');
    o.innerHTML = '<div class="save-fx-card"><span class="save-fx-spin" aria-hidden="true"></span><span class="save-fx-ok" aria-hidden="true"><svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><b class="save-fx-t">Menerapkan…</b></div>';
    document.body.append(o); return o; };
  const terapkan = (url, sesudah) => { const o = proses();
    // Penyimpanan ke server membekukan layar sebentar, jadi putarannya digambar dulu.
    setTimeout(() => { try { S.setFoto(url); gambar(); if (sesudah) sesudah(); o.dataset.st = 'ok'; o.querySelector('b').textContent = 'Diterapkan'; setTimeout(() => o.remove(), 900); }
      catch (e) { o.remove(); S.toast('Foto gagal disimpan. ' + (e && e.message || 'Coba lagi.'), 'err'); } }, 700); };
  const potong = (img, sesudah) => {
    const isi = document.createElement('div'); isi.className = 'potong';
    isi.innerHTML = '<div class="potong-bingkai" tabindex="0" role="application" aria-label="Geser foto untuk mengatur posisi. Tombol panah juga bisa dipakai."><i></i></div><label class="potong-zum"><span>Perbesar</span><input type="range" min="1" max="4" step="0.01" value="1" aria-label="Perbesar foto"></label><p>Geser foto sampai wajah pas di dalam lingkaran.</p>';
    const kotak = isi.querySelector('.potong-bingkai'), zum = isi.querySelector('input'); img.className = 'potong-foto'; img.alt = ''; img.draggable = false; kotak.prepend(img);
    let z = 1, x = 0, y = 0; const W = img.naturalWidth, H = img.naturalHeight, sisi = () => kotak.clientWidth || 280, bulat = () => kotak.querySelector('i').offsetWidth || sisi(), skala = () => bulat() / Math.min(W, H) * z;
    const lukis = () => { const s = sisi(), d = bulat(), k = skala(), bx = Math.max(0, (W * k - d) / 2), by = Math.max(0, (H * k - d) / 2); x = Math.min(bx, Math.max(-bx, x)); y = Math.min(by, Math.max(-by, y));
      img.style.width = W * k + 'px'; img.style.height = H * k + 'px'; img.style.left = (s - W * k) / 2 + x + 'px'; img.style.top = (s - H * k) / 2 + y + 'px'; zum.value = z; };
    const besar = n => { n = Math.min(4, Math.max(1, n)); x *= n / z; y *= n / z; z = n; lukis(); };
    const jari = new Map(); let jarak = 0;
    kotak.addEventListener('pointerdown', e => { kotak.setPointerCapture(e.pointerId); jari.set(e.pointerId, [e.clientX, e.clientY]); jarak = 0; });
    kotak.addEventListener('pointermove', e => { const p = jari.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; jari.set(e.pointerId, [e.clientX, e.clientY]);
      if (jari.size === 1) { x += dx; y += dy; lukis(); } else { const [a, b] = [...jari.values()], j = Math.hypot(a[0] - b[0], a[1] - b[1]); if (jarak) besar(z * j / jarak); jarak = j; } });
    ['pointerup', 'pointercancel'].forEach(t => kotak.addEventListener(t, e => { jari.delete(e.pointerId); jarak = 0; }));
    kotak.addEventListener('wheel', e => { e.preventDefault(); besar(z * (e.deltaY < 0 ? 1.08 : 1 / 1.08)); }, { passive: false });
    kotak.addEventListener('keydown', e => { const g = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key]; if (!g) return; e.preventDefault(); x += g[0]; y += g[1]; lukis(); });
    zum.addEventListener('input', () => besar(+zum.value));
    const hasil = () => { const s = bulat(), k = skala(), c = document.createElement('canvas'); c.width = c.height = UKURAN; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, UKURAN, UKURAN); g.imageSmoothingQuality = 'high';
      g.drawImage(img, ((W * k - s) / 2 - x) / k, ((H * k - s) / 2 - y) / k, s / k, s / k, 0, 0, UKURAN, UKURAN); return c.toDataURL('image/jpeg', .88); };
    const m = S.modal({ title: 'Atur foto profil', body: isi, onClose() { removeEventListener('resize', lukis); URL.revokeObjectURL(img.src); }, actions: [{ label: 'Batal', cls: 'ghost' }, { label: 'Pilih', cls: 'primary', onClick() { terapkan(hasil(), sesudah); } }] });
    m.el.classList.add('potong-ov'); requestAnimationFrame(() => { z = Math.min(4, sisi() / bulat()); lukis(); }); addEventListener('resize', lukis);
  };
  const muat = (file, sesudah) => { if (!/^image\//.test(file.type)) return S.toast('File harus berupa gambar', 'err');
    const img = new Image(); img.onload = () => potong(img, sesudah); img.onerror = () => { URL.revokeObjectURL(img.src); S.toast('Foto tidak bisa dibuka. Coba gambar lain.', 'err'); }; img.src = URL.createObjectURL(file); };
  let pilih = null;
  S.ubahFoto = sesudah => { pilih = document.createElement('input'); pilih.type = 'file'; pilih.accept = 'image/*'; pilih.addEventListener('change', () => { const f = pilih.files[0]; if (f) muat(f, sesudah); }); pilih.click(); };
  S.potongFoto = muat;
  const pensil = (tempat, avatar) => { if (!tempat || !avatar || tempat.querySelector('.foto-ubah')) return;
    const w = document.createElement('span'); w.className = 'foto-wadah'; avatar.before(w); const b = document.createElement('button'); b.type = 'button'; b.className = 'foto-ubah'; b.title = 'Ubah foto'; b.setAttribute('aria-label', 'Ubah foto profil'); b.innerHTML = PENSIL; b.addEventListener('click', e => { e.stopPropagation(); S.ubahFoto(); }); w.append(avatar, b); };
  document.addEventListener('DOMContentLoaded', () => setTimeout(() => { if (!S.ok) return; const r = document.querySelector('.mobile-profile-summary'); if (r) pensil(r, r.querySelector('.mobile-profile-avatar')); }, 0));
  // Kartu profil di pojok kanan atas (desktop) dibuat setiap kali dibuka.
  document.addEventListener('click', () => setTimeout(() => { const p = document.querySelector('.prof-pop .pp-h'); if (p) pensil(p, p.querySelector('.pp-av')); }, 0), true);
})(window.SRB);
