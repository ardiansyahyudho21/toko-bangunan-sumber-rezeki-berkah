# TB SRB

Aplikasi operasional toko bangunan milik M.S Ardiansyah. Y. Fitur meliputi kasir, katalog, persediaan, BON, kas/retur, shift, laporan, foto produk dan cadangan data.

Alamat tujuan tetap **https://tokobangunansrb.my.id**. Aplikasi disiapkan pada Cloudflare Workers, data toko pada D1, dan pemeriksaan password pada Supabase Auth. Pengguna memasukkan username dan password melalui halaman TB SRB.

## Menjalankan dan menguji sumber

Gunakan Node.js 24.22.1 atau pembaruan keamanan yang kompatibel.

```sh
npm run build
npm test
npm run test:legacy
```

Pengujian Node memakai SQLite dan mencakup simulasi respons layanan Supabase. Pengujian pada layanan Supabase yang baru dibuat juga telah dijalankan menggunakan akun uji yang kemudian dibersihkan. UAT pengguna, uji beban, printer fisik dan perangkat toko tetap perlu dilaksanakan.

## Hosting

Panduan konfigurasi tersedia pada [HOSTING.md](HOSTING.md). Nama Worker khusus proyek ini adalah `tb-srb` dan database D1 adalah `tb-srb-db`. Source memakai `wrangler.jsonc` untuk sumber daya TB SRB saja.

Domain **https://tokobangunansrb.my.id** sudah terhubung ke Worker TB SRB melalui HTTPS. Alamat `www` diarahkan ke domain utama. Nameserver Hostinger telah diganti sesuai persetujuan pemilik dan zona Cloudflare aktif. Akun owner telah diaktifkan oleh pemilik dan sesi owner pada domain tersebut telah diperiksa. Alamat sementara Workers dinonaktifkan setelah pemeriksaan perpindahan hosting.

## Autentikasi dan penyimpanan

Owner awal memakai username `admin` dan nama tampilan `M.S Ardiansyah. Y`. Aktivasi dilindungi token acak yang disimpan sebagai secret server. Formulir aktivasi meminta pemilik membuat password minimal 6 karakter, mengikuti kebijakan layanan saat ini. Batas atas Supabase adalah 72 byte; karakter non-ASCII dapat memakai lebih dari satu byte.

Supabase menyimpan dan memeriksa password. Backend menyimpan referensi akun Supabase dan sesi aplikasi pada tabel D1 terpisah dari data bisnis. Referensi akun memakai alamat teknis acak di bawah `accounts.tokobangunansrb.my.id`; pengguna tetap masuk memakai username TB SRB. Alamat teknis ini tidak digunakan untuk pengiriman email.

Cookie sesi bersifat HttpOnly, Secure dan SameSite Strict, dengan masa berlaku maksimal delapan jam. Logout mencabut sesi terkait. Perubahan password dan penonaktifan akun mencabut sesi akun yang bersangkutan. Perubahan password membutuhkan pemeriksaan password pengguna yang meminta tindakan; hanya owner yang dapat mengganti password akun lain.

Pendaftaran publik dan login anonim pada proyek Supabase TB SRB dinonaktifkan. Owner menambahkan akun melalui Pengaturan. Cadangan JSON bisnis tidak membawa password, referensi kredensial atau token sesi. Reset/pemulihan data bisnis mempertahankan hak akses akun yang telah terdaftar.

Worker produksi hanya menerima provider Supabase. Provider password lokal dan adapter SQLite dipakai untuk pengujian; identitas dari header browser atau localStorage tidak memberikan akses server. Backend memeriksa peran, harga, stok, idempotensi dan konflik perubahan data.

## Batas layanan

Paket gratis memiliki kuota. Kuota Workers tertentu berlaku per akun dan dipakai bersama Worker lain. Supabase Free dapat dijeda setelah satu minggu tidak aktif. Penggunaan nyata dan kebutuhan ketersediaan toko harus diperiksa sebelum mengandalkannya untuk operasional rutin.

## Rujukan

- [Cloudflare Workers](https://developers.cloudflare.com/workers/)
- [Cloudflare D1](https://developers.cloudflare.com/d1/)
- [Supabase Auth](https://supabase.com/docs/guides/auth)
- [Batas Workers](https://developers.cloudflare.com/workers/platform/limits/)
- [Paket Supabase](https://supabase.com/pricing)
