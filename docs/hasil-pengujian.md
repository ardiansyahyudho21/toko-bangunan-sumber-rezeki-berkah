# Hasil pengujian TB SRB

Status per 5 Desember 2026. Dokumen ini mencatat pengujian yang benar-benar dijalankan; penerimaan pengguna tetap memerlukan UAT.

## Pengujian otomatis

| Jenis | Perintah | Hasil |
| --- | --- | --- |
| Backend (API, autentikasi, kalender bisnis) | `npm test` | 22 tes lulus: 11 API bisnis, 10 autentikasi (termasuk pemulihan owner) dan 1 kalender bisnis. |
| Modul frontend | `npm run test:client` | 234 tes lulus pada 11 berkas uji di `tests/client/`. |

Pengujian otomatis memakai Node.js 24 dan SQLite. Cakupan backend: peran, validasi input, harga dihitung server, penyaringan harga beli untuk kasir, deduplikasi, konflik data, BON, pembayaran pending, retur, shift, Sell In dengan persetujuan owner, pemulihan bisnis, penonaktifan akun, pembatasan percobaan login, cookie sesi, pencabutan sesi dan perubahan password.

## Autentikasi

- Password disimpan sebagai hash PBKDF2-SHA256 100.000 iterasi dengan salt acak per akun (WebCrypto) pada tabel D1 terpisah.
- Aturan password: minimal 8 karakter, maksimal 72 byte, menolak password umum (mis. `admin123`) dan password yang sama dengan username. Batas atas dihitung dalam byte sehingga karakter Unicode diperiksa dengan benar.
- Login owner berhasil pada Worker Cloudflare produksi setelah aktivasi ulang (4 Desember 2026), sehingga perhitungan PBKDF2 berjalan dalam batas paket gratis saat dipakai.

## Pemeriksaan pada produksi

| Pemeriksaan | Hasil |
| --- | --- |
| Alamat | https://tb-srb.toko-bangunan-sumber-rezeki-berkah.workers.dev melayani HTTPS. |
| Akses tanpa sesi | `/` mengarah ke halaman login; `/login.html` merespons 200; `/api/bootstrap` ditolak dengan 401. |
| Aktivasi owner | Pemilik mengaktifkan akun sendiri; dashboard menampilkan M.S Ardiansyah. Y sebagai OWNER dan terhubung ke database. |
| Deploy otomatis | Setiap push ke `main` dibangun dan dideploy Cloudflare Workers Builds. |

## Pemeriksaan tampilan

Halaman login, dashboard, kasir, barang dan stok, katalog, BON, uang toko, buka/tutup kasir, riwayat nota, laporan, pengaturan dan kelola foto diperiksa pada lebar 1280 px dan 390 px. Setelah penggabungan stylesheet dan skrip (5 Desember 2026), gaya terhitung setiap elemen pada 26 tampilan dibandingkan otomatis dengan kondisi sebelumnya dan tidak ada perbedaan; console browser tidak menampilkan error. Rincian pemeriksaan mobile ada di [audit-mobile.md](audit-mobile.md).

## Riwayat

Sebelum 4 Desember 2026 autentikasi memakai layanan Supabase dan domain `tokobangunansrb.my.id`. Keduanya sudah dilepas; aplikasi kini hanya memakai Cloudflare Workers dan D1.

## Belum dibuktikan

UAT bersama pengguna toko, uji beban, printer fisik, perangkat toko, pemulihan produksi menyeluruh dan cadangan terjadwal. Kuota paket gratis perlu dipantau.
