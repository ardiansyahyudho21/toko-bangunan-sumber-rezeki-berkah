# Hosting TB SRB pada Cloudflare

Aplikasi berjalan di Cloudflare Workers akun `ardiansyah.yudho21`: **https://tb-srb.toko-bangunan-sumber-rezeki-berkah.workers.dev**.

## Sumber daya

- Worker: `tb-srb`.
- D1: `tb-srb-db`, binding `DB`.
- Variabel `APP_ORIGIN`: alamat workers.dev di atas.
- Secret `SETUP_TOKEN`: hanya dipasang sementara saat aktivasi atau pemulihan owner, lalu dihapus.

Worker dan database proyek lain di akun yang sama tidak disentuh.

## Deploy otomatis

Worker tersambung ke GitHub `ardiansyahyudho21/toko-bangunan-sumber-rezeki-berkah` lewat Workers Builds:

| Pengaturan | Nilai |
|---|---|
| Branch produksi | `main` |
| Build | `npm run build` |
| Deploy | `npx wrangler deploy` |
| Variabel build | `NODE_VERSION=24` |

Setiap push ke `main` dideploy dalam sekitar satu menit. Versi sebelumnya dapat dikembalikan dari tab Deployments (Rollback). Sambungan dapat diputus di Settings > Builds.

Deploy manual tetap bisa:

```sh
npm run build
npx wrangler deploy --config wrangler.jsonc
```

## Basis data

Skema ada di `drizzle/`. Untuk database baru:

```sh
npx wrangler d1 migrations apply DB --remote --config wrangler.jsonc
```

Ekspor cadangan lengkap:

```sh
npx wrangler d1 export tb-srb-db --remote --output cadangan-tb-srb.sql
```

Ekspor memuat hash password dan hash token sesi, jadi simpan secara privat. Cadangan JSON bisnis dari menu Pengaturan tidak memuat data login.

Salinan SQLite lokal dari cadangan JSON:

```sh
node scripts/import-backup.mjs cadangan.json direktori-data-baru
```

## Aktivasi dan pemulihan owner

1. `npx wrangler secret put SETUP_TOKEN` dengan token acak yang panjang.
2. Pemilik membuka `/aktivasi.html#token=...` dan mengisi password sendiri.
3. `npx wrangler secret delete SETUP_TOKEN`.

Akun kasir direset oleh owner di Pengaturan.

## Kuota

Paket gratis Workers dan D1 memiliki kuota harian dan batas CPU per permintaan. Pantau pemakaian di dashboard sebelum mengandalkan aplikasi untuk operasional penuh.
