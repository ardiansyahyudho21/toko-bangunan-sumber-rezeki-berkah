// Memindahkan data toko dari Cloudflare D1 ke Supabase. D1 hanya dibaca, tidak pernah diubah.
//   node supabase/pindah.mjs            salin data, lalu cocokkan baris demi baris
//   node supabase/pindah.mjs --hyperdrive    sama, lalu buat jalur Hyperdrive yang dipakai aplikasi
// Alamat Supabase diketik langsung di Terminal, tidak terlihat dan tidak disimpan ke berkas.
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import readline from 'node:readline';
import { Writable } from 'node:stream';
import { promisify } from 'node:util';
import postgres from 'postgres';
import { pgDatabase } from '../server/pg.mjs';

const jalan = promisify(execFile), WRANGLER = process.env.WRANGLER || 'wrangler', AKUN = (process.env.AKUN ?? '--profile tb-srb').split(' ').filter(Boolean);
const D1 = (process.env.D1 || '--remote').split(' ');
const env = { ...process.env, WRANGLER_HIDE_BANNER: 'true', SUPABASE_DB_URL: '' };
const berhenti = pesan => { console.log('\nBERHENTI: ' + pesan); process.exit(1); };

// Sesi login dan hitungan percobaan tidak disalin: setiap orang cukup masuk ulang satu kali.
const TABEL = {
  app_meta: { kunci: 'id', per: 10 }, app_records: { kunci: 'key', per: 500 }, server_events: { kunci: 'id', per: 2000 },
  auth_credentials: { kunci: 'username', per: 500 }, auth_recovery: { kunci: 'username', per: 500, bolehKosong: true }, payment_proofs: { kunci: 'no', per: 15, bolehKosong: true }
};
const teks = v => v === null || v === undefined ? null : String(v);
const sidik = (baris, kolom) => createHash('sha256').update(JSON.stringify(baris.map(b => kolom.map(k => teks(b[k]))))).digest('hex');
const urut = (baris, kunci) => [...baris].sort((a, b) => { const x = String(a[kunci]), y = String(b[kunci]); return x < y ? -1 : x > y ? 1 : 0; });

async function d1(sql) {
  try {
    const { stdout } = await jalan(WRANGLER, ['d1', 'execute', 'tb-srb-db', ...D1, ...AKUN, '--json', '--command', sql], { env, encoding: 'utf8', maxBuffer: 1 << 29 });
    return JSON.parse(stdout.slice(stdout.indexOf('[')))[0].results;
  } catch (e) {
    const pesan = String(e.stdout || '') + String(e.stderr || '');
    if (/7403|10000|not authorized|Authentication/i.test(pesan)) berhenti('akun Cloudflare ini belum diberi izin membaca database D1. Lihat langkah 1 di supabase/PINDAH.md.');
    throw Error('D1 tidak bisa dibaca: ' + pesan.slice(0, 300));
  }
}
async function bacaD1(tabel, { per, bolehKosong }) {
  if (bolehKosong && !(await d1(`SELECT name FROM sqlite_master WHERE type='table' AND name='${tabel}'`)).length) return [];
  const semua = [];
  for (let terakhir = 0; ;) {
    const hal = await d1(`SELECT rowid AS "_r",* FROM ${tabel} WHERE rowid>${terakhir} ORDER BY rowid LIMIT ${per}`);
    for (const { _r, ...b } of hal) { semua.push(b); terakhir = _r; }
    if (hal.length < per) return semua;
  }
}
function tanya(pertanyaan) {
  let bisu = false;
  const rl = readline.createInterface({ input: process.stdin, output: new Writable({ write(c, e, cb) { if (!bisu) process.stdout.write(c, e); cb(); } }), terminal: true });
  return new Promise(ok => { rl.on('SIGINT', () => berhenti('dibatalkan.')); rl.question(pertanyaan, j => { process.stdout.write('\n'); rl.close(); ok(j.trim()); }); bisu = true; });
}

