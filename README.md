# TB SRB

Aplikasi operasional toko bangunan milik M.S Ardiansyah. Y. Fitur meliputi kasir, katalog, persediaan, BON, kas/retur, shift, laporan, foto produk dan cadangan data.

Alamat aplikasi sementara **https://tb-srb.toko-bangunan-sumber-rezeki-berkah.workers.dev** (domain `tokobangunansrb.my.id` belum dipakai). Aplikasi disiapkan pada Cloudflare Workers, data toko pada D1, dan password disimpan sebagai hash PBKDF2 pada D1. Pengguna memasukkan username dan password melalui halaman TB SRB.

## Dokumentasi Proyek Software

Proyek ini mengikuti Buku Pedoman Proyek Software Informatika UIM (Rev01, 2026-09-28). Kerangka dokumen luaran ada di folder [docs](docs/): [checklist](docs/00-checklist-dokumen.md), [Project Charter](docs/01-project-charter.md), [PRD/SRS](docs/02-prd-srs.md), [Laporan Akhir](docs/03-laporan-akhir.md), [Buku Panduan](docs/04-buku-panduan-penggunaan.md), [Log Penggunaan AI](docs/05-log-penggunaan-ai.md), dan [Log Review Sprint](docs/06-log-review-sprint.md). Isi dokumen disusun sendiri oleh mahasiswa.

Penggunaan AI dalam proyek ini dicatat pada Log Penggunaan AI.

## Teknologi

Cloudflare Workers (backend dan hosting aset), Cloudflare D1 (basis data), hash password PBKDF2-SHA256 pada D1, JavaScript (Node.js 24 untuk build dan pengujian). Peran pengguna: owner dan kasir.

## Menjalankan dan menguji sumber

Gunakan Node.js 24.22.1 atau pembaruan keamanan yang kompatibel.

```sh
npm run build
npm test
npm run test:legacy
```

Pengujian Node memakai SQLite. UAT pengguna, uji beban, printer fisik dan perangkat toko tetap perlu dilaksanakan.

## Hosting

Panduan konfigurasi tersedia pada [HOSTING.md](HOSTING.md). Nama Worker khusus proyek ini adalah `tb-srb` dan database D1 adalah `tb-srb-db`. Source memakai `wrangler.jsonc` untuk sumber daya TB SRB saja.

Domain **https://tokobangunansrb.my.id** sudah terhubung ke Worker TB SRB melalui HTTPS. Alamat `www` diarahkan ke domain utama. Nameserver Hostinger telah diganti sesuai persetujuan pemilik dan zona Cloudflare aktif. Akun owner telah diaktifkan oleh pemilik dan sesi owner pada domain tersebut telah diperiksa. Alamat sementara Workers dinonaktifkan setelah pemeriksaan perpindahan hosting.

## Autentikasi dan penyimpanan

Owner awal memakai username `admin` dan nama tampilan `M.S Ardiansyah. Y`. Aktivasi dilindungi token acak yang disimpan sebagai secret server. Formulir aktivasi meminta pemilik membuat password minimal 8 karakter dan bukan password umum (misalnya `admin123`) atau sama dengan username. Aturan ini dipasang di aplikasi; layanan Supabase sendiri menerima minimal 6 karakter. Batas atas Supabase adalah 72 byte; karakter non-ASCII dapat memakai lebih dari satu byte.

Backend menyimpan hash password (PBKDF2-SHA256, 100.000 iterasi, salt acak per akun) dan sesi aplikasi pada tabel D1 terpisah dari data bisnis. Pengguna masuk memakai username TB SRB.

Cookie sesi bersifat HttpOnly, Secure dan SameSite Strict, dengan masa berlaku maksimal delapan jam. Logout mencabut sesi terkait. Perubahan password dan penonaktifan akun mencabut sesi akun yang bersangkutan. Perubahan password membutuhkan pemeriksaan password pengguna yang meminta tindakan; hanya owner yang dapat mengganti password akun lain.

Tidak ada pendaftaran publik. Owner menambahkan akun melalui Pengaturan. Cadangan JSON bisnis tidak membawa password, referensi kredensial atau token sesi. Reset/pemulihan data bisnis mempertahankan hak akses akun yang telah terdaftar.

Secret `SETUP_TOKEN` hanya dibutuhkan untuk aktivasi atau pemulihan owner dan boleh dihapus setelah aktivasi. Pemulihan owner: akun `admin` hasil migrasi dari Supabase (hash lama berawalan `supabase:`) membuat password baru lewat halaman aktivasi dengan `SETUP_TOKEN`; akun kasir direset owner lewat halaman Password akun. Identitas dari header browser atau localStorage tidak memberikan akses server. Backend memeriksa peran, harga, stok, idempotensi dan konflik perubahan data.

## Batas layanan

Paket gratis memiliki kuota. Kuota Workers tertentu berlaku per akun dan dipakai bersama Worker lain. Penggunaan nyata dan kebutuhan ketersediaan toko harus diperiksa sebelum mengandalkannya untuk operasional rutin.

## Rujukan

- [Cloudflare Workers](https://developers.cloudflare.com/workers/)
- [Cloudflare D1](https://developers.cloudflare.com/d1/)
- [Batas Workers](https://developers.cloudflare.com/workers/platform/limits/)
