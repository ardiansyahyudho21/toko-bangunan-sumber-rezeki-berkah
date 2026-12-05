# Log Penggunaan AI (Lampiran 11)

Dicatat setiap kali AI digunakan secara berarti (Buku Pedoman Bab 6.5 dan 8.1). Dilampirkan pada Laporan Akhir.

Kolom **Verifikasi/Tindak Lanjut oleh Mahasiswa** diisi oleh mahasiswa setelah memeriksa, menguji, dan memahami hasil AI.

| No | Tanggal dan Alat AI | Bagian yang Dibantu AI | Verifikasi/Tindak Lanjut oleh Mahasiswa |
|----|---------------------|------------------------|------------------------------------------|
| 1 | 2026-11-08 (sekitar). Alat: Gemini (Neon) | Penyusunan kode aplikasi TB SRB pada Cloudflare Workers: backend (`server/`), tampilan (`public/`), skema D1 (`drizzle/`), pengujian (`tests/`). Tercatat pada 8 commit awal (`516b4e4` s.d. `47b72f0`) dengan penulis `TB SRB <source@localhost>`.  | |
| 2 | 2026-12-04. Claude Code (Claude Sonnet 5.5) | Membaca Buku Pedoman Proyek Software Rev01, mengaudit kesesuaian repositori dengan pedoman, dan membuat **kerangka kosong** dokumen di `docs/` serta pembaruan README. Tidak ada isi PRD/SRS, Laporan Akhir, Buku Panduan, atau alur bisnis yang ditulis AI. | |
| 3 | 2026-12-04. Claude Code (Claude Sonnet 5.5) | Memperketat aturan password (minimal 8 karakter, menolak password umum dan yang sama dengan username) pada `server/passwords.mjs`, `server/api.mjs`, `server/auth.mjs`, `public/js/core.js`, formulir HTML, dan tes otomatis. Keputusan aturan ditetapkan oleh mahasiswa. | |
| 4 | 2026-12-04. Claude Code (Claude Sonnet 5.5) | Melepas Supabase: mengganti hash password ke PBKDF2, menulis ulang `server/password-provider.mjs`, menambah jalur pemulihan owner di `server/auth.mjs`, menghapus tes dan konfigurasi Supabase, serta memindahkan database D1 ke akun Cloudflare baru. Keputusan pelepasan dan pemindahan akun ditetapkan oleh mahasiswa. | |
| 5 | 2026-12-04. Claude Code (Claude Sonnet 5.5) | Menyusun draf Laporan Akhir Proyek Software (format Bab X, sistematika Bab 9.2) dari fakta repositori: narasi Bab I sampai V, tabel kebutuhan dan basis data, daftar pustaka. Data yang tidak tersedia (NIM, dosen, UAT, diagram, tangkapan layar) dilengkapi mahasiswa. | |
| 6 | 2026-12-04. Claude Code (Claude Sonnet 5.5) | Menata ulang tampilan bergaya One UI (berkas gaya One UI dan tautannya pada 14 halaman HTML; kini tergabung dalam `public/css/ui.css`): warna, sudut, jarak, tombol, dan menu seluler. Logika aplikasi tidak diubah. | |
| 7 | 2026-12-04. Claude Code (Claude Opus 5.5) | Lanjutan penataan tampilan: dasbor biru bergaris tipis, halaman masuk dengan ilustrasi toko, penerapan prinsip UX (satu aksi utama per kartu, teks tombol yang jelas, label isian, kontras AA) dan ikon chevron pada panel lipat (`public/css/tbsrb-ui.css`, beberapa file `public/js/` dan HTML). Logika aplikasi tidak diubah. | |
| 8 | 2026-12-04. Google Stitch (dijalankan lewat Claude Code) | Membuat mockup desain UI di proyek Stitch "TB SRB POS": sistem desain (warna, tipografi, komponen) serta layar Ringkasan, Kasir, Halaman Masuk dan Katalog Barang, berdasarkan tampilan aplikasi yang sudah berjalan. Berkas prompt tidak disertakan dalam repositori. | |
| 9 | 2026-12-04. Claude Code (Claude Opus 5.5) | Perapian tampilan, data contoh, dan dokumen pendukung. | |
| 10 | 2026-12-05. Claude Code (Claude Opus 5.5) | Perapian repositori berdasarkan daftar audit mahasiswa: placeholder pada `wrangler.example.jsonc`, penghapusan sisa domain lama dan header proxy, pemindahan berkas non-aset dari `public/`, pemindahan tes frontend ke `tests/client/`, penggabungan 16 stylesheet menjadi 6 berkas dan skrip tambalan ke modul induk (urutan cascade dan muat dijaga, tampilan dibandingkan otomatis per elemen), serta sinkronisasi dokumen pengujian. Daftar perbaikan disusun mahasiswa. | |

## Catatan keterbukaan

- Penulis 8 commit awal adalah `TB SRB <source@localhost>`, bukan akun pribadi mahasiswa. Riwayat commit tidak diubah (Bab 8.2 butir 2). Commit baru memakai akun mahasiswa.
- Data rahasia mitra, password, dan token tidak boleh dimasukkan ke layanan AI publik tanpa izin tertulis (Bab 6.4 butir 3).
