/* TB SRB - laporan.js : penjualan harian/mingguan/bulanan/tahunan + kategori sering/jarang dibeli */
(function () {
  'use strict';
  if (!SRB.ok) return;
  const $ = id => document.getElementById(id);
  const OPSI = { harian: [[7, '7 hari terakhir'], [14, '14 hari terakhir'], [30, '30 hari terakhir'], [60, '60 hari terakhir']], mingguan: [[8, '8 minggu terakhir'], [12, '12 minggu terakhir'], [26, '26 minggu terakhir']], bulanan: [[6, '6 bulan terakhir'], [12, '12 bulan terakhir'], [21, '21 bulan terakhir']], tahunan: [[0, 'Semua tahun']] };
  const DEF = { harian: 30, mingguan: 12, bulanan: 12, tahunan: 0 };
  let periode = 'harian', cur = [];
  function fillOpts() { $('jml').innerHTML = OPSI[periode].map(o => '<option value="' + o[0] + '"' + (o[0] === DEF[periode] ? ' selected' : '') + '>' + o[1] + '</option>').join(''); $('jml').classList.toggle('hide', periode === 'tahunan'); }
  $('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; periode = b.dataset.p; document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x === b)); fillOpts(); render(); });
  $('jml').addEventListener('change', render); $('krange').addEventListener('change', renderKat);
  $('csv') && $('csv').addEventListener('click', () => SRB.csv([['Periode', 'Jumlah nota', 'Jenis barang terjual (per nota)', 'Penjualan', 'Untung kotor']].concat(cur.map(b => [b.sub, b.n, b.baris, Math.round(b.omzet), Math.round(b.laba)])), 'laporan-penjualan-' + periode + '.csv'));
  $('xlsx').addEventListener('click', () => {
    const d = +$('krange').value, now = Date.now(), from = d ? SRB.addDays(SRB.startOfDay(now), -(d - 1)) : 0, nama = periode.charAt(0).toUpperCase() + periode.slice(1);
    SRB.excel.laporan({ periode: nama, buckets: cur, label: periode === 'tahunan' ? 'Semua tahun' : $('jml').selectedOptions[0].textContent, from, to: now + 1, katLabel: $('krange').selectedOptions[0].textContent });
  });
  /* Daftar panjang dibuka bertahap di layar. Baris yang belum dibuka tetap ikut saat dicetak. */
  const terbuka = {};
  SRB.lapLagi = (wrap, kunci, isi, awal, tambah) => {
    let n = terbuka[kunci] || awal, b = wrap.nextElementSibling;
    if (!b || !b.classList.contains('lap-lagi')) { b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost lap-lagi'; b.dataset.noIcon = b.dataset.noSaveFx = ''; wrap.after(b); }
    const atur = () => { const sisa = isi.length - n; isi.forEach((e, i) => e.classList.toggle('lap-sisa', i >= n)); b.hidden = sisa <= 0; b.textContent = 'Tampilkan ' + SRB.num(Math.min(tambah, sisa)) + ' lagi (sisa ' + SRB.num(Math.max(0, sisa)) + ')'; };
    b.onclick = () => { n += tambah; terbuka[kunci] = n; atur(); }; atur();
  };
  /* Khusus layar HP: grafik batang tegak dan diagram lingkaran dari angka laporan yang sama. */
  const ringkasRp = v => v >= 1e9 ? SRB.num(Math.round(v / 1e8) / 10) + ' M' : v >= 1e6 ? SRB.num(Math.round(v / 1e5) / 10) + ' jt' : v >= 1e3 ? SRB.num(Math.round(v / 1e3)) + ' rb' : SRB.num(v);
  const batang = data => {
    const m = Math.max(1, ...data.map(x => x.omzet)), p = Math.pow(10, Math.floor(Math.log10(m / 4))), f = m / 4 / p, langkah = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p, n = Math.ceil(m / langkah), atas = n * langkah;
    let sumbu = ''; for (let i = n; i >= 0; i--) sumbu += '<i style="bottom:' + (i / n * 100) + '%"><span>' + ringkasRp(i * langkah) + '</span></i>';
    return '<div class="lap-btg"><div class="lap-sb" aria-hidden="true">' + sumbu + '</div><div class="lap-kol">' + data.map((x, i) => '<a href="' + SRB.esc(x.href || '#') + '" aria-label="' + SRB.esc(x.sub + ': ' + SRB.rp(x.omzet)) + '"' + (i === data.length - 1 ? ' class="kini"' : '') + '><b style="height:' + (x.omzet / atas * 100) + '%"></b><span>' + SRB.esc(x.short || x.label) + '</span></a>').join('') + '</div></div>';
  };
  const WARNA = ['#0a68d8', '#3f97f7', '#86bffb', '#b9d9fd', '#d9e2ee'];
  SRB.lingkar = (isi, tengah) => {
    const tot = isi.reduce((a, x) => a + x[1], 0); if (!tot) return '<p class="empty">Belum ada data pada periode ini.</p>';
    const urut = isi.filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]), d = urut.slice(0, 4), sisa = urut.slice(4).reduce((a, x) => a + x[1], 0); if (sisa) d.push(['Lainnya', sisa]);
    let dari = 0; const potong = d.map((x, i) => { const p = x[1] / tot * 100, s = '<circle cx="21" cy="21" r="15.9155" fill="none" stroke="' + WARNA[i] + '" stroke-width="6.5" stroke-dasharray="' + p + ' ' + (100 - p) + '" stroke-dashoffset="' + (25 - dari) + '"/>'; dari += p; return s; }).join('');
    return '<div class="lap-ling"><div class="lap-cin"><svg viewBox="0 0 42 42" aria-hidden="true">' + potong + '</svg><b>' + (tengah || 'Rp ' + ringkasRp(tot)) + '</b></div><ul>' + d.map((x, i) => '<li><i style="background:' + WARNA[i] + '"></i><span>' + SRB.esc(x[0]) + '</span><b>' + (x[1] / tot * 100).toFixed(x[1] / tot < .1 ? 1 : 0).replace('.', ',') + '%</b></li>').join('') + '</ul></div>';
  };
  /* Naik atau turun dibanding periode sebelumnya yang sama panjang. */
  const banding = (kini, dulu) => { if (!(dulu > 0)) return ''; const p = (kini - dulu) / dulu * 100, naik = p >= 0; return '<em class="lap-tren ' + (naik ? 'naik' : 'turun') + '" title="Dibanding periode sebelumnya">' + (naik ? '↗ ' : '↘ ') + Math.abs(p).toFixed(1).replace('.', ',') + '%</em>'; };
  const lagi = (id, awal) => SRB.lapLagi($(id).closest('.tbl-wrap'), id + periode, [...$(id).rows], awal, 10);
  function labelRows(body) {
    const table = body.closest('table');
    table.classList.add('audit-report-table');
    const labels = [...table.tHead.rows[0].cells].map(cell => cell.textContent);
    for (const row of body.rows) {
      if (row.cells.length !== labels.length) continue;
      for (const [index, cell] of [...row.cells].entries()) {
        cell.dataset.label = labels[index];
      }
    }
  }
  function render() {
    cur = SRB.series(periode, +$('jml').value || 0);
    const tot = cur.reduce((a, b) => { a.n += b.n; a.omzet += b.omzet; a.laba += b.laba; return a; }, { n: 0, omzet: 0, laba: 0 });
    const jml = +$('jml').value || 0, lalu = jml ? SRB.series(periode, jml * 2).slice(0, -jml).reduce((a, b) => { a.n += b.n; a.omzet += b.omzet; a.laba += b.laba; return a; }, { n: 0, omzet: 0, laba: 0 }) : { n: 0, omzet: 0, laba: 0 };
    $('sumrow').innerHTML = [['Total penjualan', SRB.rp(tot.omzet), banding(tot.omzet, lalu.omzet)], ['Untung kotor', SRB.rp(tot.laba), banding(tot.laba, lalu.laba)], ['Jumlah nota', SRB.num(tot.n), banding(tot.n, lalu.n)], ['Rata-rata per nota', SRB.rp(tot.n ? tot.omzet / tot.n : 0), lalu.n && tot.n ? banding(tot.omzet / tot.n, lalu.omzet / lalu.n) : '']].map(x => '<div><div class="sm-t mut">' + x[0] + '</div><b style="font-size:20px" class="num">' + x[1] + '</b>' + x[2] + '</div>').join('');
    let hp = $('chart-hp'); if (!hp) { hp = document.createElement('div'); hp.id = 'chart-hp'; $('chart').after(hp); }
    const akhir = cur.slice(-7); hp.innerHTML = '<h2>Penjualan ' + akhir.length + ' ' + ({ harian: 'hari', mingguan: 'minggu', bulanan: 'bulan', tahunan: 'tahun' })[periode] + ' terakhir</h2>' + (akhir.length ? batang(akhir) : '');
    const from = cur.length ? cur[0].start : 0, to = Date.now() + 1;
    const ret = SRB.returnTotals(from,to);
    let retBox = $('return-report'); if (!retBox) { retBox=document.createElement('div'); retBox.id='return-report'; retBox.className='note mb'; $('sumrow').after(retBox); }
    retBox.textContent='Penjualan dan grafik di atas sebelum retur. Retur pada periode: '+SRB.rp(ret.amount)+' · Penjualan barang setelah pengurang retur: '+SRB.rp(tot.omzet-ret.amount)+'. Retur dicatat pada tanggal pengembalian. Untung di atas belum dikurangi dampak retur dan biaya operasional.';
    const bon = SRB.db.get().tx.filter(x => x.metode === 'BON' && !x.batal && x.t >= from && x.t < to);
    const receipts = SRB.bonReceipts(from - 1, to);
    let info = $('bon-report'); if (!info) { info = document.createElement('div'); info.id = 'bon-report'; info.className = 'note'; $('sumrow').after(info); }
    info.textContent = 'Penjualan mencakup BON saat transaksi dibuat. Penerimaan cicilan bukan penjualan baru. BON pada periode: ' + SRB.rp(bon.reduce((a,x) => a + x.total,0)) + ' · Sisa BON nota periode ini (saat ini): ' + SRB.rp(bon.reduce((a,x) => a + SRB.bonBalance(x),0)) + ' · Uang cicilan diterima pada periode: ' + SRB.rp(receipts.reduce((a,p) => a + p.amount,0));
    SRB.barChart($('chart'), cur.map(b => ({ label: b.label, short: b.short, line2: b.line2, href: b.href, value: b.omzet, sub: b.sub, n: b.n, laba: b.laba })), { last: true });
    $('rows').innerHTML = cur.filter(b => b.n > 0).reverse().map(b => '<tr><td><b>' + SRB.esc(b.sub) + '</b></td><td class="r num">' + SRB.num(b.n) + '</td><td class="r num">' + SRB.num(b.baris) + '</td><td class="r num"><b>' + SRB.rp(b.omzet) + '</b></td><td class="r num">' + SRB.rp(b.laba) + '</td><td class="r num">' + SRB.rp(b.n ? b.omzet / b.n : 0) + '</td></tr>').join('') || '<tr><td colspan="6" class="empty">Belum ada penjualan pada periode ini.</td></tr>';
    labelRows($('rows')); lagi('rows', 7);
  }
  const bar = (c, max) => '<a class="rank-i" href="produk.html?q=' + encodeURIComponent(c.kategori) + '" title="Lihat barang kategori ' + SRB.esc(c.kategori) + '"><span class="rk-n">' + SRB.catIcon(c.kategori) + SRB.esc(c.kategori) + '</span><div class="bar"><i style="width:' + (max ? c.nota / max * 100 : 0) + '%"></i></div><b class="num r">' + SRB.num(c.nota) + '</b></a>';
  function renderKat() {
    const d = +$('krange').value, now = Date.now(), from = d ? SRB.addDays(SRB.startOfDay(now), -(d - 1)) : 0, cs = SRB.categoryStats(from, now + 1), max = cs[0] ? cs[0].nota : 0, total = cs.reduce((a, c) => a + c.omzet, 0);
    $('top-cat').classList.add('go'); $('slow-cat').classList.add('go');
    $('top-cat').innerHTML = cs.slice(0, 5).map(c => bar(c, max)).join(''); $('slow-cat').innerHTML = cs.slice(-5).reverse().map(c => bar(c, max)).join('');
    let ling = $('kat-hp'); if (!ling) { ling = document.createElement('div'); ling.id = 'kat-hp'; $('top-cat').closest('.card-b').before(ling); }
    ling.innerHTML = SRB.lingkar(cs.map(c => [c.kategori, c.omzet]));
    $('cat-rows').innerHTML = cs.map((c, i) => '<tr><td>' + (i + 1) + '</td><td><b>' + SRB.esc(c.kategori) + '</b></td><td class="r num">' + SRB.num(c.nota) + '</td><td class="r num">' + SRB.num(c.baris) + '</td><td class="r num">' + SRB.rp(c.omzet) + '</td><td class="r num">' + (total ? (c.omzet / total * 100).toFixed(1).replace('.', ',') : 0) + '%</td></tr>').join('');
    labelRows($('cat-rows'));
    const ps = SRB.productStats(from, now + 1), nm = s => '<div class="pcell"><img class="thumb" src="' + SRB.img(s.p) + '" alt=""><div><b>' + SRB.esc(s.p.nama) + '</b><small>' + SRB.esc(s.p.kategori) + '</small></div></div>';
    $('top-p').innerHTML = ps.slice(0, 10).map(s => '<tr><td>' + nm(s) + '</td><td class="r num">' + SRB.num(s.nota) + '</td><td class="r num">' + SRB.num(s.qty) + ' ' + SRB.esc(s.p.satuan) + '</td></tr>').join('');
    $('slow-p').innerHTML = ps.slice(-10).reverse().map(s => '<tr><td>' + nm(s) + '</td><td class="r num">' + SRB.num(s.nota) + '</td><td class="r num">' + SRB.num(s.p.stok) + ' ' + SRB.esc(s.p.satuan) + '</td></tr>').join('');
    lagi('top-p', 5); lagi('slow-p', 5);
  }
  window.addEventListener('srb:update', () => { render(); renderKat(); });
  fillOpts(); render(); renderKat();
})();
