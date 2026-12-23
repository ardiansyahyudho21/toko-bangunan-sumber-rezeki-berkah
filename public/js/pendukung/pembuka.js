/* TB SRB - pembuka.js : layar pembuka di mobile. Logo muncul perlahan lalu memudar ke aplikasi.
   Tampil sekali setiap aplikasi dibuka, tidak muncul lagi saat pindah halaman. */
(() => {
  'use strict';
  const kunci = 'srb-pembuka';
  try { if (sessionStorage.getItem(kunci)) return; sessionStorage.setItem(kunci, '1'); } catch { return; }
  if (!matchMedia('(max-width:860px)').matches) return;
  const l = document.createElement('div'); l.className = 'pembuka'; l.setAttribute('aria-hidden', 'true');
  const g = new Image(); g.src = 'assets/logo/logo-srb.png'; g.alt = ''; l.append(g);
  document.documentElement.append(l);
  const selesai = () => l.remove();
  l.addEventListener('animationend', e => { if (e.target === l) selesai(); });
  setTimeout(selesai, 2600);   // cadangan bila animasi tidak berjalan
})();
