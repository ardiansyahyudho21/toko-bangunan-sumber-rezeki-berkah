// Penghubung halaman TB SRB dengan aplikasi mobile: unduhan, cetak, dan jendela baru.
// Dijalankan sebelum skrip halaman. Tidak mengubah data maupun alur di halaman.
(() => {
  if (window.__srbAplikasi) return; window.__srbAplikasi = true;
  try { sessionStorage.setItem('srb-pembuka', '1'); } catch {} // layar pembuka sudah ditampilkan aplikasi
  const panggil = (...a) => window.flutter_inappwebview.callHandler(...a);

  // Unduhan: berkas dibuat halaman sebagai blob, lalu diteruskan ke aplikasi.
  const blob = new Map(), buat = URL.createObjectURL.bind(URL), klik = HTMLAnchorElement.prototype.click;
  URL.createObjectURL = b => { const u = buat(b); if (b instanceof Blob) { blob.set(u, b); setTimeout(() => blob.delete(u), 60000); } return u; };
  const unduh = a => { const b = blob.get(a.href); if (!a.hasAttribute('download') || !b) return false;
    const r = new FileReader(); r.onload = () => panggil('unduh', a.download, b.type, String(r.result).split(',')[1] || ''); r.readAsDataURL(b); return true; };
  HTMLAnchorElement.prototype.click = function () { if (!unduh(this)) klik.call(this); };
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[download]'); if (a && unduh(a)) e.preventDefault(); }, true);

  // Cetak: isi yang akan dicetak dikirim utuh ke aplikasi, lalu dibuka di dialog cetak HP.
  const cetak = w => { const c = w.document.documentElement.cloneNode(true); c.querySelectorAll('script').forEach(s => s.remove()); panggil('cetak', '<!doctype html>' + c.outerHTML); };
  window.print = () => cetak(window);
  const isi = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'contentWindow');
  Object.defineProperty(HTMLIFrameElement.prototype, 'contentWindow', { configurable: true, get() { const w = isi.get.call(this); try { if (w && w.document) w.print = () => cetak(w); } catch {} return w; } });

  // Jendela baru: alamat luar dibuka di aplikasinya, jendela kosong untuk cetak memakai bingkai tersembunyi.
  window.open = url => {
    if (url) { panggil('buka', new URL(url, location.href).href); return null; }
    const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden'; document.body.append(f);
    setTimeout(() => f.remove(), 60000);
    const w = f.contentWindow;
    return { document: w.document, focus() {}, close() { f.remove(); }, print: () => cetak(w), opener: null,
      location: { set href(u) { panggil('buka', new URL(u, location.href).href); f.remove(); } } };
  };
})();
