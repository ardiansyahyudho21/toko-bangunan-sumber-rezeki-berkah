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

JavaScript, Cloudflare Workers, Supabase (PostgreSQL) lewat Hyperdrive, Wrangler, Node.js 24.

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

## Aplikasi HP

Folder `aplikasi-mobile/` berisi aplikasi Flutter untuk Android dan iPhone. Cara uji dan rakit ada di `aplikasi-mobile/README.md`.

## Deploy

Aplikasi jalan di Cloudflare Workers (`tb-srb`) dengan database Supabase (proyek `tb-srb`). Cara pindah dan cara kembali ke D1 ada di `supabase/PINDAH.md`. Push ke repo ini tidak otomatis tayang. Deploy manual:

```bash
npx wrangler deploy
```

Yang dipakai situs adalah `public/` dan `worker/worker.js` (hasil bundle server). Isi `server/`, `scripts/`, dan `tests/` adalah versi lama sebelum bundle ini, jadi `npm run build`, `npm run dev`, dan tes klien belum cocok dengan `public/` yang sekarang.

Database D1 (untuk uji lokal) disiapkan dengan:

```bash
npx wrangler d1 migrations apply DB --remote
```

`SETUP_TOKEN` hanya dipasang sementara (`npx wrangler secret put SETUP_TOKEN`) saat aktivasi owner pertama, lalu dihapus lagi.

## Tampilan

Gambar diambil dari data contoh, bukan data toko.

### Komputer

![Halaman masuk](screenshot/login.jpg)
![Dashboard owner](screenshot/dashboard.jpg)
![Kasir](screenshot/kasir.jpg)

### iPad

| iPad vertikal | iPad horizontal |
| :---: | :---: |
| <img src="screenshot/ipad-login-tegak.jpg" width="240" alt="Halaman masuk di iPad vertikal"> | <img src="screenshot/ipad-login-datar.jpg" width="498" alt="Halaman masuk di iPad horizontal"> |
| <img src="screenshot/ipad-kasir-tegak.jpg" width="240" alt="Kasir di iPad vertikal"> | <img src="screenshot/ipad-kasir-datar.jpg" width="498" alt="Kasir di iPad horizontal"> |
| <img src="screenshot/ipad-beranda-tegak.jpg" width="240" alt="Beranda owner di iPad vertikal"> | <img src="screenshot/ipad-beranda-datar.jpg" width="498" alt="Beranda owner di iPad horizontal"> |

### HP

| Halaman masuk | Beranda owner | Beranda Kepala Toko |
| --- | --- | --- |
| <img src="screenshot/hp-login.jpg" width="240" alt="Halaman masuk di HP"> | <img src="screenshot/hp-beranda.jpg" width="240" alt="Beranda owner di HP"> | <img src="screenshot/hp-kepala.jpg" width="240" alt="Beranda Kepala Toko di HP"> |

| Kasir | Cari barang | Keranjang |
| --- | --- | --- |
| <img src="screenshot/hp-kasir.jpg" width="240" alt="Kasir di HP"> | <img src="screenshot/hp-cari.jpg" width="240" alt="Pencarian barang di HP"> | <img src="screenshot/hp-keranjang.jpg" width="240" alt="Keranjang di HP"> |

| Metode bayar | Riwayat nota | Daftar barang |
| --- | --- | --- |
| <img src="screenshot/hp-bayar.jpg" width="240" alt="Metode bayar di HP"> | <img src="screenshot/hp-riwayat.jpg" width="240" alt="Riwayat nota di HP"> | <img src="screenshot/hp-barang.jpg" width="240" alt="Daftar barang di HP"> |

| Menu di dalam kartu | Laporan penjualan | Profil |
| --- | --- | --- |
| <img src="screenshot/hp-menu.jpg" width="240" alt="Menu laporan di HP"> | <img src="screenshot/hp-laporan.jpg" width="240" alt="Laporan penjualan di HP"> | <img src="screenshot/hp-profil.jpg" width="240" alt="Profil di HP"> |
