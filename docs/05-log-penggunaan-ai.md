# Log Penggunaan AI (Lampiran 11)

Dicatat setiap kali AI digunakan secara berarti (Buku Pedoman Bab 6.5 dan 8.1). Dilampirkan pada Laporan Akhir.

Kolom **Verifikasi/Tindak Lanjut oleh Mahasiswa** wajib diisi sendiri setelah memeriksa, menguji, dan memahami hasil AI. Kolom itu sengaja dikosongkan.

| No | Tanggal dan Alat AI | Bagian yang Dibantu AI | Verifikasi/Tindak Lanjut oleh Mahasiswa |
|----|---------------------|------------------------|------------------------------------------|
| 1 | 2026-11-08 (sekitar). Alat dan model: **[mahasiswa isi]** | Penyusunan kode aplikasi TB SRB pada Cloudflare Workers: backend (`server/`), tampilan (`public/`), skema D1 (`drizzle/`), pengujian (`tests/`). Tercatat pada 8 commit awal (`516b4e4` s.d. `47b72f0`) dengan penulis `TB SRB <source@localhost>`. **[Mahasiswa konfirmasi alat dan cakupan sebenarnya.]** | |
| 2 | 2026-12-04. Claude Code (Claude Sonnet 5.5) | Membaca Buku Pedoman Proyek Software Rev01, mengaudit kesesuaian repositori dengan pedoman, dan membuat **kerangka kosong** dokumen di `docs/` serta pembaruan README. Tidak ada isi PRD/SRS, Laporan Akhir, Buku Panduan, atau alur bisnis yang ditulis AI. | |
| 3 | 2026-12-04. Claude Code (Claude Sonnet 5.5) | Memperketat aturan password (minimal 8 karakter, menolak password umum dan yang sama dengan username) pada `server/passwords.mjs`, `server/api.mjs`, `server/auth.mjs`, `public/js/core.js`, formulir HTML, dan tes otomatis. Keputusan aturan ditetapkan oleh mahasiswa. | |
| 4 | 2026-12-04. Claude Code (Claude Sonnet 5.5) | Melepas Supabase: mengganti hash password ke PBKDF2, menulis ulang `server/password-provider.mjs`, menambah jalur pemulihan owner di `server/auth.mjs`, menghapus tes dan konfigurasi Supabase, serta memindahkan database D1 ke akun Cloudflare baru. Keputusan pelepasan dan pemindahan akun ditetapkan oleh mahasiswa. | |
| 5 | | | |

## Catatan keterbukaan

- Penulis 8 commit awal adalah `TB SRB <source@localhost>`, bukan akun pribadi mahasiswa. Riwayat commit tidak diubah (Bab 8.2 butir 2). Commit baru memakai akun mahasiswa.
- Data rahasia mitra, password, dan token tidak boleh dimasukkan ke layanan AI publik tanpa izin tertulis (Bab 6.4 butir 3).
