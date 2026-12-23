/* TB SRB - pengaturan-kartu.js : Pengaturan tampil sebagai kartu menu; isi tiap bagian dibuka dengan klik kartunya. */
(function () {
  'use strict';
  if (!window.SRB || !document.querySelector('.grid.g2')) return;
  const grid = document.querySelector('.grid.g2');
  const defs = [
    ['Pengaturan Profil', 'profil', 'user', 'Profil', 'Foto dan nama tampilan'],
    ['Identitas Toko', 'toko', 'pin', 'Identitas Toko', 'Nama, alamat, dan telepon di nota'],
    ['Nota & Pembayaran', 'nota', 'printer', 'Nota & Pembayaran', 'Ukuran nota, QRIS, dan rekening'],
    ['Tarif Ongkir', 'ongkir', 'wallet', 'Tarif Ongkir', 'Tarif antar menurut radius'],
    ['Kelola Akun Toko', 'akun', 'list', 'Akun Toko', 'Tambah dan nonaktifkan pengguna'],
    ['Password akun', 'password', 'lock', 'Password', 'Ganti password akun'],
    ['Simpan & Kembalikan Data', 'data', 'download', 'Simpan & Kembalikan Data', 'Simpan cadangan, kembalikan data, unduh Excel'],
    ['Tema tampilan', 'tema', 'sliders', 'Tema tampilan', 'Mengikuti sistem, terang, atau gelap'],
    ['Zona Berbahaya', 'zona', 'alert', 'Zona Berbahaya', 'Hapus riwayat dan reset data']
  ];
  const cards = [...grid.children].filter(c => c.classList.contains('card'));
  const find = key => cards.find(c => { const h = c.querySelector('h2'); return h && h.textContent.replace(/\s+/g, ' ').trim().toLowerCase().startsWith(key.toLowerCase()); });
  const tiles = document.createElement('nav'); tiles.className = 'set-tiles'; tiles.setAttribute('aria-label', 'Bagian pengaturan');
  const back = document.createElement('div'); back.className = 'set-back'; back.hidden = true;
  back.innerHTML = '<button type="button" class="btn sm" id="set-back">← Kembali ke Pengaturan</button><b id="set-title"></b>';
  // Ringkasan nilai saat ini di sisi kanan tiap bar, supaya ruang tidak kosong dan status langsung terbaca.
  const summary = {
    profil: () => { const u = SRB.me(); return u ? (u.nama || u.username) + ' · ' + SRB.roleLabel(u.role) : ''; },
    toko: () => { const t = SRB.settings().toko; return [t.nama, t.telp || 'Telepon belum diisi'].filter(Boolean).join(' · '); },
    nota: () => { const c = SRB.settings(); return 'Thermal ' + c.nota.ukuran + ' mm · ' + (c.qris ? 'QRIS terpasang' : 'QRIS belum diunggah') + (c.bank && c.bank.nama ? ' · ' + c.bank.nama : ''); },
    ongkir: () => { const o = SRB.settings().ongkir || []; return o.length + ' tarif radius'; },
    akun: () => { const us = SRB.db.get().users || []; return us.filter(u => u.aktif !== false).length + ' akun aktif'; },
    password: () => 'Ubah lewat halaman akun',
    data: () => { const t = SRB.settings().lastBackup; return t ? 'Terakhir disimpan ' + SRB.fmtDT(t) : 'Belum pernah disimpan'; },
    tema: () => ({ system: 'Mengikuti sistem', blue: 'Terang', black: 'Gelap' })[document.documentElement.dataset.themeMode] || 'Mengikuti sistem',
    zona: () => 'Tidak bisa dibatalkan'
  };
  const refresh = () => tiles.querySelectorAll('.set-tile').forEach(a => { const f = summary[a.getAttribute('href').slice(1)], v = a.querySelector('.set-val'); if (f && v) { try { v.textContent = f(); } catch (e) { v.textContent = ''; } } });
  const map = {};
  defs.forEach(([key, id, ic, title, desc]) => {
    const card = find(key); if (!card) return;
    card.dataset.sec = id; map[id] = { card, title };
    const a = document.createElement('a'); a.href = '#' + id; a.className = 'set-tile' + (id === 'zona' ? ' danger' : '');
    a.innerHTML = '<span class="set-ic">' + SRB.icon(ic, 20) + '</span><span class="set-tx"><b>' + SRB.esc(title) + '</b><small>' + SRB.esc(desc) + '</small></span><span class="set-val"></span>';
    tiles.appendChild(a);
  });
  grid.parentNode.insertBefore(tiles, grid); grid.parentNode.insertBefore(back, grid);
  const show = id => {
    const open = map[id];
    document.body.classList.toggle('set-open', !!open);
    tiles.hidden = !!open; back.hidden = !open; if (!open) refresh();
    cards.forEach(c => { c.hidden = !(open && c === open.card); });
    if (open) { document.getElementById('set-title').textContent = open.title; window.scrollTo(0, 0); const sc = document.querySelector('.content'); if (sc) sc.scrollTop = 0; }
  };
  tiles.addEventListener('click', e => { const a = e.target.closest('.set-tile'); if (!a) return; e.preventDefault(); history.pushState(null, '', a.getAttribute('href')); show(a.getAttribute('href').slice(1)); });
  document.getElementById('set-back').addEventListener('click', () => { history.pushState(null, '', location.pathname); show(''); });
  window.addEventListener('popstate', () => show(location.hash.slice(1)));
  show(location.hash.slice(1)); refresh();
})();
