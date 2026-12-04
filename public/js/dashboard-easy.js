/* TB SRB - dashboard-easy.js : menu cepat berbentuk kartu di Dashboard, gayanya sama dengan kartu di halaman lain. */
(function (S) {
  'use strict';
  if (!S || !S.ok || document.body.dataset.page !== 'index') return;
  const owner = (S.session() || {}).role !== 'kasir';
  const ic = d => '<span class="ic"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg></span>';
  const C = [
    { h: 'kasir.html', t: 'Jual barang', d: 'Buka kasir dan buat nota', i: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.6 12.4a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 2-1.6L22 7H6"/>', c: 'blue' },
    owner ? { h: 'stok.html#in', t: 'Sell In', d: 'Catat barang datang', i: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>', c: 'green' } : null,
    { h: 'produk.html', t: 'Daftar Barang', d: 'Cari barang dan stok', i: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>', c: 'violet' },
    owner ? { h: 'operasional.html', t: 'Uang Toko & Retur', d: 'Uang masuk/keluar, retur penjualan', i: '<rect x="2" y="6" width="20" height="13" rx="2"/><circle cx="12" cy="12.5" r="2.5"/><path d="M6 10h.01M18 15h.01"/>', c: 'amber' } : null,
    { h: 'riwayat.html', t: 'Riwayat Nota', d: 'Nota dan cek uang masuk', i: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>', c: 'blue' },
    { h: 'bon.html', t: 'BON', d: 'Utang pelanggan', i: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', c: 'rose' }
  ].filter(Boolean);
  const sec = document.createElement('section');
  sec.className = 'card mb dash-quick';
  sec.innerHTML = '<div class="card-h"><h2>Menu cepat</h2></div><div class="card-b"><div class="dq-grid">' + C.map(c => '<a class="dq-card dq-' + c.c + '" href="' + c.h + '">' + ic(c.i) + '<b>' + c.t + '</b><small>' + c.d + '</small></a>').join('') + '</div></div>';
  const att = document.querySelector('[aria-label="Pekerjaan yang perlu diperiksa"]');
  if (att) att.after(sec); else document.getElementById('page-content').prepend(sec);
  const old = document.querySelector('.task-grid'); if (old) old.hidden = true;

  // Layar lebar: kolom utama (angka, grafik, nota) + kolom samping (perlu diperiksa, menu cepat).
  // Setiap bagian diberi penanda supaya bisa dikembalikan ke tempat asalnya saat layar kembali sempit.
  const pc = document.getElementById('page-content');
  const lay = document.createElement('div'); lay.className = 'dash-layout';
  const mainC = document.createElement('div'); mainC.className = 'dash-main';
  const sideC = document.createElement('aside'); sideC.className = 'dash-side';
  lay.append(mainC, sideC);
  const homes = new Map();
  const park = el => { if (!homes.has(el)) { const m = document.createComment('dash-home'); el.before(m); homes.set(el, m); } return el; };
  const mq = matchMedia('(min-width: 1100px)');
  const apply = () => {
    if (mq.matches && !lay.isConnected) {
      const kpi = pc.querySelector('.grid.g4'), mains = [kpi, pc.querySelector('.grid.g-2-1'), pc.querySelector('.grid.g2')].filter(Boolean), sides = [att, sec].filter(Boolean);
      if (kpi) kpi.classList.add('dash-kpi');
      (att || sec).before(lay);
      mainC.append(...mains.map(park)); sideC.append(...sides.map(park));
    } else if (!mq.matches && lay.isConnected) {
      homes.forEach((m, el) => m.replaceWith(el)); homes.clear(); lay.remove();
    }
  };
  mq.addEventListener('change', apply); apply();
})(window.SRB);
