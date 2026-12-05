# TB SRB

Aplikasi operasional toko bangunan milik M.S Ardiansyah. Y. Fitur meliputi kasir, katalog, persediaan, BON, uang toko/retur, shift, laporan, foto produk dan cadangan data.

Alamat aplikasi: **https://tb-srb.toko-bangunan-sumber-rezeki-berkah.workers.dev**. Aplikasi berjalan pada Cloudflare Workers, data toko pada D1, dan password disimpan sebagai hash PBKDF2 pada D1. Pengguna memasukkan username dan password melalui halaman TB SRB.

## Dokumentasi Proyek Software

Proyek ini mengikuti Buku Pedoman Proyek Software Informatika UIM (Rev01, 2026-09-28). Dokumen luaran ada di folder [docs](docs/): [checklist](docs/00-checklist-dokumen.md), [Project Charter](docs/01-project-charter.md), [PRD/SRS](docs/02-prd-srs.md), [Laporan Akhir](docs/03-laporan-akhir.md), [Buku Panduan](docs/04-buku-panduan-penggunaan.md), [Log Penggunaan AI](docs/05-log-penggunaan-ai.md), dan [Log Review Sprint](docs/06-log-review-sprint.md).

Penggunaan AI dalam proyek ini dicatat pada Log Penggunaan AI.

## Teknologi

Cloudflare Workers (backend dan hosting aset), Cloudflare D1 (basis data), hash password PBKDF2-SHA256 pada D1, JavaScript (Node.js 24 untuk build dan pengujian). Peran pengguna: owner dan kasir.

## Menjalankan dan menguji sumber

Gunakan Node.js 24.22.1 atau pembaruan keamanan yang kompatibel.

```sh
npm run build
npm test
npm run test:client
```

`npm test` menjalankan tes backend (`tests/`), `npm run test:client` menjalankan tes modul frontend (`tests/client/`). Hasil terbaru ada di [docs/hasil-pengujian.md](docs/hasil-pengujian.md). Pengujian Node memakai SQLite. UAT pengguna, uji beban, printer fisik dan perangkat toko tetap perlu dilaksanakan.

## Struktur folder

| Folder | Isi |
| --- | --- |
| `server/` | Worker Cloudflare: API bisnis, autentikasi, sesi, hash password. |
| `public/` | Halaman HTML, `css/` (base, layout, pages, themes, ui, print), `js/` (core, ui-base, ui-layout, modul per halaman), foto produk. |
| `drizzle/` | Migrasi skema D1. |
| `scripts/` | Build aset Cloudflare, cadangan dan impor data, persiapan token aktivasi. |
| `tests/` | Tes backend (`*.test.mjs`) dan tes modul frontend (`tests/client/`). |
| `docs/` | Dokumen proyek software dan catatan foto produk (`docs/foto-produk/`). |

## Hosting

Panduan konfigurasi tersedia pada [HOSTING.md](HOSTING.md). Nama Worker khusus proyek ini adalah `tb-srb` dan database D1 adalah `tb-srb-db`. Source memakai `wrangler.jsonc` untuk sumber daya TB SRB saja.

Setiap push ke branch `main` di GitHub (`ardiansyahyudho21/toko-bangunan-sumber-rezeki-berkah`) dibangun dan dideploy otomatis oleh Cloudflare Workers Builds (build `npm run build`, deploy `npx wrangler deploy`, `NODE_VERSION=24`).

## Autentikasi dan penyimpanan

Owner awal memakai username `admin` dan nama tampilan `M.S Ardiansyah. Y`. Aktivasi dilindungi token acak yang disimpan sebagai secret server. Formulir aktivasi meminta pemilik membuat password minimal 8 karakter dan bukan password umum (misalnya `admin123`) atau sama dengan username. Panjang maksimal 72 byte.

Backend menyimpan hash password (PBKDF2-SHA256, 100.000 iterasi, salt acak per akun) dan sesi aplikasi pada tabel D1 terpisah dari data bisnis. Pengguna masuk memakai username TB SRB.

Cookie sesi bersifat HttpOnly, Secure dan SameSite Strict, dengan masa berlaku maksimal delapan jam. Logout mencabut sesi terkait. Perubahan password dan penonaktifan akun mencabut sesi akun yang bersangkutan. Perubahan password membutuhkan pemeriksaan password pengguna yang meminta tindakan; hanya owner yang dapat mengganti password akun lain.

Tidak ada pendaftaran publik. Owner menambahkan akun melalui Pengaturan. Cadangan JSON bisnis tidak membawa password, referensi kredensial atau token sesi. Reset/pemulihan data bisnis mempertahankan hak akses akun yang telah terdaftar.

Secret `SETUP_TOKEN` hanya dibutuhkan untuk aktivasi atau pemulihan owner dan boleh dihapus setelah aktivasi. Pemulihan owner: password `admin` direset lewat halaman aktivasi dengan `SETUP_TOKEN` baru; akun kasir direset owner lewat halaman Password akun. Identitas dari header browser atau localStorage tidak memberikan akses server. Backend memeriksa peran, harga, stok, idempotensi dan konflik perubahan data.

## Batas layanan

Paket gratis memiliki kuota. Kuota Workers tertentu berlaku per akun dan dipakai bersama Worker lain. Penggunaan nyata dan kebutuhan ketersediaan toko harus diperiksa sebelum mengandalkannya untuk operasional rutin.

## Rujukan

- [Cloudflare Workers](https://developers.cloudflare.com/workers/)
- [Cloudflare D1](https://developers.cloudflare.com/d1/)
- [Batas Workers](https://developers.cloudflare.com/workers/platform/limits/)
