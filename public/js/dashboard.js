/* TB SRB - dashboard.js : halaman Ringkasan (owner) */
(function () {
  'use strict';
  if (!SRB.ok) return;
  const $ = id => document.getElementById(id);
  $('lokasi-note').innerHTML = SRB.icon('pin', 15) + ' <b>' + SRB.esc(SRB.settings().toko.gudang) + '</b> · Data tersimpan di database server. Perubahan perangkat lain ditandai untuk dimuat ulang.';
  /* Kartu hover "Stok Masuk / Terjual Hari Ini": rincian barang */
  $('k-io').closest('.kpi').dataset.hc = 'io';
  SRB.hc.register('io', () => {
    const t0 = SRB.startOfDay(Date.now()), db = SRB.db.get(), inn = new Map(), out = new Map();
    db.masuk.filter(m => !m.batal && m.t >= t0).forEach(m => inn.set(m.pid, (inn.get(m.pid) || 0) + m.qty));
    db.tx.filter(x => !x.batal && x.t >= t0).forEach(x => x.items.forEach(l => out.set(l[0], (out.get(l[0]) || 0) + l[1])));
    const list = (m, sign, cls) => {
      const a = [...m.entries()].sort((x, y) => y[1] - x[1]); if (!a.length) return '<div class="hc-s">Belum ada hari ini.</div>';
      return a.slice(0, 5).map(e => { const p = SRB.P(e[0]); return '<div class="hc-r"><span class="hc-n">' + SRB.esc(p ? p.nama : e[0]) + '</span><b class="num ' + cls + '">' + sign + SRB.num(e[1]) + ' ' + SRB.esc(p ? p.satuan : '') + '</b></div>'; }).join('') + (a.length > 5 ? '<div class="hc-s">+' + (a.length - 5) + ' barang lainnya</div>' : '');
    };
    return '<div class="hc-h" style="margin-top:0">▲ Stok masuk (' + inn.size + ' barang)</div>' + list(inn, '+', 'up') + '<div class="hc-h">▼ Terjual (' + out.size + ' barang)</div>' + list(out, '−', 'down');
  }, { delay: 200 });

  $('btn-restok').addEventListener('click', () => SRB.restokDialog());

  /* Pengingat cadangan (data hanya tersimpan di browser ini) */
  function renderBackup() {
    // Pengingat cadangan dimatikan atas permintaan pemilik; unduh cadangan tetap ada di Pengaturan.
    $('backup-note').classList.add('hide'); return;
    const box = $('backup-note'), last = SRB.settings().lastBackup, days = last ? Math.floor((Date.now() - last) / 864e5) : null;
    let skip = false; try { skip = sessionStorage.getItem('srb.bk.skip') === '1'; } catch (e) { /* abaikan */ }
    if (skip || (last && days < 7)) { box.classList.add('hide'); return; }
    box.classList.remove('hide');
    box.innerHTML = '<span><b>' + (last ? 'Cadangan terakhir ' + days + ' hari lalu.' : 'Data belum pernah dicadangkan.') + '</b> Data toko tersimpan di server; unduh salinan JSON ke lokasi terpisah untuk cadangan.</span><span style="display:flex;gap:8px;margin-left:auto"><button class="btn sm primary" id="bk-now" type="button">Unduh cadangan sekarang</button><button class="btn sm ghost" id="bk-later" type="button">Nanti</button></span>';
    box.style.display = 'flex'; box.style.alignItems = 'center'; box.style.gap = '12px'; box.style.flexWrap = 'wrap';
    $('bk-now').addEventListener('click', () => { SRB.backupNow(); SRB.toast('Cadangan diunduh', 'ok'); });
    $('bk-later').addEventListener('click', () => { try { sessionStorage.setItem('srb.bk.skip', '1'); } catch (e) { /* abaikan */ } box.classList.add('hide'); });
  }

  const pct = (a, b) => b > 0 ? ((a - b) / b * 100) : null;
  const delta = (v, txt) => v == null ? '' : '<span class="' + (v >= 0 ? 'up' : 'down') + '">' + (v >= 0 ? '▲ ' : '▼ ') + Math.abs(v).toFixed(1).replace('.', ',') + '%</span> ' + txt;
  const rank = (el, list, max, first) => { el.classList.toggle('go', !!first); el.innerHTML = list.map((c, i) => '<div class="rank-i"><span>' + SRB.esc(c.kategori) + '</span><div class="bar"><i style="--i:' + i + ';width:' + (max ? c.nota / max * 100 : 0) + '%"></i></div><b class="num r">' + SRB.num(c.nota) + ' nota</b></div>').join('') || '<div class="mut">Belum ada data</div>'; };

  let first = true; // animasi 'tumbuh' & hitung-naik penuh hanya saat halaman pertama dibuka
  function render() {
    const current = SRB.db.get();
    const pending = SRB.pendingPayments().length;
    const late = current.tx.filter(x => x.metode === 'BON' && SRB.bonStatus(x) === 'TERLAMBAT').length;
    const empty = current.products.filter(p => p.aktif !== false && p.stok <= 0).length;
    $('attention-list').innerHTML = [
      ['riwayat.html?status=pending', pending, 'Pembayaran belum dikonfirmasi', 'Periksa dana masuk dan konfirmasi nota'],
      ['bon.html', late, 'BON lewat jatuh tempo', 'Buka daftar BON dan periksa tagihan'],
      ['produk.html?f=habis', empty, 'Barang habis', 'Periksa stok dan siapkan belanja ulang']
    ].map(([href, count, title, help]) => '<a class="attention-item" href="' + href + '"><b>' + count + '</b><strong>' + title + '</strong><span>' + help + '</span></a>').join('');
    const now = Date.now(), t0 = SRB.startOfDay(now), y0 = SRB.addDays(t0, -1), m0 = SRB.startOfMonth(now), pm0 = SRB.addMonths(m0, -1);
    const today = SRB.sumTx(SRB.txBetween(t0, now + 1)), yest = SRB.sumTx(SRB.txBetween(y0, t0));
    SRB.countUp($('k-today'), today.omzet, SRB.rp);
    $('k-today-s').innerHTML = today.n + ' nota · kemarin sehari penuh ' + SRB.rp(yest.omzet) + ' (' + yest.n + ' nota)';
    const mon = SRB.sumTx(SRB.txBetween(m0, now + 1)), pmon = SRB.sumTx(SRB.txBetween(pm0, m0));
    SRB.countUp($('k-month'), mon.omzet, SRB.rp);
    $('k-month-s').innerHTML = mon.n + ' nota · ' + SRB.BLN_PANJANG[new Date(now).getMonth()] + (pmon.omzet ? ' · bulan lalu ' + SRB.rp(pmon.omzet) : '');
    const db = SRB.db.get(), masukHari = db.masuk.filter(m => !m.batal && m.t >= t0), keluarHari = db.tx.filter(x => !x.batal && x.t >= t0);
    const keluarQty = keluarHari.reduce((a, x) => a + x.items.length, 0);
    $('k-io').innerHTML = '<div><span class="up">Masuk</span> ' + masukHari.length + ' jenis</div><div><span class="dn">Terjual</span> ' + keluarQty + ' jenis</div>';
    $('k-io-s').textContent = today.n + ' nota dihitung' + (keluarHari.length > today.n ? ' · ' + (keluarHari.length - today.n) + ' menunggu konfirmasi' : '');
    const low = SRB.lowStock(), habis = low.filter(p => p.stok <= 0).length;
    SRB.countUp($('k-low'), low.length, n => n + ' barang', 500);
    $('k-low-s').textContent = habis ? habis + ' habis total · ' + (low.length - habis) + ' menipis' : 'Di bawah batas minimum stok';

    const s = SRB.series('harian', 14);
    SRB.barChart($('chart'), s.map(b => ({ label: b.label, value: b.omzet, sub: b.sub, n: b.n, laba: b.laba })), { last: true, animate: first });
    const cs = SRB.categoryStats(SRB.addDays(t0, -29), now + 1), max = cs[0] ? cs[0].nota : 1;
    rank($('top-cat'), cs.slice(0, 5), max, first); rank($('slow-cat'), cs.slice(-5).reverse(), max, first);
    $('recent').innerHTML = db.tx.filter(x => !x.batal).slice(-8).reverse().map(x => '<tr><td class="nowrap"><b class="hc-link" data-hc="nota" data-no="' + SRB.esc(x.no) + '">' + SRB.esc(x.no) + '</b></td><td class="nowrap">' + SRB.fmtDT(x.t) + '</td><td>' + SRB.esc(x.pelanggan) + '</td><td class="r num">' + SRB.rp(x.total) + '</td></tr>').join('') || '<tr><td colspan="4" class="empty">Belum ada transaksi</td></tr>';
    $('lowlist').innerHTML = low.slice(0, 8).map(p => '<tr><td><div class="pcell"><img class="thumb" src="' + SRB.img(p) + '" alt=""><div><b>' + SRB.esc(p.nama) + '</b><small>' + SRB.esc(p.rak) + '</small></div></div></td><td class="r num"><b>' + SRB.num(p.stok) + '</b> ' + SRB.esc(p.satuan) + '</td><td class="r num">' + p.min + '</td><td>' + SRB.stockBadge(p) + '</td></tr>').join('') || '<tr><td colspan="4" class="empty">Semua stok aman ' + SRB.icon('check', 16) + '</td></tr>';
  }
  window.addEventListener('srb:update', () => { render(); renderBackup(); });
  render(); renderBackup(); first = false;
})();

/* ===== dashboard-easy.js ===== */
/* Dijalankan setelah semua skrip halaman dimuat (urutan sama seperti saat masih berkas terpisah). */
document.addEventListener('DOMContentLoaded', () => {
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
});
