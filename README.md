# TB SRB

Aplikasi kasir dan stok barang untuk Toko Bangunan Sumber Rezeki Berkah. Dibuat untuk tugas Proyek Software (IF04-PR) Program Studi S1 Informatika, Universitas Insan Mahardika.

- Nama: M. S. Ardiansyah Yudho
- NPM: 623C0007
- Demo: https://tb-srb.toko-bangunan-sumber-rezeki-berkah.workers.dev

## Fitur

- Kasir dan riwayat nota
- Katalog barang dan foto produk
- Stok barang: Sell In (perlu approve owner), Sell Out, Retur Sell In
- BON / piutang pelanggan
- Uang toko dan retur penjualan
- Buka / tutup kasir
- Laporan penjualan, ekspor Excel, cadangan data JSON
- Dua peran: owner dan kasir

## Teknologi

JavaScript, Cloudflare Workers, Cloudflare D1 (SQLite), Wrangler, Node.js 24.

## Menjalankan di lokal

Butuh Node.js 24.

```bash
npm install
SETUP_TOKEN=token-lokal npm run dev
```

Buka http://127.0.0.1:8790/aktivasi.html#token=token-lokal untuk membuat password akun owner (`admin`), lalu masuk lewat halaman utama. Data lokal disimpan di folder `data/`.

Pengujian:

```bash
npm test
npm run test:client
```

## Deploy

Aplikasi jalan di Cloudflare Workers (`tb-srb`) dengan database D1 (`tb-srb-db`). Setiap push ke `main` otomatis di-build dan di-deploy lewat Workers Builds. Deploy manual:

```bash
npm run build
npx wrangler deploy
```

Database baru disiapkan dengan:

```bash
npx wrangler d1 migrations apply DB --remote
```

`SETUP_TOKEN` hanya dipasang sementara (`npx wrangler secret put SETUP_TOKEN`) saat aktivasi owner pertama, lalu dihapus lagi.

## Tampilan

![Halaman masuk](screenshot/login.jpg)
![Dashboard owner](screenshot/dashboard.jpg)
![Kasir](screenshot/kasir.jpg)
