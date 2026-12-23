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
    $('sumrow').innerHTML = [['Total penjualan', SRB.rp(tot.omzet)], ['Untung kotor', SRB.rp(tot.laba)], ['Jumlah nota', SRB.num(tot.n)], ['Rata-rata per nota', SRB.rp(tot.n ? tot.omzet / tot.n : 0)]].map(x => '<div><div class="sm-t mut">' + x[0] + '</div><b style="font-size:20px" class="num">' + x[1] + '</b></div>').join('');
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
    labelRows($('rows'));
  }
  const bar = (c, max) => '<a class="rank-i" href="produk.html?q=' + encodeURIComponent(c.kategori) + '" title="Lihat barang kategori ' + SRB.esc(c.kategori) + '"><span class="rk-n">' + SRB.catIcon(c.kategori) + SRB.esc(c.kategori) + '</span><div class="bar"><i style="width:' + (max ? c.nota / max * 100 : 0) + '%"></i></div><b class="num r">' + SRB.num(c.nota) + '</b></a>';
  function renderKat() {
    const d = +$('krange').value, now = Date.now(), from = d ? SRB.addDays(SRB.startOfDay(now), -(d - 1)) : 0, cs = SRB.categoryStats(from, now + 1), max = cs[0] ? cs[0].nota : 0, total = cs.reduce((a, c) => a + c.omzet, 0);
    $('top-cat').classList.add('go'); $('slow-cat').classList.add('go');
    $('top-cat').innerHTML = cs.slice(0, 5).map(c => bar(c, max)).join(''); $('slow-cat').innerHTML = cs.slice(-5).reverse().map(c => bar(c, max)).join('');
    $('cat-rows').innerHTML = cs.map((c, i) => '<tr><td>' + (i + 1) + '</td><td><b>' + SRB.esc(c.kategori) + '</b></td><td class="r num">' + SRB.num(c.nota) + '</td><td class="r num">' + SRB.num(c.baris) + '</td><td class="r num">' + SRB.rp(c.omzet) + '</td><td class="r num">' + (total ? (c.omzet / total * 100).toFixed(1).replace('.', ',') : 0) + '%</td></tr>').join('');
    labelRows($('cat-rows'));
    const ps = SRB.productStats(from, now + 1), nm = s => '<div class="pcell"><img class="thumb" src="' + SRB.img(s.p) + '" alt=""><div><b>' + SRB.esc(s.p.nama) + '</b><small>' + SRB.esc(s.p.kategori) + '</small></div></a>';
    $('top-p').innerHTML = ps.slice(0, 10).map(s => '<tr><td>' + nm(s) + '</td><td class="r num">' + SRB.num(s.nota) + '</td><td class="r num">' + SRB.num(s.qty) + ' ' + SRB.esc(s.p.satuan) + '</td></tr>').join('');
    $('slow-p').innerHTML = ps.slice(-10).reverse().map(s => '<tr><td>' + nm(s) + '</td><td class="r num">' + SRB.num(s.nota) + '</td><td class="r num">' + SRB.num(s.p.stok) + ' ' + SRB.esc(s.p.satuan) + '</td></tr>').join('');
  }
  window.addEventListener('srb:update', () => { render(); renderKat(); });
  fillOpts(); render(); renderKat();
})();
