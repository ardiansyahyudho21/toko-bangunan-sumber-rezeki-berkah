/* TB SRB - izin.js : persetujuan dari kasir (harga tawar, potongan nota, izin BON).
   Kepala Toko menyetujui / menolak; owner hanya melihat riwayatnya. Riwayat bisa disaring per hari, minggu, bulan, tahun. */
(function () {
  'use strict';
  if (!SRB.ok) return;
  const $ = id => document.getElementById(id), kepala = SRB.isKepala();
  const BL = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const ST = { menunggu: ['amber', 'Menunggu'], disetujui: ['green', 'Disetujui'], terpakai: ['blue', 'Disetujui · dipakai di nota'], ditolak: ['red', 'Ditolak'], batal: ['gray', 'Dibatalkan kasir'] };
  const nama = un => { const u = SRB.db.get().users.find(x => x.username === un); return u ? u.nama : un || '-'; };
  const pct = z => (Math.round(z.diskon / z.sub * 1000) / 10).toString().replace('.', ',');
  const what = z => z.jenis === 'bon' ? '<a href="pelanggan.html?q=' + encodeURIComponent(z.nama) + '"><b>Izin BON · ' + SRB.esc(z.nama) + '</b></a><small class="mut" style="display:block">kategori ' + SRB.esc(z.kat) + ' · skor ' + SRB.num(z.skor) + (z.owed ? ' · BON berjalan ' + SRB.rp(z.owed) : '') + '</small>'
    : z.jenis === 'diskon' ? '<b>Potongan nota</b><small class="mut" style="display:block">belanja ' + SRB.rp(z.sub) + '</small>'
    : '<a href="produk.html?q=' + encodeURIComponent(z.sku || z.nama) + '"><b>' + SRB.esc(z.nama) + '</b></a><small class="mut" style="display:block">' + SRB.esc(z.sku || '') + ' · per ' + SRB.esc(z.unit) + (z.qty ? ' · ' + SRB.num(z.qty) + ' ' + SRB.esc(z.unit) : '') + '</small>';
  const normal = z => z.jenis === 'diskon' ? SRB.rp(z.sub) : z.jenis === 'bon' ? '-' : SRB.rp(z.normal);
  const minta = z => z.jenis === 'diskon' ? '−' + SRB.rp(z.diskon) : z.jenis === 'bon' ? 'Boleh BON 1 kali' : SRB.rp(z.harga);
  $('iz-help').innerHTML = kepala
    ? 'Kasir boleh menawar harga, memberi potongan, atau meminta izin BON untuk pelanggan yang riwayat bayarnya jelek, tetapi nota baru bisa disimpan setelah Anda <b>Setujui</b>. Permintaan baru juga muncul di pojok layar pada semua halaman Anda.'
    : 'Persetujuan dari kasir dilakukan oleh <b>Kepala Toko</b>. Halaman ini untuk memantau siapa meminta dan siapa yang menyetujui.';

  /* ---- periode ---- */
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  let mode = 'd';
  const years = () => { const l = SRB.izinList(), now = new Date().getFullYear(), min = l.length ? Math.min(...l.map(z => new Date(z.t).getFullYear())) : now; const ys = []; for (let y = now; y >= min; y--) ys.push(y); return ys; };
  const buildPick = () => {
    const now = new Date(), yo = years().map(y => '<option>' + y + '</option>').join('');
    $('iz-pick').innerHTML = mode === 'd' ? '<label class="f">Pilih tanggal<input type="date" id="iz-d" value="' + ymd(now) + '" max="' + ymd(now) + '"></label>'
      : mode === 'w' ? '<label class="f">Pilih tanggal dalam minggu itu<input type="date" id="iz-d" value="' + ymd(now) + '" max="' + ymd(now) + '"></label>'
      : mode === 'm' ? '<label class="f">Bulan<select id="iz-m">' + BL.map((b, i) => '<option value="' + i + '"' + (i === now.getMonth() ? ' selected' : '') + '>' + b + '</option>').join('') + '</select></label><label class="f">Tahun<select id="iz-y">' + yo + '</select></label>'
      : '<label class="f">Tahun<select id="iz-y">' + yo + '</select></label>';
    $('iz-pick').querySelectorAll('input,select').forEach(i => i.addEventListener('change', render));
  };
  const range = () => {
    if (mode === 'd' || mode === 'w') {
      const v = ($('iz-d') && $('iz-d').value || ymd(new Date())).split('-').map(Number), d0 = new Date(v[0], v[1] - 1, v[2]);
      if (mode === 'd') return [d0.getTime(), new Date(v[0], v[1] - 1, v[2] + 1).getTime(), 'Tanggal ' + v[2] + ' ' + BL[v[1] - 1] + ' ' + v[0]];
      const dow = (d0.getDay() + 6) % 7, a = new Date(v[0], v[1] - 1, v[2] - dow), b = new Date(v[0], v[1] - 1, v[2] - dow + 7), e = new Date(b.getTime() - 864e5);
      return [a.getTime(), b.getTime(), 'Minggu ' + a.getDate() + ' ' + BL[a.getMonth()] + ' – ' + e.getDate() + ' ' + BL[e.getMonth()] + ' ' + e.getFullYear()];
    }
    const y = Number($('iz-y').value);
    if (mode === 'm') { const m = Number($('iz-m').value); return [new Date(y, m, 1).getTime(), new Date(y, m + 1, 1).getTime(), BL[m] + ' ' + y]; }
    return [new Date(y, 0, 1).getTime(), new Date(y + 1, 0, 1).getTime(), 'Tahun ' + y];
  };
  const tile = (l, n, sub, cls) => '<div class="ops-stat ' + (cls || '') + '"><span>' + l + '</span><b>' + n + '</b><small>' + sub + '</small></div>';

  function render() {
    const all = SRB.izinList().slice().sort((a, b) => b.t - a.t), wait = all.filter(z => z.status === 'menunggu');
    $('iz-n').textContent = wait.length + ' permintaan';
    $('iz-pending').innerHTML = wait.length ? '<div class="izin-grid">' + wait.map(z => '<div class="izin-item"><div class="izin-who">' + SRB.esc(z.kasirNama || nama(z.kasir)) + ' · ' + SRB.fmtDT(z.t) + '</div>' + what(z) +
      (z.jenis === 'diskon' ? '<div class="izin-harga">Potongan <b>' + SRB.rp(z.diskon) + '</b> (' + pct(z) + '%)</div>' : z.jenis === 'bon' ? '<div class="izin-harga">Pelanggan riwayat bayar jelek minta <b>BON 1 kali</b></div>' : '<div class="izin-harga"><s>' + SRB.rp(z.normal) + '</s> → <b>' + SRB.rp(z.harga) + '</b> <span class="badge red">−' + SRB.rp(z.normal - z.harga) + '</span></div>') +
      (z.alasan ? '<div class="izin-alasan">“' + SRB.esc(z.alasan) + '”</div>' : '') +
      (kepala ? '<div class="izin-act"><button type="button" class="btn sm danger" data-izin="' + SRB.esc(z.id) + '" data-act="no">Tolak</button><button type="button" class="btn sm green" data-izin="' + SRB.esc(z.id) + '" data-act="ok">Setujui</button></div>' : '') + '</div>').join('') + '</div>'
      : '<p class="empty">Tidak ada permintaan yang menunggu.</p>';
    const [a, b, lbl] = range(), f = $('iz-f').value, j = $('iz-j').value;
    const inRange = all.filter(z => z.status !== 'menunggu' && z.t >= a && z.t < b), rows = inRange.filter(z => (!f || z.status === f) && (!j || z.jenis === j));
    const ok = inRange.filter(z => z.status === 'disetujui' || z.status === 'terpakai').length, no = inRange.filter(z => z.status === 'ditolak').length;
    $('iz-stats').innerHTML = tile('Permintaan', SRB.num(inRange.length), 'pada periode ini') + tile('Disetujui', SRB.num(ok), 'oleh Kepala Toko', 'in') + tile('Ditolak', SRB.num(no), 'oleh Kepala Toko', 'out') + tile('Dipakai di nota', SRB.num(inRange.filter(z => z.status === 'terpakai').length), 'sudah jadi transaksi', 'on');
    $('iz-title').textContent = 'Riwayat ' + lbl + ' (' + rows.length + ')';
    $('iz-rows').innerHTML = rows.map(z => { const s = ST[z.status] || ['gray', z.status]; return '<tr><td class="nowrap">' + SRB.fmtDT(z.t) + '</td><td>' + SRB.esc(z.kasirNama || nama(z.kasir)) + '</td><td>' + what(z) + '</td><td class="r num">' + normal(z) + '</td><td class="r num"><b>' + minta(z) + '</b></td><td><span class="badge ' + s[0] + '">' + s[1] + '</span></td><td>' + (z.oleh ? SRB.esc(nama(z.oleh)) + '<small class="mut" style="display:block">' + SRB.fmtDT(z.tPutus) + '</small>' : '-') + '</td><td>' + (z.nota ? '<a class="hc-link" href="riwayat.html?q=' + encodeURIComponent(z.nota) + '">' + SRB.esc(z.nota) + '</a>' : '-') + '</td></tr>'; }).join('') || '<tr><td colspan="8" class="empty">Tidak ada riwayat pada periode ini.</td></tr>';
  }
  document.querySelector('#iz-hist .rk-seg').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; mode = b.dataset.p; e.currentTarget.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); buildPick(); render(); });
  $('iz-pending').addEventListener('click', e => { const b = e.target.closest('[data-izin]'); if (!b) return; const ok = b.dataset.act === 'ok'; b.disabled = true; try { SRB.putuskanIzin(b.dataset.izin, ok); SRB.toast(ok ? 'Disetujui. Kasir bisa melanjutkan pembayaran.' : 'Ditolak. Kasir diberi tahu.', ok ? 'ok' : ''); } catch (err) { SRB.toast(err.message, 'err'); b.disabled = false; } render(); });
  $('iz-f').addEventListener('change', render); $('iz-j').addEventListener('change', render);
  window.addEventListener('srb:update', render);
  buildPick(); render();
})();
