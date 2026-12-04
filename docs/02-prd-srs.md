# PRD/SRS (Bab 9.1)

## 1. Pendahuluan
TB SRB adalah aplikasi web untuk kasir, persediaan, BON, dan laporan penjualan satu toko bangunan. Istilah: BON adalah penjualan berutang; shift adalah masa kerja kasir dari buka sampai tutup kasir; owner adalah pemilik dengan akses penuh.

## 2. Pengguna dan Product Owner
Owner mengelola barang, harga, akun, laporan, dan cadangan. Kasir mencatat penjualan, BON, uang toko, dan retur selama shift. Product Owner adalah pemilik toko.

## 3. Alur Bisnis
Kasir membuka shift, memilih barang, menerima pembayaran (tunai, transfer, QRIS, atau BON), lalu mencetak nota. Stok berkurang saat nota disimpan. Barang datang dicatat sebagai stok masuk. Pada akhir hari kasir menutup shift dan menghitung uang laci. Owner memantau laporan dan piutang.

## 4. Kebutuhan Fungsional
| ID | Kebutuhan | Peran |
|----|-----------|-------|
| FR-01 | Masuk dan keluar dengan username dan password | Semua |
| FR-02 | Aktivasi owner, tambah akun kasir, ganti password | Owner |
| FR-03 | Katalog barang, harga, satuan, foto | Owner |
| FR-04 | Kasir, harga dihitung server, stok berkurang otomatis | Kasir, Owner |
| FR-05 | Stok masuk, restok, stok menipis | Owner |
| FR-06 | BON dan cicilan piutang | Kasir, Owner |
| FR-07 | Uang masuk/keluar toko dan retur barang | Kasir, Owner |
| FR-08 | Buka dan tutup kasir | Kasir, Owner |
| FR-09 | Riwayat nota | Kasir, Owner |
| FR-10 | Laporan penjualan dan ekspor Excel | Owner |
| FR-11 | Cadangan dan pemulihan data | Owner |

Kriteria penerimaan: fungsi berjalan untuk peran yang berhak, data tersimpan di D1, peran yang tidak berhak ditolak server.

## 5. Kebutuhan Non-Fungsional
- Password minimal 8 karakter, disimpan sebagai hash PBKDF2-SHA256 100.000 iterasi.
- Sesi cookie HttpOnly, Secure, SameSite Strict, maksimal 8 jam; percobaan login dibatasi.
- Peran diperiksa di server; harga beli disembunyikan dari kasir.
- Server memeriksa harga, stok, idempotensi, dan konflik perubahan data.
- Tayang di Cloudflare Workers; dapat dipakai di laptop dan HP.

## 6. Rancangan Sistem
Cloudflare Worker (`server/worker.mjs`) melayani halaman dan API. Data bisnis disimpan di D1 tabel `app_records` dengan revisi di `app_meta`; login di `auth_credentials` dan `auth_sessions`. Tampilan berupa HTML, CSS, dan JavaScript di `public/`.

## 7. Rencana Rilis
Rilis produksi: https://tb-srb.toko-bangunan-sumber-rezeki-berkah.workers.dev. Setiap push ke branch `main` di GitHub dideploy otomatis oleh Cloudflare Workers Builds.
