// Memberi tanda versi (?v=...) pada alamat CSS dan JS di semua halaman, dihitung dari isi berkasnya.
// Berkas yang tidak berubah tetap memakai alamat lama, jadi browser tidak mengunduh ulang.
// Awalan 'srb2:' harus sama dengan pemeriksaan di worker (isiCocok).
// Jalankan sebelum commit: node scripts/cap-versi.mjs [folder public]
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dasar = process.argv[2] || fileURLToPath(new URL('../public', import.meta.url)), sidik = new Map();
const versi = berkas => {
  if (!sidik.has(berkas)) sidik.set(berkas, createHash('sha256').update('srb2:').update(readFileSync(berkas)).digest('hex').slice(0, 10));
  return sidik.get(berkas);
};
let ubah = 0;
for (const nama of readdirSync(dasar).filter(n => n.endsWith('.html'))) {
  const letak = path.join(dasar, nama), lama = readFileSync(letak, 'utf8');
  const baru = lama.replace(/((?:src|href)=")(\/?(?:css|js)\/[^"?]+\.(?:css|js))(?:\?v=[0-9a-f]+)?"/g, (utuh, awal, alamat) => {
    const berkas = path.join(dasar, alamat);
    if (!existsSync(berkas)) throw new Error(nama + ': berkas ' + alamat + ' tidak ada');
    return awal + alamat + '?v=' + versi(berkas) + '"';
  });
  if (baru !== lama) { writeFileSync(letak, baru); ubah++; }
}
console.log('Versi ' + sidik.size + ' berkas dicatat, ' + ubah + ' halaman diperbarui.');
