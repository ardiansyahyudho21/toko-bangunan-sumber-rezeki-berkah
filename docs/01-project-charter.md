# Project Charter (Lampiran 10)

Disetujui Dosen Pembimbing dan Product Owner. Tanda tangan dibubuhkan pada dokumen cetak.

| Bagian | Isi |
|--------|-----|
| Nama Proyek/Aplikasi | TB SRB, Sistem Informasi Kasir, Persediaan, dan Laporan Penjualan Toko Bangunan Sumber Rezeki Berkah |
| Nama Tim | Individual (M. S. Ardiansyah Yudho) |
| Dosen Pembimbing | 1. Indra Surya Permana; 2. Ahmad Ngiliyun |
| Product Owner/Mitra | Pemilik Toko Bangunan Sumber Rezeki Berkah |
| Jalur Tema | Jalur 2 (Mandiri/Umum) |
| Latar Belakang dan Masalah | Penjualan, stok, dan piutang dicatat manual sehingga rawan selisih dan laporan lambat tersedia. |
| Tujuan Proyek | Aplikasi web yang mencatat transaksi kasir dengan stok berkurang otomatis, mengelola BON, uang toko, retur, shift kasir, dan laporan, dengan akses berdasarkan peran. Seluruh tes otomatis lulus dan aplikasi tayang di Cloudflare Workers. |
| Ruang Lingkup | Termasuk: kasir, katalog, persediaan, BON, uang toko dan retur, buka/tutup kasir, riwayat nota, laporan, foto produk, cadangan, login dua peran. Tidak termasuk: pembayaran digital, akuntansi, multi cabang. |
| Luaran (Deliverables) | Aplikasi web, kode sumber di GitHub, Project Charter, PRD/SRS, Laporan Akhir, Buku Panduan Penggunaan, Log Penggunaan AI, Log Review Sprint. |
| Pemangku Kepentingan | Pemilik toko, kasir, dosen pembimbing, mahasiswa pengembang. |
| Tim dan Peran | M. S. Ardiansyah Yudho, NPM 623c0007, pengembang tunggal (analis, perancang, pemrogram, penguji). |
| Milestone dan Jadwal | Sprint 1: 8 November 2026 (pembuatan aplikasi). Sprint 2: 4 Desember 2026 (keamanan, dokumen, penayangan, perapian tampilan). |
| Teknologi (Tech Stack) | JavaScript, Cloudflare Workers, Cloudflare D1 (SQLite), Wrangler, Node.js 24, Git dan GitHub. |
| Asumsi dan Batasan | Toko memiliki perangkat dengan peramban dan internet. Paket gratis Cloudflare memiliki kuota. UAT bergantung pada ketersediaan pengguna toko. |
| Risiko Awal dan Mitigasi | Kuota paket gratis terlampaui: pantau kuota. Kehilangan data: cadangan JSON dan ekspor SQL. Akses tidak sah: hash password, sesi aman, pemeriksaan peran di server. |
| Kriteria Keberhasilan | Fitur FR-01 sampai FR-11 berjalan, tes otomatis lulus, UAT diterima pemilik, aplikasi dapat diakses di alamat produksi. |
| Persetujuan | Pada dokumen cetak. |
