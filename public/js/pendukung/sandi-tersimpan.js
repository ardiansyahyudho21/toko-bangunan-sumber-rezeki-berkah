/* TB SRB - sandi-tersimpan.js : masuk cepat di HP dengan sandi tersimpan dan Face ID / sidik jari.
   Di aplikasi: sandi disimpan di penyimpanan aman HP dan dibuka setelah pemindaian. Di browser: memakai pengelola sandi milik browser.
   Halaman ini tidak pernah menyimpan sandi sendiri. */
(() => {
  'use strict';
  const form = document.getElementById('login-form'), err = document.getElementById('err'), masuk = form && form.querySelector('.lg-btn');
  if (!masuk) return;
  const aplikasi = !!window.__srbAplikasi, iphone = /iPhone|iPad|iPod/.test(navigator.userAgent), ponsel = matchMedia('(max-width: 899px)');
  const siap = new Promise(ok => { const w = window.flutter_inappwebview; if (w && w.callHandler) ok(); else window.addEventListener('flutterInAppWebViewPlatformReady', () => ok(), { once: true }); });
  const panggil = async (...a) => { await siap; return window.flutter_inappwebview.callHandler(...a); };
  const pesan = (teks, baik) => { err.textContent = teks; err.classList.remove('hide', 'ok', 'warn'); err.classList.add(baik ? 'ok' : 'warn'); };

  const baris = document.createElement('div'); baris.className = 'lg-aksi'; masuk.before(baris); baris.append(masuk);
  const tombol = document.createElement('button'); tombol.type = 'button'; tombol.className = 'lg-wajah';
  const nama = aplikasi && !iphone ? 'Masuk dengan wajah atau sidik jari' : 'Masuk dengan Face ID';
  tombol.title = nama; tombol.setAttribute('aria-label', nama);
  tombol.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8V6a3 3 0 0 1 3-3h2M16 3h2a3 3 0 0 1 3 3v2M21 16v2a3 3 0 0 1-3 3h-2M8 21H6a3 3 0 0 1-3-3v-2"/><path d="M8.3 8.8v1.4M15.7 8.8v1.4M12.2 8.8v3.7h-.9M8.8 15.3a4.6 4.6 0 0 0 6.4 0"/></svg>';
  const isi = (u, p) => { form.elements.username.value = u; form.elements.password.value = p; form.requestSubmit(masuk); };
  const KOSONG = 'Belum ada sandi tersimpan. Masuk sekali dengan password dan ';

  if (aplikasi) {
    const label = document.createElement('label'); label.className = 'lg-simpan'; label.innerHTML = '<input type="checkbox"><span>Simpan sandi di HP ini</span>';
    const centang = label.firstChild; let ada = false;
    panggil('sandiStatus').then(s => { if (!s || !s.bisa) return; ada = centang.checked = !!s.ada; baris.before(label); baris.append(tombol); }).catch(() => {});
    centang.addEventListener('change', async () => { if (centang.checked || !ada) return; try { await panggil('sandiHapus'); ada = false; pesan('Sandi tersimpan sudah dihapus dari HP ini.', true); } catch { centang.checked = true; pesan('Sandi tersimpan gagal dihapus. Coba lagi.'); } });
    tombol.addEventListener('click', async () => { tombol.disabled = true; err.classList.add('hide');
      try { const h = await panggil('sandiAmbil') || {};
        if (h.status === 'ok') isi(h.username, h.password);
        else if (h.status === 'kosong') pesan(KOSONG + 'centang "Simpan sandi di HP ini".');
        else if (h.status !== 'batal') pesan('Pemindaian belum berhasil. Coba lagi atau masuk dengan password.');
      } catch { pesan('Pemindaian belum berhasil. Coba lagi atau masuk dengan password.'); }
      tombol.disabled = false; });
    window.srbSimpanSandi = (u, p) => centang.checked ? panggil('sandiSimpan', u, p) : null;
    return;
  }

  baris.append(tombol);
  const bisa = 'PasswordCredential' in window && navigator.credentials;
  tombol.addEventListener('click', async () => { err.classList.add('hide');
    if (!bisa) { form.elements.username.focus(); pesan('Ketuk sandi TB SRB di atas keyboard, lalu ikuti pemindaian di HP. Bila belum muncul, masuk sekali dengan password lalu pilih Simpan.', true); return; }
    try { const c = await navigator.credentials.get({ password: true, mediation: 'required' });
      if (c && c.password) isi(c.id, c.password); else pesan(KOSONG + 'pilih Simpan saat browser bertanya.');
    } catch { pesan('Sandi tersimpan tidak bisa dibuka. Masuk dengan password.'); } });
  window.srbSimpanSandi = (u, p) => bisa && ponsel.matches ? navigator.credentials.store(new PasswordCredential({ id: u, password: p, name: 'TB SRB' })) : null;
})();
