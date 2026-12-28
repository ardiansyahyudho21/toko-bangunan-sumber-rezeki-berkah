# TB SRB

Aplikasi kasir dan stok untuk Toko Bangunan Sumber Rezeki Berkah. Saya membuatnya untuk mata kuliah Proyek Software (IF04-PR), S1 Informatika, Universitas Insan Mahardika.

M. S. Ardiansyah Yudho (623C0007)

Alamat aplikasi: https://tb-srb.toko-bangunan-sumber-rezeki-berkah.workers.dev

## Fitur

- Kasir dan riwayat nota
- Daftar barang beserta fotonya
- Stok barang: Sell In (disetujui owner dulu), Sell Out, dan Retur Sell In
- BON (piutang pelanggan)
- Uang toko dan retur penjualan
- Buka dan tutup kasir
- Laporan penjualan, unduh ke Excel, dan cadangan data

Ada tiga peran pengguna: owner, Kepala Toko, dan kasir.

## Isi folder

| Folder | Isi |
| --- | --- |
| `public/` | Halaman web, gaya tampilan, dan foto barang |
| `worker/` | Server yang dipakai situs sekarang |
| `server/` | Kode server untuk dijalankan di komputer sendiri |
| `supabase/` | Skema database dan catatan pemindahannya |
| `drizzle/` | Skema database lama (Cloudflare D1) |
| `aplikasi-mobile/` | Aplikasi Android dan iPhone (Flutter) |
| `scripts/` | Skrip bantu, misalnya untuk mencadangkan data |
| `tests/` | Pengujian |
| `screenshot/` | Gambar untuk README ini |

## Teknologi

JavaScript, Cloudflare Workers, Supabase (PostgreSQL), dan Flutter untuk aplikasi HP.

## Menjalankan di komputer sendiri

Perlu Node.js 24.

```bash
npm install
SETUP_TOKEN=token-lokal npm run dev
```

Buka http://127.0.0.1:8790/aktivasi.html#token=token-lokal lalu buat password untuk akun `admin`. Datanya tersimpan di folder `data/` dan terpisah dari data toko.

Untuk menguji server:

```bash
npm test
```

Yang belum beres: server lokal masih versi lama, jadi beberapa halaman baru belum jalan penuh di sana. `npm run build` dan `npm run test:client` juga belum disesuaikan dengan susunan `public/` yang sekarang.

## Menayangkan perubahan

Push ke repo ini tidak mengubah situs. Situs baru berubah setelah perintah ini dijalankan:

```bash
npx wrangler deploy
```

Catatan pindah database, termasuk cara kembali ke D1, ada di [supabase/PINDAH.md](supabase/PINDAH.md).

Password dan kunci tidak disimpan di repo ini. Kalau perlu, tanyakan ke pengelola.

## Tampilan

Semua gambar memakai data contoh, bukan data asli toko.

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
