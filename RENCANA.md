# Rencana selanjutnya

Diperbarui 30 Desember 2026.

## Tujuan

Aplikasi kasir dan stok yang mudah dipakai owner, Kepala Toko, dan kasir di HP, tablet, dan komputer, dengan data yang tersimpan rapi di Supabase.

## Sudah selesai

- Tampilan HP, tablet, dan komputer dirapikan
- Data toko dipindahkan ke Supabase
- Alur kasir, bukti QRIS, persetujuan harga, dan unduhan Excel
- README dan gambar tampilan

## Berikutnya

1. Samakan server lokal (`server/`) dengan server yang dipakai situs (`worker/`), supaya semua halaman bisa dicoba di komputer sendiri.
2. Perbaiki `npm run test:client` dan `npm run build` agar sesuai dengan susunan `public/` yang sekarang.
3. Uji aplikasi HP (`aplikasi-mobile/`) langsung di Android dan iPhone.
4. Coba pemulihan data dari berkas cadangan, lalu catat langkahnya.

## Ditunda

- Pembayaran QRIS otomatis. Untuk sekarang kasir memeriksa bukti pembayaran sendiri.