let alamat = process.env.SUPABASE_DB_URL || await tanya('Tempel alamat Supabase (Connect > Transaction pooler). Tidak akan terlihat, lalu Enter:\n> ');
if (!/^postgres(ql)?:\/\/\S+@\S+/.test(alamat)) berhenti('itu bukan alamat database. Harus diawali postgresql://');
const TANDA = /\[YOUR-[A-Z-]*PASSWORD\]/;
if (TANDA.test(alamat)) {
  const sandi = await tanya('Ketik password database Supabase. Tidak akan terlihat, lalu Enter:\n> ');
  if (!sandi) berhenti('password kosong.');
  alamat = alamat.replace(TANDA, () => encodeURIComponent(sandi));
}
const sql = postgres(alamat, { max: 1, prepare: false, onnotice: () => {}, connect_timeout: 20, ssl: /@(127\.0\.0\.1|localhost)[:/]/.test(alamat) ? false : 'require' });
try {
  let ada;
  try { [{ ada }] = await sql`select to_regclass('public.app_meta') is not null as ada`; }
  catch (e) { berhenti('Supabase menolak sambungan (' + (e.code || e.name) + '). Periksa alamat dan password.'); }

  console.log('Membaca data toko dari D1...');
  const revisi = async () => JSON.stringify((await d1('SELECT revision,nonce FROM app_meta WHERE id=1'))[0]);
  const awal = await revisi(), data = {};
  for (const [t, o] of Object.entries(TABEL)) data[t] = await bacaD1(t, o);
  if (await revisi() !== awal) berhenti('ada transaksi masuk saat data disalin. Tidak ada yang berubah. Jalankan ulang.');
  if (!data.app_records.length || !data.auth_credentials.length) berhenti('data di D1 kosong, tidak ada yang disalin.');

  await sql.begin(async tx => {
    if (!ada) await tx.unsafe(readFileSync(new URL('./skema.sql', import.meta.url), 'utf8').replace(/^(begin|commit);$/gm, ''));
    await tx.unsafe(readFileSync(new URL('./skema-2.sql', import.meta.url), 'utf8'));
    // Pengaman: jangan pernah menimpa Supabase yang sudah dipakai toko.
    const [{ sesi }] = await tx`select count(*)::int as sesi from auth_sessions`, [akhir] = await tx`select id,at,actor,operation,revision from server_events order by id desc limit 1`;
    const sama = !akhir || data.server_events.some(e => ['id', 'at', 'actor', 'operation', 'revision'].every(k => String(e[k]) === String(akhir[k])));
    if (sesi || !sama) throw Error('SUDAH_DIPAKAI');
    await tx.unsafe('truncate ' + Object.keys(TABEL).join(','));
    for (const [t, { per }] of Object.entries(TABEL)) for (let i = 0; i < data[t].length; i += per)
      await tx.unsafe(`insert into ${t} select * from jsonb_populate_recordset(null::${t}, ($1::text)::jsonb)`, [JSON.stringify(data[t].slice(i, i + per))]);
    await tx.unsafe("select setval(pg_get_serial_sequence('server_events','id'), coalesce((select max(id) from server_events),0)+1, false)");
    // Setiap baris dan kolom dicocokkan sebelum disimpan. Bila ada satu saja yang beda, semuanya dibatalkan.
    for (const [t, { kunci }] of Object.entries(TABEL)) {
      const hasil = await tx.unsafe(`select * from ${t}`), kolom = data[t].length ? Object.keys(data[t][0]) : [];
      if (hasil.length !== data[t].length || sidik(urut(hasil, kunci), kolom) !== sidik(urut(data[t], kunci), kolom)) throw Error('BEDA ' + t);
      console.log('  ' + t.padEnd(17) + String(hasil.length).padStart(6) + ' baris, isinya sama');
    }
  });
  console.log('Selesai. Revisi data: ' + JSON.parse(awal).revision);
} catch (e) {
  berhenti(e.message === 'SUDAH_DIPAKAI' ? 'Supabase ini sudah dipakai toko, jadi tidak boleh ditimpa.' : e.message.startsWith('BEDA') ? 'isi tabel ' + e.message.slice(5) + ' tidak sama. Penyalinan dibatalkan seluruhnya.' : 'penyalinan gagal dan dibatalkan seluruhnya: ' + e.message.replaceAll(alamat, '[alamat]'));
} finally { await sql.end({ timeout: 5 }); }

