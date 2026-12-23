/* TB SRB - restok.js : daftar belanja restok (dipakai di Ringkasan & Stok Masuk) */
(function () {
  'use strict';
  if (!SRB.ok) return;
  const toNum = v => Math.max(0, Math.ceil(+v || 0));
  /* Saran beli = isi sampai 2x stok minimum, atau sebanyak terjual 30 hari terakhir bila lebih besar. */
  function build() {
    const now = Date.now(), sold = new Map(SRB.productStats(SRB.addDays(SRB.startOfDay(now), -29), now + 1).map(s => [s.p.id, s.qty]));
    return SRB.lowStock().map(p => { const s30 = sold.get(p.id) || 0, target = Math.max(p.min * 2, Math.ceil(s30)); return { p, s30, qty: Math.max(1, Math.ceil(target - p.stok)) }; });
  }
  SRB.restokDialog = () => {
    const rows = build();
    if (!rows.length) { SRB.toast('Semua stok masih aman, tidak ada yang perlu dibeli', 'ok'); return; }
    const body = document.createElement('div');
    body.innerHTML = '<div class="sm-t mut" style="margin-bottom:8px">' + rows.length + ' barang di bawah stok minimum. <b>Kirim lewat WhatsApp</b> membuka WhatsApp berisi daftar barang dan jumlah belinya, tinggal pilih kontak supplier lalu kirim. Jumlah beli sudah disarankan (isi sampai 2× stok minimum atau sebanyak terjual 30 hari terakhir, mana yang lebih besar) dan bisa Anda ubah; isi 0 untuk melewatkan.</div>' +
      '<div class="tbl-wrap"><table><thead><tr><th>Barang</th><th class="r">Stok</th><th class="r">Min.</th><th class="r">Terjual 30 hr</th><th class="r">Beli</th></tr></thead><tbody>' +
      rows.map((r, i) => '<tr><td><b>' + SRB.esc(r.p.nama) + '</b><div class="sm-t mut">' + SRB.esc(r.p.sku) + (r.p.rak ? ' · ' + SRB.esc(r.p.rak) : '') + '</div></td><td class="r num">' + SRB.num(r.p.stok) + '</td><td class="r num">' + SRB.num(r.p.min) + '</td><td class="r num">' + SRB.num(r.s30) + '</td><td class="r nowrap"><input type="number" min="0" step="1" value="' + r.qty + '" data-i="' + i + '" style="width:80px;text-align:right;padding:6px 8px"> <span class="sm-t mut">' + SRB.esc(r.p.satuan) + '</span></td></tr>').join('') + '</tbody></table></div>';
    const pick = () => rows.map((r, i) => ({ r, qty: toNum(body.querySelector('input[data-i="' + i + '"]').value) })).filter(x => x.qty > 0);
    const tgl = SRB.fmtDate(Date.now()), toko = SRB.settings().toko.nama;
    const text = () => { const l = pick(); return '*Daftar belanja ' + toko + '*\n' + tgl + '\n\n' + l.map((x, i) => (i + 1) + '. ' + x.r.p.nama + ' – ' + SRB.num(x.qty) + ' ' + x.r.p.satuan).join('\n'); };
    const need = l => { if (!l.length) { SRB.toast('Belum ada barang dengan jumlah beli lebih dari 0', 'err'); return false; } return true; };
    SRB.modal({ title: 'Daftar Belanja Restok', wide: true, body, actions: [
      { label: SRB.icon('x', 16) + 'Tutup', cls: 'ghost' },
      { label: SRB.icon('download', 16) + 'Unduh CSV', close: false, onClick() { const l = pick(); if (!need(l)) return false; SRB.csv([['Kode', 'Barang', 'Satuan', 'Stok', 'Minimum', 'Terjual 30 hari', 'Jumlah beli']].concat(l.map(x => [x.r.p.sku, x.r.p.nama, x.r.p.satuan, x.r.p.stok, x.r.p.min, x.r.s30, x.qty])), 'daftar-belanja-' + SRB.dayKey(Date.now()) + '.csv'); return false; } },
      { label: SRB.icon('download', 16) + 'Unduh Excel', cls: 'green', close: false, onClick() { const l = pick(); if (!need(l)) return false; SRB.excel.restok(l.map(x => ({ p: x.r.p, s30: x.r.s30, qty: x.qty })), { label: SRB.fmtDate(Date.now()) }); return false; } },
      { label: SRB.icon('printer', 16) + 'Cetak', close: false, onClick() {
        const l = pick(); if (!need(l)) return false;
        const w = window.open('', '_blank'); if (!w) { SRB.toast('Pop-up diblokir browser. Izinkan pop-up lalu coba lagi.', 'err'); return false; }
        w.document.write('<!doctype html><meta charset="utf-8"><title>Daftar belanja</title><style>body{font:14px Arial,sans-serif;padding:24px;color:#111}h2{margin:0 0 4px}table{border-collapse:collapse;width:100%;margin-top:14px}td,th{border:1px solid #888;padding:6px 9px;text-align:left}th{background:#eee}.r{text-align:right}</style><h2>Daftar Belanja · ' + SRB.esc(toko) + '</h2><div>' + SRB.esc(tgl) + '</div><table><thead><tr><th>No</th><th>Barang</th><th>Kode</th><th class="r">Stok</th><th class="r">Beli</th></tr></thead><tbody>' + l.map((x, i) => '<tr><td>' + (i + 1) + '</td><td>' + SRB.esc(x.r.p.nama) + '</td><td>' + SRB.esc(x.r.p.sku) + '</td><td class="r">' + SRB.num(x.r.p.stok) + '</td><td class="r"><b>' + SRB.num(x.qty) + ' ' + SRB.esc(x.r.p.satuan) + '</b></td></tr>').join('') + '</tbody></table>');
        w.document.close(); w.focus(); setTimeout(() => w.print(), 250); return false;
      } },
      { label: '<img src="assets/ikon/whatsapp.png" alt="" width="20" height="20" class="wa-ic">Kirim lewat WhatsApp', cls: 'primary', close: false, onClick() {
        const l = pick(); if (!need(l)) return false; const t = text();
        // Buka WhatsApp dengan teks daftar belanja sudah terisi; pengguna tinggal memilih kontak supplier lalu Kirim.
        window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank', 'noopener');
        const done = () => SRB.toast('WhatsApp dibuka. Pilih kontak supplier lalu tekan Kirim. Teks juga sudah tersalin bila perlu ditempel manual.', 'ok');
        if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, () => SRB.toast('Gagal menyalin', 'err'));
        else { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { SRB.toast('Gagal menyalin', 'err'); } ta.remove(); }
        return false;
      } }
    ] });
  };
})();
