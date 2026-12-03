# Hasil pengujian TB SRB

Pemeriksaan teknis dilakukan pada 8 November 2026. Hasil ini mencatat skenario yang dijalankan; penerimaan pengguna tetap memerlukan UAT.

| Pemeriksaan | Hasil |
| --- | --- |
| Modul bisnis | 235 kasus lulus pada 11 berkas uji. |
| Backend | 22 tes lulus: 11 API bisnis, 10 autentikasi (termasuk pemulihan owner hasil migrasi) dan 1 kalender bisnis. |
| (Historis, sebelum 2026-12-04) Layanan Supabase TB SRB | Pembuatan akun uji, login dan perubahan password berhasil melalui API resmi. Password 6 karakter berhasil dibuat dan dipakai login; 5 karakter ditolak layanan. Akun uji kemudian dibersihkan. |
| (Historis) Pengaturan Supabase | Pendaftaran publik dan login anonim dinonaktifkan. Site URL memakai domain TB SRB. |
| Browser lokal | Halaman login, dashboard owner, penambahan akun, halaman password dan logout diperiksa. Ilustrasi transaksi memakai data uji terpisah. |
| Domain | Zona Cloudflare aktif; HTTPS domain utama berhasil. HTTP dan `www` mengarah ke HTTPS domain utama dengan 301. Alamat sementara Workers dinonaktifkan. |
| Akses tanpa sesi | `/` mengarah ke halaman login; `/login.html` merespons 200; `/api/bootstrap` ditolak dengan 401. |
| Aktivasi owner hosted | Pemilik mengaktifkan akun sendiri. Dashboard dan Pengaturan menampilkan M.S Ardiansyah. Y sebagai OWNER serta terhubung ke database. Aktivasi ulang tidak tersedia. |

Pengujian backend mencakup peran, validasi input, harga server, penyaringan biaya untuk kasir, deduplikasi, konflik data, BON, pembayaran pending, retur, shift, pemulihan bisnis, penonaktifan akun, pembatasan percobaan login, cookie sesi, pencabutan sesi dan perubahan password.

Aturan password memakai minimal 6 karakter dan maksimal 72 byte sesuai layanan. Batas 6 karakter, 72 byte, serta penolakan input yang melampaui batas diperiksa; karakter Unicode dihitung dalam byte pada batas atas. Syarat minimal 15 karakter telah dihapus dari server dan formulir aktivasi, pembuatan akun serta perubahan password.

Pengujian otomatis memakai Node.js 24.22.1 dan SQLite. Produksi memakai Cloudflare Workers/D1 dengan hash password PBKDF2 (Supabase telah dilepas pada 2026-12-04). Pengujian lokal tidak menggantikan pemeriksaan alur pengguna pada produksi.

UAT, uji beban, printer fisik, perangkat toko, pemulihan produksi menyeluruh dan cadangan terjadwal belum dibuktikan. Kuota paket gratis dan ketersediaan layanan perlu dipantau.

## Repositori dalam paket

Bundle Git merekam snapshot sumber saat pemindahan hosting. Identitas commit `TB SRB <source@localhost>` adalah label teknis proyek. Snapshot ini tidak membuktikan pembagian kontribusi mahasiswa, kegiatan sprint atau review pembimbing. Bukti proses tersebut harus berasal dari kegiatan yang benar-benar dilaksanakan.

## Pemeriksaan tampilan mobile

Tampilan beranda memakai kartu ringkasan, pencarian barang dan sembilan menu dengan penjelasan singkat. Pemeriksaan browser pada lebar 360 dan 390 px tidak menemukan luapan horizontal halaman. Pencarian Semen dari beranda membuka katalog dengan enam hasil sesuai pencocokan nama/kategori. Pada lebar desktop 1710 px, menu tambahan mobile tersembunyi dan susunan desktop dipertahankan. Perubahan ini tidak mengubah perhitungan transaksi, jumlah stok, foto, atau autentikasi.

**Pembaruan 2026-12-04:** aturan password aplikasi diperketat menjadi minimal 8 karakter, menolak password umum (mis. `admin123`) dan password yang sama dengan username. Uji otomatis diperbarui (`tests/auth.test.mjs`, `public/tests/core.test.js`). Hasil uji Supabase di atas bersifat historis.

**Pembaruan 2026-12-04 (pelepasan Supabase):** hash password diganti PBKDF2-SHA256 100.000 iterasi (WebCrypto), kode provider Supabase dan tesnya dihapus, ditambah tes pemulihan owner. Batas CPU 10 ms paket gratis Cloudflare belum terbukti untuk login; wajib diuji pada Worker sebenarnya sebelum dipakai.