// Uji sambungan memakai pintu yang sama dengan aplikasi. Perintah tulis dijalankan dengan tanda palsu, jadi tidak ada baris yang berubah.
{
  const db = pgDatabase(alamat), jaga = 'EXISTS (SELECT 1 FROM app_meta WHERE id=1 AND nonce=?)', palsu = 'uji-sambungan', ms = [];
  try {
    for (let i = 0; i < 6; i++) { const t = performance.now(); await db.batch([db.prepare('SELECT revision FROM app_meta WHERE id=1')]); ms.push(performance.now() - t); }
    const t = performance.now(), [meta, isi] = await db.batch([db.prepare('SELECT revision,nonce,updated_at FROM app_meta WHERE id=1'), db.prepare('SELECT kind,idx,payload FROM app_records ORDER BY kind,idx')]), penuh = performance.now() - t;
    const tulis = await db.batch([
      db.prepare('UPDATE app_meta SET revision=?,nonce=?,updated_at=? WHERE id=1 AND revision=? AND nonce=?').bind(1, palsu, 1, -1, palsu),
      db.prepare(`DELETE FROM app_records WHERE key IN (SELECT value FROM json_each(?)) AND ${jaga}`).bind('["x"]', palsu),
      db.prepare(`INSERT INTO server_events(at,actor,operation,revision) SELECT ?,?,?,? WHERE ${jaga}`).bind(Date.now(), 'uji', 'uji', 1, palsu)]);
    if (tulis.some(x => x.meta.changes !== 0) || typeof meta.results[0].updated_at !== 'number') throw Error('jawaban tidak sesuai');
    console.log(`Uji sambungan aplikasi: baik. ${isi.results.length} baris terbaca dalam ${penuh.toFixed(0)} ms, cek kecil ${ms.sort((a, b) => a - b)[3].toFixed(0)} ms.`);
  } catch (e) { await db.tutup(); berhenti('uji sambungan gagal: ' + e.message.replaceAll(alamat, '[alamat]')); }
  await db.tutup();
}

// Server Cloudflare tidak menerima sertifikat Supabase secara langsung, jadi aplikasi tersambung lewat Hyperdrive.
// Simpanan jawaban Hyperdrive dimatikan supaya stok dan nota selalu yang terbaru.
if (process.argv.includes('--hyperdrive')) {
  const NAMA = 'tb-srb-supabase', diam = { ...env, WRANGLER_WRITE_LOGS: 'false' };
  const daftar = async () => (await jalan(WRANGLER, ['hyperdrive', 'list', ...AKUN], { env: diam, encoding: 'utf8' })).stdout.split('\n').find(b => b.includes(NAMA))?.match(/[0-9a-f]{32}/)?.[0];
  // Hyperdrive macet bila lewat pooler Supabase, jadi dipakai alamat langsung (db.<proyek>.supabase.co).
  const u = new URL(alamat), proyek = u.username.split('.')[1];
  if (proyek) { u.hostname = `db.${proyek}.supabase.co`; u.port = '5432'; u.username = 'postgres'; }
  const langsung = u.href;
  console.log('Membuat jalur Hyperdrive ' + NAMA + '...');
  try {
    const id = await daftar();
    await jalan(WRANGLER, ['hyperdrive', ...(id ? ['update', id] : ['create', NAMA]), '--connection-string', langsung, '--caching-disabled', '--origin-connection-limit', '10', '--sslmode', 'require', ...AKUN], { env: diam, encoding: 'utf8' });
    console.log('Selesai. Nomor Hyperdrive: ' + await daftar());
  } catch (e) { berhenti('Hyperdrive gagal dibuat: ' + (String(e.stderr || '') + String(e.stdout || '')).replaceAll(alamat, '[alamat]').replaceAll(langsung, '[alamat]').slice(0, 500)); }
  console.log('Situs toko masih memakai D1 sampai DATABASE diganti.');
}
