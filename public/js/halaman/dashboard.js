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
    db.tx.filter(x => !x.batal && x.t >= t0).forEach(x => x.items.forEach(l => out.set(l[0], (out.get(l[0]) || 0) + SRB.lineBase(l))));
    const list = (m, sign, cls) => {
      const a = [...m.entries()].sort((x, y) => y[1] - x[1]); if (!a.length) return '<div class="hc-s">Belum ada hari ini.</div>';
      return a.slice(0, 5).map(e => { const p = SRB.P(e[0]); return '<div class="hc-r"><span class="hc-n">' + SRB.esc(p ? p.nama : e[0]) + '</span><b class="num ' + cls + '">' + sign + SRB.num(e[1]) + ' ' + SRB.esc(p ? p.satuan : '') + '</b></div>'; }).join('') + (a.length > 5 ? '<div class="hc-s">+' + (a.length - 5) + ' barang lainnya</div>' : '');
    };
    return '<div class="hc-h" style="margin-top:0">▲ Stok masuk (' + inn.size + ' barang)</div>' + list(inn, '+', 'up') + '<div class="hc-h">▼ Terjual (' + out.size + ' barang)</div>' + list(out, '−', 'down');
  }, { delay: 200 });

  /* Kartu ringkasan bisa diklik: langsung ke daftar yang menjadi sumber angkanya */
  [['k-today', 'riwayat.html?periode=hari', 'Buka nota penjualan hari ini'], ['k-month', 'riwayat.html?periode=bulan', 'Buka nota penjualan bulan ini'],
   ['k-io', 'laporan.html#beli', 'Buka laporan pembelian barang'], ['k-low', 'produk.html?f=perlu', 'Buka daftar barang menipis dan habis']].forEach(([id, href, label]) => {
    const card = $(id).closest('.kpi'); card.classList.add('kpi-link'); card.tabIndex = 0; card.setAttribute('role', 'link'); card.setAttribute('aria-label', label);
    const go = () => { location.href = href; };
    card.addEventListener('click', e => { if (!e.target.closest('.info')) go(); });
    card.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === card) { e.preventDefault(); go(); } });
  });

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
  const rank = (el, list, max, first) => { el.classList.toggle('go', !!first); el.innerHTML = list.map((c, i) => '<a class="rank-i" href="produk.html?q=' + encodeURIComponent(c.kategori) + '" title="Lihat barang kategori ' + SRB.esc(c.kategori) + '"><span class="rk-n">' + SRB.catIcon(c.kategori) + SRB.esc(c.kategori) + '</span><div class="bar"><i style="--i:' + i + ';width:' + (max ? c.nota / max * 100 : 0) + '%"></i></div><b class="num r">' + SRB.num(c.nota) + ' nota</b></a>').join('') || '<div class="mut">Belum ada data</div>'; };

  const chartSel = $('chart-days'); try { const v = localStorage.getItem('srb-chart-days-v2'); if (v && chartSel.querySelector('option[value="' + v + '"]')) chartSel.value = v; } catch (e) {}
  chartSel.addEventListener('change', () => { try { localStorage.setItem('srb-chart-days-v2', chartSel.value); } catch (e) {} first = false; render(); });
  const catSel = $('cat-days'); try { const v = localStorage.getItem('srb-cat-days'); if (v && catSel.querySelector('option[value="' + v + '"]')) catSel.value = v; } catch (e) {}
  catSel.addEventListener('change', () => { try { localStorage.setItem('srb-cat-days', catSel.value); } catch (e) {} first = false; render(); });
  /* Grafik mengisi tinggi kartu: bila kartu kategori di sebelahnya lebih tinggi, grafik dibuat lebih tinggi agar tidak ada ruang kosong. */
  let lastSeries = null, fitting = false;
  function fitChart(s) {
    if (s) lastSeries = s; if (!lastSeries || fitting) return; fitting = true;
    const el = $('chart'), card = el.closest('.card'), side = $('top-cat').closest('.card');
    const mk = h => SRB.barChart(el, lastSeries.map(b => ({ label: b.label, short: b.short, line2: b.line2, href: b.href, value: b.omzet, sub: b.sub, n: b.n, laba: b.laba })), { last: true, animate: false, h });
    const sideBySide = Math.abs(card.getBoundingClientRect().top - side.getBoundingClientRect().top) < 4;
    if (sideBySide) {
      mk(240);
      const want = Math.max(side.getBoundingClientRect().height, card.parentElement.getBoundingClientRect().height);
      const head = card.querySelector('.card-h'), cs = getComputedStyle(el), w = el.clientWidth || 720;
      const stats = $('chart-stats'), pad = (head ? head.getBoundingClientRect().height : 0) + (stats ? stats.getBoundingClientRect().height : 0) + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + 4;
      const h = Math.max(240, Math.min(900, Math.round(want - pad)));
      if (h > 240) mk(h);
    } else mk(240);
    fitting = false;
  }
  SRB.fitChart = () => fitChart();
  window.addEventListener('resize', () => fitChart());
  /* Sidebar dibuka/ditutup mengubah lebar kartu tanpa event resize: gambar ulang grafik bila lebar berubah. */
  (() => { const host = $('chart').closest('.card'); if (!host || !window.ResizeObserver) return; let lw = 0, t = 0; new ResizeObserver(() => { const w = Math.round(host.getBoundingClientRect().width); if (w === lw) return; lw = w; clearTimeout(t); t = setTimeout(() => fitChart(), 60); }).observe(host); })();
  let first = true; // animasi 'tumbuh' & hitung-naik penuh hanya saat halaman pertama dibuka
  function render() {
    const current = SRB.db.get();
    const pending = SRB.pendingPayments().length;
    const late = current.tx.filter(x => x.metode === 'BON' && SRB.bonStatus(x) === 'TERLAMBAT').length;
    const empty = current.products.filter(p => p.aktif !== false && p.stok <= 0).length;
    $('attention-list').innerHTML = [
      ['riwayat.html?status=pending', pending, 'Pembayaran', 'Pembayaran belum dikonfirmasi', 'biru'],
      ['laporan.html#keuangan', late, 'BON telat', 'BON lewat jatuh tempo', 'kuning'],
      ['produk.html?f=habis', empty, 'Barang habis', 'Barang habis', 'merah']
    ].map(([href, count, title, help, warna]) => '<a class="cek cek-' + (count ? warna : 'aman') + '" href="' + href + '" title="' + help + '" aria-label="' + help + ': ' + count + '"><b>' + count + '</b><span>' + title + '</span></a>').join('');
    const now = Date.now(), t0 = SRB.startOfDay(now), y0 = SRB.addDays(t0, -1), m0 = SRB.startOfMonth(now), pm0 = SRB.addMonths(m0, -1);
    const today = SRB.sumTx(SRB.txBetween(t0, now + 1)), yest = SRB.sumTx(SRB.txBetween(y0, t0));
    SRB.countUp($('k-today'), today.omzet, SRB.rp);
    $('k-today-s').innerHTML = today.n + ' nota · kemarin ' + SRB.rp(yest.omzet) + ' (' + yest.n + ' nota)';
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

    const chartDays = +(chartSel && chartSel.value) || 30; $('chart-title').textContent = 'Penjualan ' + chartDays + ' Hari Terakhir'; const s = SRB.series('harian', chartDays);
    { const tot = s.reduce((x, b) => x + b.omzet, 0), nota = s.reduce((x, b) => x + b.n, 0), aktif = s.filter(b => b.n > 0).length, best = s.reduce((m, b) => b.omzet > m.omzet ? b : m, s[0] || { omzet: 0, sub: '-' });
      const it = (k, v, sub) => '<div><span>' + k + '</span><b>' + v + '</b><small>' + sub + '</small></div>';
      $('chart-stats').innerHTML = it('Total penjualan', SRB.rp(tot), nota + ' nota') + it('Rata-rata per hari', SRB.rp(chartDays ? Math.round(tot / chartDays) : 0), aktif + ' hari ada penjualan') + it('Hari terbaik', best && best.omzet ? SRB.rp(best.omzet) : '-', best && best.omzet ? SRB.esc(best.sub) : 'Belum ada') + it('Rata-rata per nota', SRB.rp(nota ? Math.round(tot / nota) : 0), 'dari ' + nota + ' nota'); }
    SRB.barChart($('chart'), s.map(b => ({ label: b.label, short: b.short, line2: b.line2, href: b.href, value: b.omzet, sub: b.sub, n: b.n, laba: b.laba })), { last: true, animate: first });
    const catDays = +(catSel && catSel.value) || 30, cs = SRB.categoryStats(SRB.addDays(t0, -(catDays - 1)), now + 1), max = cs[0] ? cs[0].nota : 1;
    rank($('top-cat'), cs.slice(0, 5), max, first); rank($('slow-cat'), cs.slice(-5).reverse(), max, first);
    fitChart(s);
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
  // Owner hanya memantau: setiap kartu membuka halaman pantauan (laporan, riwayat, daftar barang, persetujuan).
  const ic = d => '<span class="ic"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg></span>';
  const C = [
    { h: 'laporan.html#keuangan', t: 'Laporan Keuangan', d: 'Laba rugi, kas, dan tagihan BON', i: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>', c: 'green' },
    { h: 'laporan.html', t: 'Laporan Penjualan', d: 'Grafik dan barang terlaris', i: '<rect x="4" y="10" width="4" height="10"/><rect x="10" y="5" width="4" height="15"/><rect x="16" y="13" width="4" height="7"/>', c: 'blue' },
    { h: 'laporan.html#beli', t: 'Laporan Pembelian', d: 'Barang masuk dari supplier', i: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>', c: 'amber' },
    { h: 'riwayat.html', t: 'Riwayat Nota', d: 'Pantau semua nota', i: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>', c: 'violet' },
    { h: 'produk.html', t: 'Daftar Barang', d: 'Pantau harga dan stok', i: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>', c: 'green' },
    { h: 'izin.html', t: 'Persetujuan Harga', d: 'Harga tawar disetujui Kepala Toko', i: '<polyline points="20 6 9 17 4 12"/>', c: 'rose' }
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
  const botC = document.createElement('div'); botC.className = 'dash-bottom';
  lay.append(mainC, sideC, botC);
  const homes = new Map();
  const park = el => { if (!homes.has(el)) { const m = document.createComment('dash-home'); el.before(m); homes.set(el, m); } return el; };
  const mq = matchMedia('(min-width: 1100px)');
  const apply = () => {
    if (mq.matches && !lay.isConnected) {
      const kpi = pc.querySelector('.grid.g4'), mains = [kpi, pc.querySelector('.grid.g-2-1')].filter(Boolean), bots = [pc.querySelector('.grid.g2')].filter(Boolean), sides = [att, sec].filter(Boolean);
      if (kpi) kpi.classList.add('dash-kpi');
      (att || sec).before(lay);
      mainC.append(...mains.map(park)); sideC.append(...sides.map(park)); botC.append(...bots.map(park)); setTimeout(() => SRB.fitChart && SRB.fitChart(), 0); requestAnimationFrame(() => SRB.fitChart && SRB.fitChart());
    } else if (!mq.matches && lay.isConnected) {
      homes.forEach((m, el) => m.replaceWith(el)); homes.clear(); lay.remove(); setTimeout(() => SRB.fitChart && SRB.fitChart(), 0);
    }
  };
  mq.addEventListener('change', apply); apply();
})(window.SRB);
});
