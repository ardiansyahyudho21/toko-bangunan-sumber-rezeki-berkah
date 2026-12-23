# Memindahkan database ke Supabase

Aplikasi bisa memakai dua tempat data, dipilih lewat `wrangler.jsonc`:

| Pengaturan | Arti |
| --- | --- |
| `DATABASE: "d1"` | Data di Cloudflare D1 |
| `DATABASE: "supabase"` | Data di Supabase (PostgreSQL) |
| `BEKU: "1"` | Data hanya bisa dilihat. Dipakai beberapa menit saat pemindahan |

Alamat Supabase disimpan sebagai rahasia Worker bernama `SUPABASE_DB_URL`, tidak pernah ditulis di repo.

## Langkah

1. Beri akun Cloudflare toko izin membaca D1, lalu buat proyek di Supabase.
2. Gladi: `npm install`, lalu `node supabase/pindah.mjs --kunci`. Skrip membuat tabel, menyalin data, mencocokkan setiap baris, dan menyimpan rahasia. Situs masih memakai D1.
3. Saat toko tutup, tayangkan dengan `BEKU: "1"`.
4. Jalankan lagi `node supabase/pindah.mjs` supaya data terakhir ikut.
5. Tayangkan dengan `DATABASE: "supabase"` dan `BEKU: "1"`. Buka `/api/auth/status`; harus menjawab `"ready":true`.
6. Tayangkan dengan `BEKU: "0"`. Semua orang masuk ulang satu kali.

## Kembali ke D1

- Sebelum langkah 6: ganti `DATABASE` ke `"d1"` dan `BEKU` ke `"0"`, lalu tayangkan. Tidak ada data yang hilang.
- Sesudah langkah 6: transaksi baru hanya ada di Supabase. Owner mengunduh cadangan dulu, kembali ke `"d1"`, lalu memulihkan cadangan itu. Foto bukti bayar dan password yang diganti setelah pindah tidak ikut cadangan.

D1 tidak pernah diubah oleh skrip, jadi tetap menjadi salinan keadaan terakhir sebelum pindah.

## Mengubah kode

`worker/pg.js` dibuat dari `server/pg.mjs`: `npm run build:pg`. Uji kesetaraan D1 dan Supabase: `npm test`.
