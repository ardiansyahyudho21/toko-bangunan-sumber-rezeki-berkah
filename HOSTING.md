# Hosting TB SRB pada Cloudflare

Domain tetap **tokobangunansrb.my.id** dan terdaftar di Hostinger. Cloudflare menyediakan Worker aplikasi dan database D1. Supabase menyediakan layanan pemeriksaan password.

## Sumber daya khusus TB SRB

- Worker: `tb-srb`.
- D1: `tb-srb-db`, binding `DB`.
- Proyek Supabase: `TB SRB`.
- Alamat sementara Workers dinonaktifkan setelah aktivasi domain.
- Domain tujuan: `https://tokobangunansrb.my.id`.

Pengaturan proyek Cloudflare lain tidak diganti. Nameserver Cloudflare untuk domain ini adalah `jessica.ns.cloudflare.com` dan `margo.ns.cloudflare.com`. Nama tersebut adalah nama server DNS; nama domain dan aplikasi tetap sama. Nameserver telah disimpan di Hostinger sesuai persetujuan pemilik dan zona Cloudflare aktif.

## Berkas konfigurasi

`wrangler.jsonc` berisi nama Worker, akun tujuan, database TB SRB, binding aset dan URL proyek Supabase. Berkas ini tidak berisi API key atau password. `wrangler.example.jsonc` menjadi contoh struktur untuk pemasangan ulang dengan sumber daya baru.

Nilai berikut disimpan sebagai secret Worker:

```text
SUPABASE_PUBLISHABLE_KEY
SUPABASE_SECRET_KEY
SETUP_TOKEN
```

Gunakan publishable key dan secret key baru milik proyek Supabase TB SRB. Backend mengirimkannya pada header `apikey`. Jangan menaruh secret key di JavaScript browser, arsip source, Git atau dokumentasi publik.

## Build dan penerapan

Dengan Wrangler resmi dan akun Cloudflare pemilik:

```sh
npm run build
wrangler d1 migrations apply DB --remote --config wrangler.jsonc
wrangler deploy --config wrangler.jsonc
```

Sebelum menjalankan perintah, periksa bahwa nama Worker adalah `tb-srb` dan nama database adalah `tb-srb-db`. Migrasi schema sudah diterapkan pada database baru proyek ini. Perintah penerapan harus selalu memakai konfigurasi TB SRB.

Rahasia runtime disimpan melalui `wrangler secret put` atau dashboard Worker TB SRB. `APP_ORIGIN` berisi `https://tokobangunansrb.my.id`. Produksi hanya mengizinkan domain utama. Jangan memakai wildcard origin. `workers_dev` dinonaktifkan; domain proyek lain tidak diubah.

## Migrasi data

Cadangan JSON bisnis dari aplikasi lama telah disalin dan divalidasi. Database tujuan mempertahankan barang, nota, profil dan jejak bisnis dari cadangan. Hash password lama tidak dipakai untuk login. Akun selain admin, jika ada dalam cadangan, perlu didaftarkan ulang oleh owner untuk mendapatkan password baru.

Untuk menyiapkan salinan SQLite lokal dari cadangan:

```sh
node scripts/import-backup.mjs cadangan.json direktori-data-baru
```

Script menolak database tujuan yang sudah ada. Untuk migrasi ke D1, ekspor tabel bisnis dari salinan yang telah divalidasi, lalu impor ke database D1 tujuan yang kosong. Hindari menimpa database aktif tanpa salinan terpisah dan pemeriksaan jumlah data.

## Aktivasi owner

Pemilik membuka tautan aktivasi pribadi dengan token server, lalu mengisi dan mengirim password sendiri. Username awal adalah `admin`. Token aktivasi ditolak setelah kredensial pertama tercatat. Secret SETUP_TOKEN telah dihapus dari Worker sesudah aktivasi owner berhasil. Pemasangan baru memerlukan token baru yang disimpan secara privat.

Pemulihan akses owner yang lupa password memerlukan administrator proyek. Akun kasir dapat dibantu oleh owner melalui halaman Password akun. Pemulihan cadangan bisnis tidak mengganti password.

## Domain

Domain utama dan `www` telah dihubungkan sebagai Custom Domain Worker `tb-srb`. `www` memberi respons 301 menuju domain utama. DNS, HTTPS, halaman login dan penolakan API tanpa sesi telah diperiksa. Aktivasi owner dan sesi owner pada dashboard serta Pengaturan telah diperiksa. Akun kasir didaftarkan oleh owner sesuai kebutuhan toko.

Domain tetap didaftarkan dan diperpanjang melalui Hostinger. Dua record A hosting lama disimpan di label `arsip-hosting` dengan status DNS only; CNAME lamanya disimpan di `arsip-www`. Label arsip bukan alamat aplikasi baru. Salinan konfigurasi lama dipertahankan untuk pemulihan bila diperlukan.

Jangan mengetik nama nameserver buatan sendiri pada registrar. Nameserver standar Cloudflare ditetapkan oleh layanan. Nameserver dengan nama sendiri membutuhkan fitur yang tersedia pada paket tertentu.

## Cadangan dan kuota

Unduh cadangan JSON bisnis dari Pengaturan secara berkala. Untuk ekspor D1 lengkap melalui CLI resmi:

```sh
wrangler d1 export DB --remote --config wrangler.jsonc --output cadangan-tb-srb.sql
```

Simpan ekspor secara privat. Data D1 memuat informasi bisnis, referensi akun dan hash token sesi. Kredensial terolah pengguna berada pada proyek Supabase, sehingga salinan D1 tidak menjadi cadangan seluruh layanan autentikasi.

Pantau pemakaian Workers dan D1 pada akun Cloudflare serta status proyek Supabase. Paket gratis memiliki kuota dan Supabase dapat menjeda proyek tidak aktif. Source ini belum membuktikan SLA atau kapasitas beban toko. Persetujuan penggunaan tetap memerlukan UAT dan pemeriksaan perangkat sebenarnya.
