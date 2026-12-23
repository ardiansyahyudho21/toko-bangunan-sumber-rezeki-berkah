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
    grafik: '<rect x="4" y="10" width="4" height="10"/><rect x="10" y="5" width="4" height="15"/><rect x="16" y="13" width="4" height="7"/>', laporan: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>', nota: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    barang: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>', truk: '<path d="M2 6h12v10H2z"/><path d="M14 10h4l4 3v3h-8z"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
    orang: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 5a3.5 3.5 0 0 1 0 6.5M18 14a6 6 0 0 1 3.5 6"/>', uang: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
    cek: '<polyline points="20 6 9 17 4 12"/>', atur: '<path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h8M16 18h4"/><circle cx="16" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="14" cy="18" r="2"/>',
    toko: '<path d="M3 9 5 4h14l2 5"/><path d="M4 9v11h16V9"/><path d="M9 20v-6h6v6"/>', data: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    buku: '<path d="M4 4h12a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z"/><path d="M8 9h8M8 13h6"/>', rumah: '<path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10"/>', kunci: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', saring: '<path d="M3 5h18M6 12h12M10 19h4"/>', hari: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', kosong: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m9.5 10.5 5 5M14.5 10.5l-5 5"/>', kiri: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>', panah: '<path d="m9 6 6 6-6 6"/>'
  };
  const T = (h, t, i, d) => ({ h, t, i, d });   // tautan tambahan, hanya di mobile
  const V = (v, q, t, i, d) => ({ v, q, t, i, d });   // membuka satu bagian dari tampilan stok, tanpa bagian lainnya
  /* Tiap baris: judul kartu, ikon, isi halaman menunya (atau satu alamat langsung), keterangan. */
  const MENU = {
    index: { wadah: '.dash-quick .dq-grid', kartu: '.dq-card', grup: [
      ['Laporan', 'laporan', ['laporan.html#keuangan', 'laporan.html', 'laporan.html#beli', T('laporan.html#jurnal', 'Jurnal & Neraca Saldo', 'buku', 'Catatan debit, kredit, dan saldo akun')], 'Keuangan, penjualan, jurnal'],
      ['Persetujuan Harga', 'cek', 'izin.html', 'Permintaan harga dari kasir'],
      ['Riwayat Nota', 'nota', 'riwayat.html', 'Cari dan periksa semua nota'],
      ['Barang', 'barang', 'produk.html', 'Cari barang, harga, stok'],
      ['Pengaturan Toko', 'atur', 'pengaturan.html', 'Akun, nota, dan data toko']] },
    stok: { wadah: '#stock-menu .kasir-cards', kartu: '.kasir-card', grup: [
      ['Persetujuan Harga', 'cek', 'izin.html', 'Permintaan harga dari kasir'],
      ['Barang', 'barang', ['produk.html', 'opname', V('out', '#tabs [data-j="koreksi"]', 'Koreksi Stok', 'atur', 'Cocokkan satu barang dan riwayatnya')], 'Daftar, opname, koreksi'],
      ['Supplier', 'truk', ['in', 'retur', 'supplier', V('supplier', '#sup-tabs [data-t="tagihan"]', 'Tagihan Supplier', 'uang', 'Utang dan jatuh tempo'), V('supplier', '#sup-tabs [data-t="titip"]', 'Titip Jual', 'barang', 'Barang titipan supplier'), V('supplier', '#sup-tabs [data-t="sales"]', 'Sales & Jadwal', 'hari', 'Kontak sales dan jadwal datang')], 'Pesan, retur, dan tagihan'],
      ['Penjualan & Riwayat', 'nota', ['out', 'history', T('riwayat.html', 'Riwayat Nota', 'nota', 'Cari dan periksa semua nota')], 'Barang terjual dan nota'],
      ['Pelanggan & BON', 'orang', [T('pelanggan.html', 'Pelanggan', 'orang', 'Data dan riwayat belanja pelanggan'), T('bon.html', 'BON Pelanggan', 'buku', 'Tagihan dan jatuh tempo')], 'Data dan tagihan BON'],
      ['Uang Toko & Retur', 'uang', 'operasional.html', 'Kas, karyawan, dan retur penjualan'],
      ['Kegiatan Hari Ini', 'hari', ['#sc-stats'], 'Masuk, terjual, dan retur']] },
    pengaturan: { wadah: '.set-tiles', kartu: '.set-tile', grup: [
      ['Akun', 'orang', ['#profil', '#akun', '#password'], 'Profil, akun, password'],
      ['Toko', 'toko', ['#toko', '#nota', '#ongkir'], 'Identitas, nota, ongkir'],
      ['Tampilan & Data', 'data', ['#tema', '#data', '#zona'], 'Tema dan cadangan data']] }
  };
  /* Keterangan pendek untuk kartu yang keterangan aslinya panjang. */
  const PENDEK = { 'stok|produk.html': 'Harga, foto, rak, dan kode', 'stok|opname': 'Cocokkan dengan stok gudang', 'stok|in': 'Pesan ke supplier dan catat', 'stok|retur': 'Barang rusak atau salah kirim', 'stok|supplier': 'Tagihan dan jadwal sales', 'stok|out': 'Barang terjual dari kasir', 'stok|history': 'Rekap hari, bulan, dan tahun', 'pengaturan|#data': 'Cadangan dan unduh Excel' };
  const asal = [];   // [elemen, penanda tempat asal]
  const pindah = (el, ke) => { const m = document.createComment('asal'); el.before(m); asal.push([el, m]); ke.append(el); };
  const lipat = (judul, ikon, cls, nama) => {
    const d = document.createElement('details'); d.className = 'rk-lipat ' + cls; if (nama) d.name = nama;
    d.innerHTML = '<summary>' + (ikon ? '<span class="rk-ic">' + svg(I[ikon], 22) + '</span>' : '') + '<span class="rk-tx"><b></b><small></small></span></summary><div class="rk-isi"></div>';
    d.querySelector('b').textContent = judul; return d;
  };
  const baru = [];
  /* Kartu panjang. Tanpa alamat berarti membuka halaman menu berisi kartu-kartu fiturnya. */
  const kartuMenu = (judul, ikon, ket, alamat) => {
    const a = document.createElement('a'); a.href = alamat || '#'; a.className = 'rk-lipat rk-langsung';
    a.innerHTML = '<span class="rk-ic">' + svg(I[ikon], 24) + '</span><span class="rk-tx"><b></b><small></small></span><span class="rk-pn">' + svg(I.panah, 20) + '</span>';
    a.querySelector('b').textContent = judul; a.querySelector('small').textContent = ket;
    if (!alamat) { a.setAttribute('role', 'button'); a.addEventListener('click', e => { e.preventDefault(); history.pushState({ rk: judul }, ''); buka(judul, true); }); }
    baru.push(a); return a;
  };
  /* Kartu Persetujuan Harga: menyala jingga dan menampilkan jumlahnya selama ada permintaan yang belum dijawab. */
  const tandaiIzin = () => {
    const a = $('.rk-langsung[href="izin.html"]'); if (!a || !S.izinPending) return;
    const n = S.izinPending().length, j = a.querySelector('.rk-jml');
    a.classList.toggle('rk-perlu', n > 0);
    a.querySelector('small').textContent = !n ? 'Tidak ada permintaan' : S.isKepala() ? 'Menunggu jawaban Anda' : 'Menunggu Kepala Toko';
    if (j) j.remove();
    if (n) { const b = document.createElement('span'); b.className = 'rk-jml'; b.textContent = n; b.setAttribute('aria-label', n + ' permintaan'); a.querySelector('.rk-pn').before(b); }
  };
  addEventListener('srb:update', tandaiIzin);
  const pasang = () => {
    const m = MENU[page], w = m && $(m.wadah);
    if (w) {
      const cari = k => [...w.querySelectorAll(m.kartu)].find(e => (e.dataset.stockView || e.getAttribute('href')) === k);
      m.grup.forEach(([judul, ikon, isi, ket]) => {
        if (typeof isi === 'string') { w.append(kartuMenu(judul, ikon, ket, isi)); return; }   // satu tujuan saja: langsung membuka halamannya
        const box = document.createElement('section'); box.className = 'rk-menu'; box.dataset.judul = judul; box.setAttribute('aria-label', judul);
        isi.forEach(k => {
          if (k.v) { const b = document.createElement('button'); b.type = 'button'; b.className = m.kartu.slice(1) + ' rk-tambah'; b.dataset.noIcon = b.dataset.noSaveFx = ''; b.innerHTML = '<span class="ic">' + svg(I[k.i]) + '</span><b></b><small></small>'; b.querySelector('b').textContent = k.t; b.querySelector('small').textContent = k.d; b.addEventListener('click', () => { const a = $('[data-stock-view="' + k.v + '"]'), q = () => $(k.q); if (a) a.click(); if (q()) q().click(); }); box.append(b); return; }
          if (k.h) { const a = document.createElement('a'); a.href = k.h; a.className = m.kartu.slice(1) + ' rk-tambah'; a.innerHTML = '<span class="ic">' + svg(I[k.i]) + '</span><b></b><small></small>'; a.querySelector('b').textContent = k.t; a.querySelector('small').textContent = k.d; box.append(a); return; }
          const c = page !== 'pengaturan' && /^[.#]/.test(k) ? $(k) : cari(k); if (!c) return; pindah(c, box);
          const d = PENDEK[page + '|' + k], b = d && c.querySelector('b'); if (b) { const e = document.createElement('small'); e.className = 'rk-d'; e.textContent = d; b.after(e); baru.push(e); }
        });
        if (!box.children.length) return;
        w.append(kartuMenu(judul, ikon, ket), box); baru.push(box);
      });
      w.classList.add('rk-wadah');
    }
    if (w) { depan(w); tandaiIzin(); }
    if (page === 'stok') { const k = $('#koreksi'), h = $('#sec-mutasi .card-h'); if (k && h) pindah(k, h); }   // tombol cocokkan stok berada di kartu Koreksi Stok
    if (page === 'laporan') [$('#cat-rows').closest('.tbl-wrap')].forEach(t => {
      const d = lipat('Semua kategori', '', 'rk-tabel');
      t.before(d); pindah(t, d.querySelector('.rk-isi')); baru.push(d);
    });
    if (page === 'produk') { const k = $('#sku-all'), d = $('.simple-product-tools'); if (k && d) pindah(k, d); }
    const f = page === 'bon' && $('#bon-filter-bar');
    if (f) { const d = lipat('Filter & unduh', 'saring', 'rk-filter'); f.append(d); f.querySelectorAll(':scope > :is(.bf-s,.bf-d,.bf-act,.bf-more)').forEach(e => pindah(e, d.querySelector('.rk-isi'))); d.querySelector('small').textContent = 'Status, jatuh tempo, Excel, rangkap nota'; baru.push(d); }
  };
  /* Beranda HP: sapaan di bagian atas, satu kartu utama, lalu kartu menu. Kartu yang diketuk membuka halaman menunya;
     tombol kembali di kiri atas maupun tombol kembali HP menutupnya lagi. */
  const depanAda = page === HOME && role !== 'kasir', body = document.body, RESTOK = 'Perlu Restok';
  let pantau = [], aktif = '', tampil = () => {};
  /* Judul di bagian atas mengikuti isi yang sedang dibuka, bukan nama halaman induknya. */
  const LAP = { penjualan: 'Laporan Penjualan', keuangan: 'Laporan Keuangan', beli: 'Pembelian & Retur', jurnal: 'Jurnal & Neraca Saldo' };
  const STOK = { in: 'Pesan Barang', retur: 'Retur ke Supplier', out: 'Penjualan Barang', history: 'Riwayat Stok', opname: 'Stok Opname' };
  const OPS = { kas: 'Uang Masuk & Keluar', karyawan: 'Karyawan & Kasbon', retur: 'Retur Penjualan', jejak: 'Riwayat Perubahan' };
  const bagian = () => {
    const nyala = q => $(q + ' .on');
    if (page === 'laporan') return ['', LAP[(nyala('#views') || { dataset: {} }).dataset.v]];
    if (page === 'stok') {
      const c = $('#stock-content'); if (!c || c.hidden) return [];
      const m = c.dataset.mode || '', t = nyala('#sup-tabs'), j = nyala('#tabs');
      if (m === 'supplier' && t) return ['sup-' + t.dataset.t, t.dataset.t === 'tagihan' ? 'Tagihan Supplier' : t.dataset.t === 'titip' ? 'Titip Jual' : 'Sales & Jadwal'];
      if (m === 'out' && j && j.dataset.j === 'koreksi') return ['koreksi', 'Koreksi Stok'];
      return [m, STOK[m]];
    }
    if (page === 'kasir') return ['', { keranjang: 'Keranjang', bayar: { metode: 'Metode Bayar', bayar: 'Bayar', bukti: 'Bukti Bayar' }[body.dataset.tahap] }[body.dataset.checkoutStep]];
    if (page === 'operasional') return ['', OPS[location.hash.slice(1)]];
    if (page === 'pengaturan' && $('.set-tiles[hidden]')) return ['', ($('#set-title') || {}).textContent];
    return [];
  };
  let judulHalaman = null;
  const judulkan = () => {
    const label = $('.mobile-brand span'); if (!label || !mq.matches) return;
    if (judulHalaman === null) judulHalaman = label.textContent;
    const [f, j] = bagian(), t = j || aktif || judulHalaman;
    if (f) body.dataset.fokus = f; else delete body.dataset.fokus;
    if (label.textContent !== t) label.textContent = t;
  };
  ['click', 'hashchange', 'popstate'].forEach(n => addEventListener(n, () => setTimeout(judulkan, 40)));
  new MutationObserver(judulkan).observe(body, { attributes: true, attributeFilter: ['data-checkout-step', 'data-tahap'] });
  const buka = (judul, dariKetuk) => {
    const daftar = [...document.querySelectorAll('.rk-menu')], t = daftar.find(e => e.dataset.judul === judul);
    daftar.forEach(e => e.classList.toggle('buka', e === t)); aktif = t ? judul : '';
    if (t && t.matches('details')) { t.open = true; if (S.fitChart) S.fitChart(); }
    tampil(); judulkan();
    if (dariKetuk) { scrollTo(0, 0); const b = $('.rk-balik'); if (b) b.focus({ preventScroll: true }); }
  };
  addEventListener('popstate', e => { if (mq.matches && $('.rk-menu')) { buka((e.state || {}).rk || ''); scrollTo(0, 0); } });
  const depan = w => {
    const pc = document.getElementById('page-content'), menu = $('#stock-menu') || $('.set-tiles'), hero = $('.mobile-hero');
    let utama = hero;
    if (hero) {
      const i = document.createElement('span'); i.className = 'rk-ic'; i.innerHTML = svg(I.uang, 26); hero.prepend(i); baru.push(i);
      const g = $('.simple-reports');
      if (g) { g.classList.add('rk-menu'); g.dataset.judul = RESTOK; w.append(kartuMenu(RESTOK, 'kosong', 'Barang menipis dan daftar belanja')); }
    }
    if (page === 'stok') {
      utama = document.createElement('section'); utama.className = 'rk-utama'; utama.setAttribute('aria-label', 'Kondisi stok');
      utama.innerHTML = '<div class="rk-ut"><span class="rk-ic">' + svg(I.barang, 26) + '</span><span class="rk-tx"><b>Kondisi Stok</b><small>Ketuk angka untuk melihat barang</small></span></div>';
      pc.prepend(utama); baru.push(utama); pindah($('#sc-health'), utama);
    }
    tampil = () => { const ada = !(menu && menu.hidden); body.classList.toggle('rk-dalam', ada && !!aktif); body.classList.toggle('rk-depan', depanAda && ada && !aktif); };
    /* Datang lewat tombol kembali dari halaman fitur: buka lagi kartu tempat fitur itu berada. */
    let minta = ''; try { minta = sessionStorage.getItem('rk.buka') || ''; sessionStorage.removeItem('rk.buka'); } catch (e) {}
    if (minta) { history.replaceState(null, ''); history.pushState({ rk: minta }, ''); }
    buka((history.state || {}).rk || '');
    if (menu) { const b = new MutationObserver(() => tampil()); b.observe(menu, { attributes: true, attributeFilter: ['hidden'] }); pantau.push(b); }
  };
  const lepas = () => {
    if ($('.rk-menu')) buka('');
    pantau.splice(0).forEach(o => o.disconnect()); tampil = () => {}; body.classList.remove('rk-depan', 'rk-dalam');
    const g = $('.simple-reports'); if (g) g.classList.remove('rk-menu', 'buka');
    asal.splice(0).reverse().forEach(([el, m]) => m.replaceWith(el)); baru.splice(0).forEach(d => d.remove());
    document.querySelectorAll('.rk-wadah').forEach(w => w.classList.remove('rk-wadah'));
  };
  /* Tombol kembali: satu langkah setiap ditekan. Isi fitur -> pilihan fitur -> kartu tempat fitur itu -> kartu utama. */
  const mundurDalam = () => {
    const buka = q => { const e = $(q); return e && !e.hidden; };
    const b = page === 'stok' && buka('#stock-content') ? $('#stock-back') : page === 'operasional' && $('main[data-ops="isi"]') ? $('.ops-back')
      : page === 'kasir' && !$('#mobile-back').hidden ? $('#mobile-back') : page === 'tutup' && buka('.kasir-back') ? $('.kasir-back') : page === 'pengaturan' && $('.set-tiles[hidden]') ? $('#set-back') : null;
    if (b) { b.click(); scrollTo(0, 0); } return !!b;
  };
  S.mundurDalam = () => mq.matches && mundurDalam();
  const awal = history.length, induk = ((MENU[HOME] || {}).grup || []).find(g => Array.isArray(g[2]) && g[2].some(k => String(k.h || k).split(/[?#]/)[0] === page + '.html'));
  const mundur = () => {
    if (mundurDalam()) return;
    if (aktif) { if ((history.state || {}).rk) history.back(); else { buka(''); scrollTo(0, 0); } return; }
    let dari = ''; try { const u = new URL(document.referrer); if (u.origin === location.origin) dari = u.pathname.replace(/^.*\//, '').replace(/\.html$/, '') || 'index'; } catch (e) {}
    const n = performance.getEntriesByType('navigation')[0];
    if (dari === HOME && history.length === awal && n && n.type === 'navigate') { history.back(); return; }
    if (induk) try { sessionStorage.setItem('rk.buka', induk[0]); } catch (e) {}
    location.replace(HOME + '.html');
  };
  /* Kasir di HP: status buka/tutup ditulis kecil di bawah judul halaman, "Pilih barang" berdiri sendiri. */
  if (page === 'kasir') {
    const st = $('.shift-state'), judul = $('.mobile-brand > div'), asal = document.createComment('status kasir');
    if (st && judul) { st.before(asal); const taruh = () => { if (mq.matches) judul.append(st); else asal.after(st); }; mq.addEventListener('change', taruh); taruh(); }
  }
  /* Bagian atas: tombol kembali dan profil, pengganti bar menu bawah. */
  const kepala = () => {
    const brand = $('.mobile-brand'), bell = $('.topbar .bell-wrap'), more = $('#mobile-more');
    if (!brand || !more || $('.rk-profil')) return;
    if (page !== HOME || MENU[page] || page === 'kasir') {
      const k = document.createElement('button'); k.type = 'button'; k.className = 'rk-balik'; k.setAttribute('aria-label', 'Kembali'); k.innerHTML = svg(I.kiri, 22); brand.prepend(k);
      k.addEventListener('click', mundur);
    }
    const b = document.createElement('button'); b.type = 'button'; b.className = 'rk-profil'; b.setAttribute('aria-label', 'Buka profil dan menu akun');
    b.append(more.querySelector('.mobile-profile-avatar').cloneNode(true)); b.addEventListener('click', () => more.click());
    (bell || brand).after(b);
    if (depanAda) {
      const t = (S.settings().toko || {}), k = document.createElement('small'), h = document.createElement('div');
      k.className = 'rk-tag'; k.textContent = t.subjudul || 'Material Bangunan dan Kelistrikan'; brand.querySelector('div').append(k);
      h.className = 'rk-halo'; h.innerHTML = '<span>Halo,</span><div><strong></strong><em class="rk-jabatan"></em></div>'; h.querySelector('strong').textContent = (S.session() || {}).nama || ''; h.querySelector('em').textContent = S.roleLabel(role); brand.after(h);
    }
    /* Tampilan menjadi baris menu biasa; saat diketuk terbuka kartu berisi pilihannya. */
    const tema = $('.mobile-menu-sheet > .mobile-theme'), sandi = $('.mobile-menu-sheet nav a[href="akun.html"]');
    if (tema && sandi) {
      const t = document.createElement('button'); t.type = 'button'; t.className = 'rk-tema'; t.setAttribute('aria-haspopup', 'dialog');
      t.innerHTML = svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>', 20) + '<span>Tampilan</span><small></small>';
      t.addEventListener('click', () => { const m = S.modal({ title: 'Tampilan', compact: true, body: window.srbThemeSwitch() }); m.el.classList.add('rk-tema-ov'); window.srbApplyTheme();
        /* Halaman penuh: panah kembali di kiri, lalu tiga pilihan dengan keterangannya. */
        const x = m.el.querySelector('[data-x]'), KET = { blue: ['Terang', 'Selalu memakai tampilan terang'], black: ['Gelap', 'Selalu memakai tampilan gelap'], system: ['Ikuti sistem', 'Mengikuti pengaturan HP atau iPad ini'] }, ts = m.el.querySelector('.theme-switch');
        x.innerHTML = svg(I.kiri, 22); x.setAttribute('aria-label', 'Kembali'); x.parentElement.prepend(x);
        ts.insertAdjacentHTML('beforebegin', '<p class="tm-ket">Pilih tampilan yang paling nyaman. Pilihan ini hanya berlaku di perangkat ini.</p>');
        ['blue', 'black', 'system'].forEach(k => { const b = ts.querySelector('[data-theme-choice="' + k + '"]'); b.removeAttribute('title'); b.setAttribute('aria-label', KET[k][0]); b.insertAdjacentHTML('beforeend', '<span class="tm-t"><b>' + KET[k][0] + '</b><small>' + KET[k][1] + '</small></span>' + svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>', 22)); ts.append(b); }); });
      tema.remove(); sandi.after(t);
    }
    /* Tutup diganti tombol Beranda: kembali ke halaman utama akun ini. */
    const pulang = $('.mobile-menu-sheet > header .icon-btn');
    if (pulang) {
      pulang.classList.add('rk-pulang'); pulang.setAttribute('aria-label', 'Kembali ke beranda'); pulang.innerHTML = svg(I.kiri, 26); pulang.parentElement.prepend(pulang);
      pulang.addEventListener('click', () => {
        if (page !== HOME) { location.href = HOME + '.html'; return; }
        if (document.body.classList.contains('rk-dalam')) { history.replaceState(null, '', HOME + '.html'); location.reload(); }
      });
    }
    /* Halaman yang sudah punya kartu di Beranda tidak diulang di menu profil. */
    if (role !== 'kasir') { document.querySelectorAll('.mobile-menu-sheet nav > a:not(.mobile-profile-settings, [href="akun.html"])').forEach(a => a.remove()); }
    const j = $('.mobile-profile-menu-title'), tm = $('.mobile-menu-sheet .rk-tema'); if (j) j.textContent = 'Akun saya';
    if (tm) tm.insertAdjacentHTML('beforebegin', '<h3 class="rk-bagian">Lainnya</h3>');
    if (role === 'kasir') { const n = $('.mobile-menu-sheet .rk-bagian'); if (n) n.insertAdjacentHTML('afterend', '<a href="tutup.html"' + (page === 'tutup' ? ' aria-current="page"' : '') + '>' + svg('<path d="M3 9 5 4h14l2 5"/><path d="M4 9v11h16V9"/><path d="M9 20v-6h6v6"/>', 20) + '<span>Buka / Tutup Kasir</span></a>'); }
  };
  const atur = () => { lepas(); if (mq.matches) pasang(); };
  setTimeout(() => { kepala(); atur(); judulkan(); mq.addEventListener('change', atur); setTimeout(judulkan, 60); }, 0);
});

/* Ikon di dalam kotak dibuat sama besar: tiap gambar punya ruang kosong berbeda, jadi bidang pandangnya
   disesuaikan supaya sisi terpanjang semua ikon sama dan letaknya tepat di tengah. */
(() => {
  const Q = ':is(.ic, .rk-ic, .set-ic, .cat-ic, .rw-ic) > svg:not([data-rata])', ukuran = new Map(); let antre = 0;
  const rata = () => {
    antre = 0;
    document.querySelectorAll(Q).forEach(s => {
      const k = s.innerHTML; let b = ukuran.get(k);
      if (b === undefined) {
        const t = s.cloneNode(true); t.removeAttribute('class'); t.setAttribute('style', 'position:fixed;left:0;top:0;width:24px;height:24px;visibility:hidden;display:block'); document.body.append(t);
        try { const r = t.getBBox(); b = r.width && r.height ? [r.x + r.width / 2, r.y + r.height / 2, Math.max(r.width, r.height) * 1.26] : null; } catch (e) { b = null; }
        t.remove(); ukuran.set(k, b);
      }
      s.dataset.rata = '1'; if (b) s.setAttribute('viewBox', [b[0] - b[2] / 2, b[1] - b[2] / 2, b[2], b[2]].map(v => Math.round(v * 100) / 100).join(' '));
    });
  };
  const minta = () => { if (!antre) antre = requestAnimationFrame(rata); };
  document.addEventListener('DOMContentLoaded', () => { minta(); new MutationObserver(minta).observe(document.body, { childList: true, subtree: true }); });
})();
/* ===== Teks bayangan di "Cari barang" =====
   Melengkapi ketikan dengan nama barang yang benar-benar ada. Diterima dengan mengetuk bayangannya, Tab, atau panah kanan. */
(() => {
  const S = window.SRB; if (!S || !S.db) return;
  const BIDANG = 'input[type="search"][placeholder="Cari barang"]', el = document.createElement('div');
  el.className = 'cari-bayang'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<i></i><span data-no-save-fx></span>';
  const [ketik, sisa] = el.children; let kini = null, penuh = '';
  const tutup = () => { penuh = ''; el.remove(); };
  /* Dilengkapi dari awal nama, atau dari awal salah satu katanya ("gres" -> "Gresik 50 kg"). */
  const cari = inp => {
    const t = inp.value.toLowerCase(); if (!t.trim() || /^\s|\s\s/.test(t)) return '';
    const calon = inp.srbCalon ? inp.srbCalon() : S.db.get().products.filter(p => p.aktif !== false);
    let hasil = '', nilai = 9;
    for (const p of calon) {
      const nama = String(p.nama || ''), n = nama.toLowerCase(); let di = n.startsWith(t) ? 0 : -1;
      if (di < 0 && t.length > 1) { const j = n.indexOf(' ' + t); if (j >= 0) di = j + 1; }
      if (di < 0) continue;
      if (n.length === di + t.length) { if (!di) return ''; continue; }
      const v = (di ? 2 : 0) + (p.stok > 0 ? 0 : 1); if (v < nilai) { nilai = v; hasil = nama.slice(di); if (!v) break; }
    }
    return hasil;
  };
  const gambar = inp => {
    if (!inp.dataset.bayang) { inp.dataset.bayang = '1'; inp.autocomplete = 'off'; inp.spellcheck = false; inp.setAttribute('autocorrect', 'off'); inp.setAttribute('autocapitalize', 'off'); }
    kini = inp; penuh = document.activeElement === inp && inp.selectionStart === inp.value.length && inp.scrollLeft < 1 ? cari(inp) : '';
    if (!penuh) return tutup();
    const g = getComputedStyle(inp), a = (k, v) => el.style.setProperty(k, v, 'important'), px = k => parseFloat(g[k]) || 0;
    ketik.textContent = inp.value; sisa.textContent = penuh.slice(inp.value.length);
    if (el.previousElementSibling !== inp) inp.after(el);
    a('left', inp.offsetLeft + px('borderLeftWidth') + px('paddingLeft') + 'px'); a('top', inp.offsetTop + 'px'); a('height', inp.offsetHeight + 'px'); a('line-height', inp.offsetHeight + 'px');
    a('width', Math.max(0, inp.clientWidth - px('paddingLeft') - Math.max(px('paddingRight'), 30)) + 'px');
    ['font-family', 'font-size', 'font-weight', 'letter-spacing'].forEach(k => a(k, g.getPropertyValue(k)));
  };
  const terima = () => { if (!penuh || !kini) return; const i = kini; i.value = penuh; tutup(); i.focus({ preventScroll: true }); i.setSelectionRange(i.value.length, i.value.length); i.dispatchEvent(new Event('input', { bubbles: true })); };
  const bidang = e => e.target && e.target.matches && e.target.matches(BIDANG) ? e.target : null;
  document.addEventListener('input', e => { const i = bidang(e); if (i && !e.isComposing) gambar(i); });
  document.addEventListener('focusin', e => { const i = bidang(e); if (i) gambar(i); });
  document.addEventListener('focusout', e => { if (bidang(e)) setTimeout(() => { if (document.activeElement !== kini) tutup(); }, 180); });
  document.addEventListener('keydown', e => {
    const i = bidang(e); if (!i || !penuh || e.isComposing) return;
    if ((e.key === 'Tab' && !e.shiftKey) || (e.key === 'ArrowRight' && i.selectionStart === i.value.length)) { e.preventDefault(); terima(); }
    else if (e.key === 'Enter' || e.key === 'Escape' || /^(Arrow|Home)/.test(e.key)) tutup();
  }, true);
  sisa.addEventListener('mousedown', e => e.preventDefault());
  sisa.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); terima(); });
  addEventListener('resize', () => { if (penuh && kini && kini.isConnected) gambar(kini); });
})();
/* ===== Layar cari barang (HP dan iPad) =====
   Kotak cari naik ke paling atas, di bawahnya saran dari nama barang yang benar-benar ada.
   Halaman mendaftar lewat input.srbSaran = { semua(): barang yang boleh disarankan, buka(): tampilkan hasil }. */
(() => {
  const S = window.SRB; if (!S || !S.db) return;
  const mq = matchMedia('(max-width: 1100px)'), root = document.documentElement, MAKS = 20;
  const gbr = (d, n) => '<svg viewBox="0 0 24 24" width="' + n + '" height="' + n + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const tombol = (kelas, nama, isi) => { const b = document.createElement('button'); b.type = 'button'; b.className = kelas; b.setAttribute('aria-label', nama); b.setAttribute('data-no-icon', ''); b.setAttribute('data-no-save-fx', ''); b.innerHTML = isi; b.addEventListener('mousedown', e => e.preventDefault()); return b; };
  const balik = tombol('lc-balik', 'Tutup pencarian', gbr('<path d="M19 12H5M11 6l-6 6 6 6"/>', 22)), cari = tombol('lc-cari', 'Cari', gbr('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>', 20));
  const panel = document.createElement('div'); panel.className = 'lc-panel'; panel.setAttribute('role', 'region'); panel.setAttribute('aria-label', 'Saran barang');
  let inp = null, awal = '', gulir = 0;
  const rapat = t => t.trim().replace(/\s+/g, ' ');
  /* Posisi tiap kata ketikan di awal kata pada nama barang; null bila ada kata yang tidak cocok. */
  const letak = (nama, kata) => { const n = ' ' + nama.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ' '), h = []; for (const k of kata) { const i = n.indexOf(' ' + k.replace(/[^\p{L}\p{N}]/gu, ' ')); if (i < 0) return null; h.push([i, i + k.length]); } return h.sort((a, b) => a[0] - b[0]); };
  const tebal = (nama, h) => { let hasil = '', p = 0; for (const [a, b] of h || []) { if (a < p) continue; hasil += S.esc(nama.slice(p, a)) + '<b>' + S.esc(nama.slice(a, b)) + '</b>'; p = b; } return hasil + S.esc(nama.slice(p)); };
  const baris = (teks, h, ket) => '<button type="button" class="lc-baris" data-no-icon data-no-save-fx data-teks="' + S.esc(teks) + '"><span>' + tebal(teks, h) + '</span>' + (ket ? '<small>' + S.esc(ket) + '</small>' : '') + '</button>';
  const ketBarang = p => p.stok > 0 ? '' : 'Habis';
  function saran(semua, t) {
    const kata = S.tokens(t), cocok = semua.map((p, i) => ({ p, i, h: letak(p.nama, kata) })).filter(x => x.h), awalan = t.toLowerCase();
    if (!cocok.length) return semua.filter(p => S.matchProduct(p, kata)).slice(0, MAKS).map(p => baris(p.nama, null, ketBarang(p)));
    cocok.forEach(x => { x.n = (x.p.nama.toLowerCase().startsWith(awalan) ? 0 : 2) + (x.p.stok > 0 ? 0 : 1); });
    cocok.sort((a, b) => a.n - b.n || a.i - b.i);
    /* Barang yang banyak dirangkum dahulu: "cat" -> "Cat Tembok", "Cat Tembok Interior". */
    const frasa = new Map();
    if (cocok.length > 6) cocok.forEach(({ p }) => {
      if (!p.nama.toLowerCase().startsWith(awalan)) return;
      const k = p.nama.split(' '), mulai = awalan.split(' ').length;
      for (let n = mulai; n <= mulai + 1 && n < k.length; n++) { if (!/^[\p{L}-]{2,}$/u.test(k[n - 1])) break; const f = k.slice(0, n).join(' '); if (f.toLowerCase() !== awalan) frasa.set(f.toLowerCase(), f); }
    });
    const ringkas = [...frasa.values()].map(f => ({ f, n: semua.filter(p => S.matchProduct(p, S.tokens(f))).length })).filter(x => x.n > 1 && x.n < semua.length).sort((a, b) => b.n - a.n).slice(0, 4);
    return ringkas.map(x => baris(x.f, letak(x.f, kata), x.n + ' barang')).concat(cocok.slice(0, MAKS - ringkas.length).map(x => baris(x.p.nama, x.h, ketBarang(x.p))));
  }
  /* Kotak masih kosong: barang yang paling sering ada di nota 90 hari terakhir. */
  function laris(semua) {
    const sejak = Date.now() - 90 * 864e5, n = new Map(), ada = new Map(semua.map(p => [p.id, p]));
    (S.db.get().tx || []).forEach(x => { if (!x.batal && x.t >= sejak) x.items.forEach(l => { if (ada.has(l[0])) n.set(l[0], (n.get(l[0]) || 0) + 1); }); });
    return [...n].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id]) => baris(ada.get(id).nama, null, ketBarang(ada.get(id))));
  }
  function isi() {
    if (!inp) return;
    const t = rapat(inp.value), semua = inp.srbSaran.semua(), daftar = t ? saran(semua, t) : laris(semua);
    panel.innerHTML = (!t && daftar.length ? '<p class="lc-judul">Sering dibeli</p>' : '') + (daftar.join('') || '<p class="lc-kosong">' + (t ? 'Tidak ada barang yang cocok dengan \u201c' + S.esc(t) + '\u201d.' : 'Ketik nama atau kode barang.') + '</p>');
    panel.scrollTop = 0; cari.disabled = !t;
  }
  /* Tinggi daftar mengikuti layar yang tersisa di atas papan ketik. */
  const ukur = () => { const v = window.visualViewport; root.style.setProperty('--lc-atas', (v ? Math.max(0, v.offsetTop) : 0) + 'px'); root.style.setProperty('--lc-tinggi', (v ? v.height : innerHeight) + 'px'); };
  function buka(i) {
    if (inp || !mq.matches || !i.srbSaran) return;
    inp = i; awal = i.value; gulir = scrollY; ukur();
    i.parentElement.prepend(balik); i.parentElement.append(cari); document.body.append(panel);
    i.setAttribute('enterkeyhint', 'search'); document.body.setAttribute('data-mencari', ''); isi();
  }
  function tutup() {
    if (!inp) return; const i = inp; inp = null;
    document.body.removeAttribute('data-mencari'); balik.remove(); cari.remove(); panel.remove(); i.blur(); scrollTo(0, gulir);
  }
  const tulis = v => { if (inp.value === v) return; inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); };
  const hasil = () => { const i = inp; if (!i || !i.value.trim()) return; tutup(); i.srbSaran.buka(); };
  const batal = () => { const i = inp; if (!i) return; const ubah = i.value !== awal; tulis(awal); tutup(); if (ubah && awal.trim()) i.srbSaran.buka(); };
  S.layarCari = { terbuka: () => !!inp, tutup };
  document.addEventListener('focusin', e => { if (e.target && e.target.srbSaran) buka(e.target); }, true);
  document.addEventListener('input', e => { if (inp && e.target === inp) isi(); });
  document.addEventListener('keydown', e => { if (inp && e.key === 'Escape' && !document.querySelector('.overlay')) { e.preventDefault(); e.stopPropagation(); batal(); } }, true);
  balik.addEventListener('click', batal); cari.addEventListener('click', hasil);
  panel.addEventListener('mousedown', e => { if (e.target.closest('.lc-baris')) e.preventDefault(); });
  panel.addEventListener('click', e => { const b = e.target.closest('.lc-baris'); if (b && inp) { tulis(b.dataset.teks); hasil(); } });
  /* Menggeser daftar menutup papan ketik supaya lebih banyak saran terlihat. */
  panel.addEventListener('touchmove', () => { if (inp && document.activeElement === inp) inp.blur(); }, { passive: true });
  if (window.visualViewport) ['resize', 'scroll'].forEach(n => visualViewport.addEventListener(n, () => { if (inp) ukur(); }));
  mq.addEventListener('change', () => { if (!mq.matches) tutup(); });
})();
