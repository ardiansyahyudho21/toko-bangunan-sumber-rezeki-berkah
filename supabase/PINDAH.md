# Memindahkan database ke Supabase

Aplikasi bisa memakai dua tempat data, dipilih lewat `wrangler.jsonc`:

| Pengaturan | Arti |
| --- | --- |
| `DATABASE: "d1"` | Data di Cloudflare D1 |
| `DATABASE: "supabase"` | Data di Supabase (PostgreSQL) |
| `BEKU: "1"` | Data hanya bisa dilihat. Dipakai beberapa menit saat pemindahan |

Worker tersambung ke Supabase lewat Hyperdrive `tb-srb-supabase` (binding `HYPERDRIVE`), karena server Cloudflare menolak sertifikat Supabase bila disambung langsung. Hyperdrive memakai alamat langsung `db.<proyek>.supabase.co`, bukan pooler. Alamat dan password hanya ada di Hyperdrive, tidak pernah ditulis di repo. Simpanan jawaban Hyperdrive harus tetap mati supaya stok selalu terbaru.

Paket gratis: Hyperdrive 100.000 perintah per hari, Supabase 5 GB lalu lintas per bulan. Karena itu pengecekan rutin dibuat satu perintah, dan server hanya mengambil baris yang berubah (`supabase/skema-2.sql`).

## Langkah

1. Beri akun Cloudflare toko izin membaca D1, lalu buat proyek di Supabase.
2. Gladi: `npm install`, lalu `node supabase/pindah.mjs --hyperdrive`. Skrip membuat tabel, menyalin data, mencocokkan setiap baris, dan membuat Hyperdrive. Situs masih memakai D1.
3. Uji dari Cloudflare tanpa menyentuh situs: `wrangler versions upload --preview-alias supabase` dengan `DATABASE: "supabase"`, `BEKU: "1"`, dan `STAGING_ORIGIN` berisi alamat pratinjaunya.
4. Saat toko tutup, tayangkan dengan `BEKU: "1"`.
5. Jalankan lagi `node supabase/pindah.mjs` supaya data terakhir ikut.
6. Tayangkan dengan `DATABASE: "supabase"` dan `BEKU: "1"`. Buka `/api/auth/status`; harus menjawab `"ready":true`.
7. Tayangkan dengan `BEKU: "0"`. Semua orang masuk ulang satu kali.

## Kembali ke D1

- Sebelum langkah 7: ganti `DATABASE` ke `"d1"` dan `BEKU` ke `"0"`, lalu tayangkan. Tidak ada data yang hilang.
- Sesudah langkah 7: transaksi baru hanya ada di Supabase. Owner mengunduh cadangan dulu, kembali ke `"d1"`, lalu memulihkan cadangan itu. Foto bukti bayar dan password yang diganti setelah pindah tidak ikut cadangan.

D1 tidak pernah diubah oleh skrip, jadi tetap menjadi salinan keadaan terakhir sebelum pindah.

## Mengubah kode

`worker/pg.js` dibuat dari `server/pg.mjs`: `npm run build:pg`. Uji kesetaraan D1 dan Supabase: `npm test`.
