/* TB SRB - notif.js : pemberitahuan di HP / komputer. Mati sampai pengguna menekan Nyalakan, disimpan per akun di perangkat ini.
   Hanya membaca data yang memang sudah boleh dilihat akunnya; tidak mengubah apa pun di server.
   Bekerja selama aplikasi masih terbuka (termasuk di latar belakang). */
(function (S) {
  'use strict';
  if (!S || !S.ok || !S.session()) return;
  const me = S.session(), role = me.role, d = document, KUNCI = 'srb.notif:' + me.username, LIHAT = KUNCI + ':lihat';
  const ambil = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const taruh = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { } };
  const bisa = 'Notification' in window && 'serviceWorker' in navigator;
  const blokir = () => bisa && Notification.permission === 'denied';
  const nyala = () => ambil(KUNCI) === 1 && !blokir();
  const iphone = /iP(hone|ad|od)/.test(navigator.userAgent);

  /* Hal yang diberitahukan, sesuai tugas tiap peran. */
  const daftar = db => {
    const h = {}, atur = role !== 'kasir', nama = id => (db.products.find(p => p.id === id) || {}).nama || 'Barang';
    const isi = (k, list) => { h[k] = list; };
    const tunggu = x => !x.batal && ['B', 'Q'].includes(x.metode) && x.lunas === false;
    if (atur) {
      isi('bayar', db.tx.filter(tunggu).map(x => ({ id: x.no, judul: 'Pembayaran perlu dicek', isi: (x.pelanggan || 'Umum') + ' · ' + S.rp(x.total), banyak: 'pembayaran perlu dicek', url: 'riwayat.html?status=pending' })));
      isi('stok', db.products.filter(p => p.aktif !== false && p.stok <= p.min).map(p => ({ id: p.id + (p.stok <= 0 ? ':0' : ''), judul: p.stok <= 0 ? 'Barang habis' : 'Stok menipis', isi: p.nama + (p.stok <= 0 ? '' : ' · sisa ' + S.num(p.stok) + ' ' + p.satuan), banyak: 'barang habis atau menipis', url: 'produk.html?f=perlu' })));
    }
    if (role === 'kepala') {
      isi('izin', (db.izin || []).filter(z => z.status === 'menunggu').map(z => ({ id: z.id, judul: 'Permintaan harga dari kasir', isi: z.jenis === 'bon' ? 'Izin BON · ' + z.nama : z.jenis === 'diskon' ? 'Potongan nota ' + S.rp(z.diskon) : z.nama + ' · ' + S.rp(z.harga), banyak: 'permintaan dari kasir', url: 'izin.html' })));
      isi('masuk', (db.masuk || []).filter(m => m.pending && !m.batal).map(m => ({ id: m.id, judul: 'Barang masuk menunggu approve', isi: nama(m.pid), banyak: 'barang masuk menunggu approve', url: 'stok.html#in' })));
    }
    if (!atur) {
      isi('izin', (db.izin || []).filter(z => z.kasir === me.username && ['disetujui', 'ditolak'].includes(z.status)).map(z => ({ id: z.id, judul: z.status === 'disetujui' ? 'Permintaan disetujui' : 'Permintaan ditolak', isi: z.nama || 'Potongan nota', banyak: 'permintaan sudah dijawab' })));
      isi('bayar', db.tx.filter(x => !x.batal && ['B', 'Q'].includes(x.metode) && x.lunas !== false && x.t > Date.now() - 3 * 864e5).map(x => ({ id: x.no, judul: 'Pembayaran sudah dikonfirmasi', isi: (x.pelanggan || 'Umum') + ' · ' + S.rp(x.total), banyak: 'pembayaran sudah dikonfirmasi' })));
    }
    return h;
  };

  let papan = null, waktu = 0;
  const diLayar = p => {
    clearTimeout(waktu); if (papan) papan.remove();
    papan = d.createElement('div'); papan.className = 'nf'; papan.setAttribute('role', 'status');
    papan.innerHTML = '<span class="nf-ic">' + S.icon('bell', 18) + '</span><a class="nf-tx"><b></b><small></small></a><button type="button" class="nf-x" aria-label="Tutup">' + S.icon('x', 16) + '</button>';
    papan.querySelector('b').textContent = p.judul; papan.querySelector('small').textContent = p.isi;
    if (p.url) papan.querySelector('a').href = p.url;
    papan.querySelector('button').addEventListener('click', () => papan.remove());
    d.body.append(papan); waktu = setTimeout(() => papan.remove(), 7000);
  };
  const kirim = async (jenis, p) => {
    if (!d.hidden) { if (!(jenis === 'izin' && [...d.querySelectorAll('.izin-panel:not([hidden])')].some(e => e.getClientRects().length))) diLayar(p); return; }   // panel persetujuan sudah tampil
    if (!bisa || Notification.permission !== 'granted') return;
    try { const r = await navigator.serviceWorker.getRegistration(); if (r) await r.showNotification(p.judul, { body: p.isi, tag: 'srb-' + jenis, renotify: true, icon: 'assets/ikon/icon-192.png', badge: 'assets/ikon/icon-192.png', lang: 'id', data: { url: p.url || '' } }); } catch { }
  };
  /* Bandingkan dengan yang sudah pernah diberitahukan; hanya yang baru yang muncul. */
  let simpanan = S.saveCount || 0;
  const periksa = db => {
    if (!nyala() || !db || !Array.isArray(db.tx)) return;
    const kini = daftar(db), dulu = ambil(LIHAT), sendiri = (S.saveCount || 0) !== simpanan; simpanan = S.saveCount || 0;
    taruh(LIHAT, Object.fromEntries(Object.entries(kini).map(([k, v]) => [k, v.map(x => x.id)])));
    if (!dulu) return;
    for (const [k, v] of Object.entries(kini)) {
      const baru = v.filter(x => !(dulu[k] || []).includes(x.id));
      if (!baru.length || (sendiri && role !== 'kasir' && (k === 'stok' || k === 'masuk'))) continue;   // akibat pekerjaan sendiri
      kirim(k, baru.length === 1 ? baru[0] : { judul: baru.length + ' ' + baru[0].banyak, isi: baru.slice(0, 3).map(x => x.isi).join(', '), url: baru[0].url });
    }
  };
  let terakhir = S.revisi ? S.revisi() : 0;
  const cek = async () => {
    if (!nyala()) return;
    try {
      const r = await fetch('/api/revision', { cache: 'no-store' }); if (!r.ok) return;
      const v = (await r.json()).revision; if (v === terakhir) return;
      if (S.revisi && v === S.revisi()) { terakhir = v; periksa(S.db.get()); return; }
      const b = await fetch('/api/bootstrap', { cache: 'no-store' }); if (!b.ok) return;
      const j = await b.json(); if (!j.session || j.session.username !== me.username) return;
      terakhir = v; periksa(j.data);
    } catch { }
  };

  const jelaskan = (judul, isi) => S.modal({ title: judul, compact: true, body: '<p class="nf-ket">' + isi + '</p>' });
  const nyalakan = async () => {
    if (bisa && Notification.permission !== 'granted') {
      let izin = Notification.permission; if (izin !== 'denied') try { izin = await Notification.requestPermission(); } catch { }
      if (izin !== 'granted') { S.bell(); jelaskan('Notifikasi belum diizinkan', izin === 'denied' ? 'Notifikasi untuk situs ini sedang diblokir. Buka pengaturan situs di browser (ikon di sebelah kiri alamat), ubah Notifikasi menjadi Izinkan, lalu tekan Nyalakan lagi.' : 'Tekan Nyalakan sekali lagi, lalu pilih Izinkan.'); return; }
    }
    taruh(KUNCI, 1); taruh(LIHAT, null); periksa(S.db.get()); S.bell();
    if (bisa) S.toast('Notifikasi aktif');
    else jelaskan('Notifikasi aktif di dalam aplikasi', iphone ? 'Pemberitahuan muncul selama TB SRB terbuka di layar. Supaya muncul sebagai notifikasi iPhone, buka situs ini di Safari, tekan Bagikan, pilih Tambah ke Layar Utama, lalu nyalakan lagi dari sana.' : 'Pemberitahuan muncul selama TB SRB terbuka di layar. Perangkat ini tidak mendukung notifikasi di luar aplikasi.');
  };
  S.notifBaris = () => { const on = nyala(); return '<div class="nf-baris"><span><b>Notifikasi</b><small>' + (blokir() ? 'Diblokir browser' : on ? 'Aktif' : 'Belum aktif') + '</small></span><button type="button" class="btn sm' + (on ? '' : ' primary') + '" data-notif data-no-save-fx>' + (on ? 'Matikan' : 'Nyalakan') + '</button></div>'; };
  d.getElementById('bell-pop').addEventListener('click', e => {
    if (!e.target.closest('[data-notif]')) return; e.stopPropagation();   // lonceng tetap terbuka
    if (nyala()) { taruh(KUNCI, 0); taruh(LIHAT, null); S.bell(); S.toast('Notifikasi dimatikan'); } else nyalakan();
  });
  S.bell(); periksa(S.db.get());
  window.addEventListener('srb:update', () => { if (S.revisi) terakhir = S.revisi(); periksa(S.db.get()); });
  setInterval(cek, 15000);
  d.addEventListener('visibilitychange', () => { if (!d.hidden) cek(); });
})(window.SRB);
