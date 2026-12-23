/* Daftar pelanggan: kategori skor kredit BON, tambah / ubah pelanggan beserta alamat dan HP. */
(function () {
  'use strict';
  if (!SRB.ok) return;
  const esc = SRB.esc, $ = id => document.getElementById(id);
  if (!$('pl-rows')) return;
  const badge = c => '<span class="kat kat-' + c.k + '">' + (c.baru ? 'Baru' : c.k + ' · ' + c.score) + '</span>' + (c.kesempatan ? ' <span class="badge blue" title="Owner memberi 1 kesempatan BON">Kesempatan 1x</span>' : '');
  function rows() {
    const q = $('pl-q').value.trim().toLowerCase(), f = $('pl-filter').value;
    return SRB.customers().map(c => ({ c, kr: SRB.bonCredit(c) })).filter(({ c, kr }) => (!q || (c.nama + ' ' + c.telepon + ' ' + c.alamat).toLowerCase().includes(q)) && (f === 'all' || (f === 'bon' ? !kr.baru : f === 'Baru' ? kr.baru : kr.k === f))).sort((a, b) => a.c.nama.localeCompare(b.c.nama, 'id'));
  }
  function render() {
    const all = SRB.customers().map(c => SRB.bonCredit(c)), n = k => all.filter(x => x.k === k).length;
    $('pl-summary').innerHTML = [['Total pelanggan', all.length], ['Pelanggan BON', all.filter(x => !x.baru).length], ['Kategori A / B', n('A') + n('B')], ['Kategori C', n('C')], ['Kategori D (tidak layak)', n('D')]].map(([l, v]) => '<div><div class="sm-t mut">' + l + '</div><b style="font-size:20px">' + v + '</b></div>').join('');
    const list = rows();
    $('pl-rows').innerHTML = list.map(({ c, kr }) => '<tr><td><b>' + esc(c.nama) + '</b></td><td>' + esc(c.telepon || '-') + '</td><td>' + esc(c.alamat || '-') + '</td><td>' + badge(kr) + '<br><small>' + esc(kr.label) + '</small></td><td>' + SRB.rp(kr.owed) + '</td><td><button class="btn sm" data-id="' + esc(c.id) + '">Detail / Ubah</button></td></tr>').join('') || '<tr><td colspan="6" class="empty">Belum ada pelanggan sesuai filter. Pelanggan baru otomatis masuk saat bertransaksi, atau tambahkan lewat tombol di atas.</td></tr>';
    $('pl-cards').innerHTML = list.map(({ c, kr }) => '<button type="button" class="bon-row" data-id="' + esc(c.id) + '"><span class="bon-row-main"><b>' + esc(c.nama) + '</b><small>' + esc(c.telepon || 'HP belum diisi') + '</small><small>' + esc(c.alamat || 'Alamat belum diisi') + '</small></span><span class="bon-row-amt">' + badge(kr) + '</span></button>').join('') || '<p class="empty">Belum ada pelanggan sesuai filter.</p>';
  }
  function form(c) {
    const body = document.createElement('div'), kr = c ? SRB.bonCredit(c) : null;
    body.innerHTML = (kr ? '<div class="bon-credit ' + (kr.k === 'D' ? 'bad' : kr.k === 'C' ? 'mid' : 'good') + '"><div><small>Catatan kredit BON</small><b>' + (kr.baru ? 'Belum ada riwayat BON' : 'Kategori ' + kr.k + ' · ' + kr.label + ' · skor ' + kr.score + '/100') + '</b></div><div class="bon-credit-kv"><span>' + kr.nota + ' nota BON, ' + kr.lunas + ' lunas · Sisa ' + SRB.rp(kr.owed) + '</span><span>Tepat waktu ' + kr.ontime + ' · Terlambat ' + (kr.late + kr.overdue) + (kr.lateDays ? ' (total ' + kr.lateDays + ' hari)' : '') + '</span></div></div>' : '') +
      '<label class="f">Nama pelanggan<input id="pf-nama" maxlength="120" value="' + esc(c ? c.nama : '') + '"' + (c && !SRB.isKepala() ? ' readonly' : '') + '></label><label class="f">Nomor HP<input id="pf-hp" type="tel" maxlength="25" value="' + esc(c ? c.telepon : '') + '" placeholder="0812 3456 7890"></label><label class="f">Alamat<textarea id="pf-alamat" maxlength="300">' + esc(c ? c.alamat : '') + '</textarea></label><p class="sm-t mut">Nama tidak boleh sama dengan pelanggan lain. Bila ada dua orang bernama sama, tambahkan pembeda (mis. "Bu Rina Jl. Mawar").' + (c && !SRB.isKepala() ? ' Nama hanya bisa diganti owner.' : '') + '</p>';
    if (c && kr && !kr.layak && SRB.isKepala()) {
      const box = document.createElement('div'); box.className = 'note warn kesempatan-box'; box.style.marginTop = '12px';
      const paint = () => {
        const k = c.kesempatan, aktif = !!(k && k.sisa > 0), last = (c.riwayatKesempatan || []).slice(-3).reverse();
        box.innerHTML = '<b>Kesempatan BON</b><br>' + (aktif ? 'Kasir boleh membuat <b>1 nota BON lagi</b> untuk pelanggan ini. Diberikan ' + SRB.fmtDT(k.t) + ' · alasan: ' + esc(k.alasan) + '<div style="margin-top:8px"><button type="button" class="btn sm" data-k="cabut">Cabut kesempatan</button></div>'
          : 'Skor pelanggan ini jelek (tidak layak BON). Bila pelanggan memohon dan Anda setuju, beri <b>1 kali kesempatan</b> BON lagi. Kesempatan terpakai saat nota BON berikutnya dibuat.<label class="f" style="margin-top:8px">Alasan / janji pelanggan<input id="pk-alasan" maxlength="200" placeholder="mis. janji lunas tanggal 15, sudah bayar sebagian"></label><div style="margin-top:8px"><button type="button" class="btn sm primary" data-k="beri">Beri 1 kesempatan BON</button></div>') +
          (last.length ? '<div class="sm-t mut" style="margin-top:8px">Riwayat kesempatan: ' + last.map(r => SRB.fmtDate(r.t) + ' (' + esc(r.alasan) + ')').join('; ') + '</div>' : '');
      };
      paint();
      box.addEventListener('click', e => {
        const b = e.target.closest('[data-k]'); if (!b) return;
        try {
          if (b.dataset.k === 'beri') { SRB.beriKesempatanBon(c.id, box.querySelector('#pk-alasan').value); SRB.toast('Kesempatan BON diberikan. Kasir bisa membuat 1 nota BON untuk pelanggan ini.', 'ok'); }
          else { SRB.cabutKesempatanBon(c.id); SRB.toast('Kesempatan BON dicabut.', 'ok'); }
          c = SRB.customers().find(x => x.id === c.id) || c; paint(); render();
        } catch (err) { SRB.toast(err.message, 'err'); }
      });
      body.appendChild(box);
    }
    if (c) {
      const list = SRB.custTx(c).slice().sort((a, b) => b.t - a.t), valid = list.filter(x => !x.batal && SRB.counted(x));
      const sum = valid.reduce((a, x) => a + x.total, 0), items = x => x.items.map(l => esc(l[4] || l[0]) + ' ×' + SRB.num(l[1]) + ' ' + esc(l[5] || '')).join(', ');
      const hist = document.createElement('div');
      hist.innerHTML = '<h3 class="bon-tl-h" style="margin-top:14px">Riwayat nota dan pembelian</h3><div class="sm-t mut" style="margin-bottom:8px">' + list.length + ' nota · total belanja ' + SRB.rp(sum) + '</div>' + (list.length ? '<div class="bon-tl-list">' + list.map(x => '<button type="button" class="bon-tl next hist-row" data-nota="' + esc(x.no) + '"><div class="bon-tl-main"><b>' + esc(x.no) + (x.batal ? ' · BATAL' : '') + '</b><small>' + SRB.fmtDT(x.t) + ' · ' + esc(SRB.metodeLabel(x.metode)) + (x.metode === 'BON' && !x.batal ? ' · ' + SRB.bonStatus(x) : '') + '</small><small>' + items(x) + '</small></div><div class="bon-tl-amt">' + SRB.rp(x.total) + '</div></button>').join('') + '</div>' : '<p class="empty">Belum ada nota untuk pelanggan ini.</p>');
      hist.addEventListener('click', e => { const b = e.target.closest('[data-nota]'); if (!b) return; const tx = list.find(x => x.no === b.dataset.nota), wrap = document.createElement('div'); wrap.innerHTML = SRB.notaHTML(tx); SRB.modal({ title: 'Nota ' + tx.no, wide: true, body: wrap, actions: [{ label: 'Tutup', cls: 'ghost' }, { label: 'Cetak ulang', cls: 'primary', onClick() { SRB.printNota(tx); return false; } }] }); });
      body.appendChild(hist);
    }
    SRB.modal({ title: c ? 'Pelanggan · ' + c.nama : 'Tambah pelanggan', body, actions: [{ label: 'Batal', cls: 'ghost' }, { label: 'Simpan', cls: 'primary', onClick() {
      try { SRB.saveCustomer({ id: c && c.id, nama: body.querySelector('#pf-nama').value, telepon: body.querySelector('#pf-hp').value, alamat: body.querySelector('#pf-alamat').value }); SRB.toast('Pelanggan tersimpan', 'ok'); render(); }
      catch (e) { SRB.toast(e.message, 'err'); return false; }
    } }] });
  }
  $('pl-add').onclick = () => form(null);
  const open = e => { const b = e.target.closest('[data-id]'); if (b) form(SRB.customers().find(c => c.id === b.dataset.id)); };
  $('pl-rows').onclick = open; $('pl-cards').onclick = open;
  $('pl-q').addEventListener('input', render); $('pl-filter').addEventListener('change', render);
  window.addEventListener('srb:update', render); render();
})();
