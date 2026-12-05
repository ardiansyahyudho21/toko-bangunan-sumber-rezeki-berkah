# TB SRB

Aplikasi web operasional untuk **Toko Bangunan Sumber Rezeki Berkah** yang mencakup pencatatan kasir, pengelolaan persediaan, piutang (BON), kas toko, dan laporan penjualan. Proyek ini disusun sebagai Proyek Software Program Studi S1 Informatika, Universitas Insan Mahardika (UIM).

Alamat produksi: https://tb-srb.toko-bangunan-sumber-rezeki-berkah.workers.dev

## Fitur Utama

- **Kasir & Riwayat Nota:** Pencatatan transaksi penjualan dengan penghitungan harga di server, pengurangan stok otomatis, dan pencegahan duplikasi (idempotensi).
- **Katalog & Foto Produk:** Pengelolaan master barang, kategori, satuan, harga beli/jual, stok minimum, serta foto produk.
- **Persediaan (Stok):** Pencatatan *Sell In* (pengajuan kasir dengan persetujuan *owner*), *Sell Out* otomatis dari kasir, *Retur Sell In* ke *supplier*, serta riwayat pergerakan stok per hari, bulan, atau tahun.
- **BON / Piutang:** Pencatatan transaksi berutang dan pelunasan cicilan per pelanggan.
- **Uang Toko & Retur:** Pencatatan kas masuk/keluar di luar penjualan dan retur penjualan pelanggan.
- **Buka / Tutup Kasir:** Pencatatan modal awal *shift*, rincian uang laci, dan perhitungan selisih saat tutup kasir.
- **Laporan & Cadangan Data:** Ringkasan penjualan, ekspor Excel, serta unduh/pulihkan cadangan data bisnis dalam format JSON (tanpa data kredensial).

## Teknologi

- **Backend & Hosting:** Cloudflare Workers (API dan aset statis)
- **Basis Data:** Cloudflare D1 (SQLite)
- **Bahasa:** JavaScript (ES Modules)
- **Build & Pengujian:** Node.js 24, Wrangler 4

## Struktur Proyek

```text
.
├── docs/          # Dokumen proyek (Project Charter, PRD/SRS, log, pengujian)
├── drizzle/       # Skema migrasi SQL untuk Cloudflare D1
├── public/        # Antarmuka web statis (HTML, CSS, JS, dan aset gambar)
├── scripts/       # Skrip build, backup, dan persiapan lingkungan
├── server/        # Logika API, autentikasi, dan worker Cloudflare
├── tests/         # Pengujian otomatis backend, API, dan klien (tests/client/)
├── HOSTING.md     # Panduan konfigurasi Cloudflare Workers & D1
└── wrangler.jsonc # Konfigurasi deployment Wrangler
```

## Menjalankan dan Menguji

Pastikan **Node.js 24** sudah terpasang, lalu jalankan perintah berikut dari direktori utama:

```bash
# Membangun aset produksi
npm run build

# Menjalankan pengujian backend & API (SQLite)
npm test

# Menjalankan pengujian logika bisnis sisi klien
npm run test:client
```

## Deployment

Aplikasi ditayangkan ke Cloudflare Workers (`tb-srb`) dengan basis data D1 (`tb-srb-db`). Panduan konfigurasi lengkap tersedia di [HOSTING.md](HOSTING.md).

```bash
npm run build
npx wrangler deploy
```

## Keamanan & Hak Akses

- **Pembagian Peran:** Terdiri dari peran *Owner* (akses penuh termasuk katalog, persetujuan *Sell In*, laporan, akun, dan cadangan) dan *Kasir* (transaksi kasir, pengajuan *Sell In*, BON, kas/retur, dan *shift*).
- **Autentikasi:** Kata sandi minimal 8 karakter, disimpan menggunakan hash `PBKDF2-SHA256` (100.000 iterasi dengan *salt* acak per akun).
- **Sesi:** Menggunakan cookie `HttpOnly`, `Secure`, dan `SameSite=Strict` dengan masa berlaku maksimal 8 jam serta pembatasan percobaan login.
- **Aktivasi:** Tidak ada pendaftaran publik. Aktivasi dan pemulihan akun *owner* dilindungi `SETUP_TOKEN` pada *secret* server yang dihapus setelah digunakan.
