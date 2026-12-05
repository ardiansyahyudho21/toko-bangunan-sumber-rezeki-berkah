# Audit dan perbaikan tampilan mobile TB SRB

Pemeriksaan browser dilakukan pada 8 November 2026. Fokus pemeriksaan adalah menemukan pekerjaan utama, mencari barang, membuka rincian, melihat petunjuk barang masuk dan menavigasi menu. Ini pemeriksaan antarmuka oleh pengembang, belum pengujian penerimaan bersama pengguna toko.

| Temuan | Perbaikan |
| --- | --- |
| Menu pekerjaan baru dimulai sekitar 1.009 piksel dari atas pada layar 390 piksel. Pengguna perlu melewati ringkasan dan pengingat. | Menu dipindahkan setelah pencarian; awal menu sekitar 354 piksel. Tiga pekerjaan utama ditampilkan lebih dahulu. |
| Sembilan menu langsung tampil bersama ringkasan panjang. | Tiga menu utama: kasir, barang/stok, dan barang masuk. Menu lain serta ringkasan tambahan dibuka saat diperlukan. |
| Daftar barang memakai banyak kolom tabel. | Mobile memakai kartu foto, nama, harga jual, jumlah stok beserta satuan, dan kondisi stok. Desktop tetap memakai tabel. |
| Formulir barang menampilkan banyak kolom sekaligus. | Kolom dasar ditampilkan lebih dahulu. Merek, varian, ukuran, batas minimum, lokasi dan foto berada di bagian detail tambahan. |
| Pengingat penyimpanan dan informasi server berulang di setiap halaman. | Banner informasi rutin disembunyikan pada HP. Peringatan bahwa pengguna hanya boleh melihat tetap ditampilkan. Cadangan tetap tersedia melalui bagian ringkasan dan Pengaturan. |
| Beberapa nama menu singkat kurang menjelaskan pekerjaan. | Nama seperti Piutang pelanggan, Riwayat penjualan dan Stok masuk dipakai pada navigasi mobile. Tautan penggantian password tersedia di menu tambahan. |
| Pilihan perilaku kasir menambah kepadatan layar. | Pilihan tampilan kasir diletakkan dalam bagian yang dapat dibuka. Tahap barang, keranjang dan pembayaran tetap dipertahankan. |

## Hasil pemeriksaan

- Pencarian Semen Gresik menampilkan satu barang yang sesuai.
- Kartu menampilkan harga Rp66.000 per sak dan stok 9 sak pada saat pemeriksaan; nilai mengikuti data yang tersimpan.
- Tombol rincian membuka formulir barang; pemeriksaan ditutup dengan Batal tanpa menyimpan.
- Menu tambahan dapat dibuka dan ditutup, termasuk tautan password akun.
- Beranda dan katalog tidak meluap horizontal pada lebar 360 dan 390 piksel.
- Saat kembali ke desktop 1710 piksel, susunan desktop dikembalikan dan komponen kartu khusus mobile dilepas.
- Draf kasir yang sudah ada tetap tersedia. Tidak dibuat transaksi uji, tidak diubah kuantitas keranjang, dan tidak disimpan perubahan stok pada pemeriksaan ini.
- 22 tes backend lulus. Aturan bisnis dan data tidak diubah oleh perbaikan antarmuka.

## Pemeriksaan lanjutan bersama pengguna

Minta owner dan kasir mencoba mencari satu barang, memeriksa stok, menjelaskan letak barang masuk, serta mengikuti tahap penjualan pada data uji. Catat titik kebingungan dan hasil penggunaan printer. Kemudahan bagi pengguna awam tetap perlu dikonfirmasi melalui percobaan langsung tersebut.
