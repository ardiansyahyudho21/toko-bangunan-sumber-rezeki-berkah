/* TB SRB - ringkas.js : tampilan mobile yang ringkas.
   Menu sejenis digabung menjadi satu kartu panjang; isinya (kartu-kartu kecil) terbuka saat diketuk.
   Kartu aslinya hanya dipindah tempat, jadi tautan dan tombolnya tetap sama. Di layar lebar semuanya dikembalikan. */
document.addEventListener('DOMContentLoaded', () => {
  'use strict';
  const S = window.SRB; if (!S || !S.ok) return;
  const mq = matchMedia('(max-width:860px)'), page = document.body.dataset.page, $ = q => document.querySelector(q);
  const role = (S.session() || {}).role, HOME = { owner: 'index', kepala: 'stok', kasir: 'kasir' }[role] || 'index';
  const svg = (d, n) => '<svg viewBox="0 0 24 24" width="' + (n || 24) + '" height="' + (n || 24) + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const I = {
    laporan: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>', nota: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    barang: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>', truk: '<path d="M2 6h12v10H2z"/><path d="M14 10h4l4 3v3h-8z"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
    orang: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 5a3.5 3.5 0 0 1 0 6.5M18 14a6 6 0 0 1 3.5 6"/>', uang: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
    cek: '<polyline points="20 6 9 17 4 12"/>', atur: '<path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h8M16 18h4"/><circle cx="16" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="14" cy="18" r="2"/>',
    toko: '<path d="M3 9 5 4h14l2 5"/><path d="M4 9v11h16V9"/><path d="M9 20v-6h6v6"/>', data: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    buku: '<path d="M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z"/><path d="M8 9h8M8 13h6"/>', rumah: '<path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10"/>', kunci: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', saring: '<path d="M3 5h18M6 12h12M10 19h4"/>'
  };
  const T = (h, t, i) => ({ h, t, i });   // tautan tambahan, hanya di mobile
  const MENU = {
    index: { wadah: '.dash-quick .dq-grid', kartu: '.dq-card', grup: [
      ['Laporan', 'laporan', ['laporan.html#keuangan', 'laporan.html', 'laporan.html#beli', T('laporan.html#jurnal', 'Jurnal & Neraca Saldo', 'buku')]],
      ['Nota & Persetujuan', 'nota', ['riwayat.html', 'izin.html']],
      ['Barang & Pengaturan', 'barang', ['produk.html', T('pengaturan.html', 'Pengaturan Toko', 'atur')]]] },
    stok: { wadah: '#stock-menu .kasir-cards', kartu: '.kasir-card', grup: [
      ['Barang', 'barang', ['produk.html', 'opname']],
      ['Supplier', 'truk', ['in', 'retur', 'supplier']],
      ['Penjualan & Riwayat', 'nota', ['out', 'history', T('riwayat.html', 'Riwayat Nota', 'nota')]],
      ['Pelanggan & BON', 'orang', [T('pelanggan.html', 'Pelanggan', 'orang'), T('bon.html', 'BON Pelanggan', 'buku')]],
      ['Uang Toko & Persetujuan', 'uang', [T('operasional.html', 'Uang Toko & Retur', 'uang'), T('izin.html', 'Persetujuan Harga', 'cek')]]] },
    pengaturan: { wadah: '.set-tiles', kartu: '.set-tile', grup: [
      ['Akun', 'orang', ['#profil', '#akun', '#password']],
      ['Toko', 'toko', ['#toko', '#nota', '#ongkir']],
      ['Tampilan & Data', 'data', ['#tema', '#data', '#zona']]] }
  };
  const asal = [];   // [elemen, penanda tempat asal]
  const pindah = (el, ke) => { const m = document.createComment('asal'); el.before(m); asal.push([el, m]); ke.append(el); };
  const lipat = (judul, ikon, cls, nama) => {
    const d = document.createElement('details'); d.className = 'rk-lipat ' + cls; if (nama) d.name = nama;
    d.innerHTML = '<summary>' + (ikon ? '<span class="rk-ic">' + svg(I[ikon], 22) + '</span>' : '') + '<span class="rk-tx"><b></b><small></small></span></summary><div class="rk-isi"></div>';
    d.querySelector('b').textContent = judul; return d;
  };
  const baru = [];
  const pasang = () => {
    const m = MENU[page], w = m && $(m.wadah);
    if (w) {
      const cari = k => [...w.querySelectorAll(m.kartu)].find(e => (e.dataset.stockView || e.getAttribute('href')) === k);
      m.grup.forEach(([judul, ikon, isi]) => {
        const d = lipat(judul, ikon, 'rk-grup', 'rk-menu'), box = d.querySelector('.rk-isi'), nama = [];
        isi.forEach(k => {
          if (k.h) { const a = document.createElement('a'); a.href = k.h; a.className = m.kartu.slice(1) + ' rk-tambah'; a.innerHTML = '<span class="ic">' + svg(I[k.i]) + '</span><b></b>'; a.querySelector('b').textContent = k.t; box.append(a); nama.push(k.t); return; }
          const c = cari(k); if (c) { nama.push(c.querySelector('b').textContent.trim()); pindah(c, box); }
        });
        if (!nama.length) return;
        d.querySelector('small').textContent = nama.map(n => n.replace(/^Laporan /, '')).join(' · '); w.append(d); baru.push(d);
      });
      w.classList.add('rk-wadah');
    }
    if (page === 'laporan') document.querySelectorAll('#v-penjualan .tbl-wrap').forEach(t => {
      const h = t.closest('.card').querySelector('h2'), d = lipat(h ? 'Lihat rincian' : 'Rincian per periode', '', 'rk-tabel');
      t.before(d); pindah(t, d.querySelector('.rk-isi')); baru.push(d);
    });
    const f = page === 'bon' && $('#bon-filter-bar');
    if (f) { const d = lipat('Filter & unduh', 'saring', 'rk-filter'); f.append(d); f.querySelectorAll(':scope > :is(.bf-s,.bf-d,.bf-act,.bf-more)').forEach(e => pindah(e, d.querySelector('.rk-isi'))); d.querySelector('small').textContent = 'Status, jatuh tempo, Excel, rangkap nota'; baru.push(d); }
  };
  const lepas = () => {
    asal.splice(0).reverse().forEach(([el, m]) => m.replaceWith(el)); baru.splice(0).forEach(d => d.remove());
    document.querySelectorAll('.rk-wadah').forEach(w => w.classList.remove('rk-wadah'));
  };
  /* Bagian atas: tombol beranda dan profil, pengganti bar menu bawah. */
  const kepala = () => {
    const brand = $('.mobile-brand'), bell = $('.topbar .bell-wrap'), more = $('#mobile-more');
    if (!brand || !more || $('.rk-profil')) return;
    if (page !== HOME) { const a = document.createElement('a'); a.href = HOME + '.html'; a.className = 'rk-beranda'; a.setAttribute('aria-label', 'Kembali ke halaman utama'); a.innerHTML = svg(I.rumah, 22); brand.prepend(a); }
    const b = document.createElement('button'); b.type = 'button'; b.className = 'rk-profil'; b.setAttribute('aria-label', 'Buka profil dan menu akun');
    b.append(more.querySelector('.mobile-profile-avatar').cloneNode(true)); b.addEventListener('click', () => more.click());
    (bell || brand).after(b);
    /* Tampilan menjadi baris menu biasa; saat diketuk terbuka kartu berisi pilihannya. */
    const tema = $('.mobile-menu-sheet > .mobile-theme'), sandi = $('.mobile-menu-sheet nav a[href="akun.html"]');
    if (tema && sandi) {
      const t = document.createElement('button'); t.type = 'button'; t.className = 'rk-tema'; t.setAttribute('aria-haspopup', 'dialog');
      t.innerHTML = svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>', 20) + '<span>Tampilan</span><small></small>';
      t.addEventListener('click', () => { const m = S.modal({ title: 'Tampilan', compact: true, body: window.srbThemeSwitch() }); m.el.classList.add('rk-tema-ov'); window.srbApplyTheme(); });
      tema.remove(); sandi.after(t);
    }
    if (role === 'kasir') { const n = $('.mobile-menu-sheet nav'); if (n) n.insertAdjacentHTML('afterbegin', '<a href="kasir.html"' + (page === 'kasir' ? ' class="active"' : '') + '>' + S.icon('cart', 20) + '<span>Kasir</span></a><a href="tutup.html"' + (page === 'tutup' ? ' class="active"' : '') + '>' + S.icon('lock', 20) + '<span>Buka / Tutup Kasir</span></a>'); }
  };
  const atur = () => { lepas(); if (mq.matches) pasang(); };
  setTimeout(() => { kepala(); atur(); mq.addEventListener('change', atur); }, 0);
});
