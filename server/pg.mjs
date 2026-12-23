// Pintu database yang sama dengan D1 (prepare/bind/batch), tetapi datanya di Supabase (PostgreSQL).
// Dibundel ke worker/pg.js dengan: npm run build:pg
import postgres from 'postgres';

// Perintah yang penulisannya berbeda antara SQLite (D1) dan PostgreSQL.
const TERJEMAH = [
  [/^INSERT OR IGNORE INTO app_meta(.*)$/s, 'INSERT INTO app_meta$1 ON CONFLICT DO NOTHING'],
  [/^INSERT OR REPLACE INTO payment_proofs(.*)$/s, 'INSERT INTO payment_proofs$1 ON CONFLICT(no) DO UPDATE SET image=excluded.image,uploaded_by=excluded.uploaded_by,uploaded_at=excluded.uploaded_at'],
  ['SELECT value FROM json_each(?)', 'SELECT jsonb_array_elements_text((?::text)::jsonb)'],
  ["SELECT json_extract(value,'$.key'),json_extract(value,'$.kind'),json_extract(value,'$.idx'),json_extract(value,'$.payload') FROM json_each(?)", 'SELECT x.key,x.kind,x.idx,x.payload FROM jsonb_to_recordset((?::text)::jsonb) AS x(key text,kind text,idx integer,payload text)'],
  ['CASE WHEN window=excluded.window THEN count+1 ELSE 1 END', 'CASE WHEN auth_attempts."window"=excluded."window" THEN auth_attempts.count+1 ELSE 1 END'],
  [/(?<!")\bwindow\b(?!")/g, '"window"'],
  // Pemeriksaan akses tidak perlu ikut membawa foto profil.
  ["SELECT kind,payload FROM app_records WHERE kind IN ('members','users') AND idx>=0", "SELECT kind,(payload::jsonb - 'foto')::text AS payload FROM app_records WHERE kind IN ('members','users') AND idx>=0"]
];
const siap = new Map();
export function kePostgres(teks) {
  let sql = siap.get(teks);
  if (sql === undefined) {
    sql = TERJEMAH.reduce((t, [dari, ke]) => t.replace(dari, typeof dari === 'string' ? () => ke : ke), teks);
    if (/json_each|json_extract|INSERT OR /i.test(sql)) throw Error('Perintah database belum disesuaikan untuk Supabase: ' + teks.slice(0, 80));
    let n = 0;
    sql = sql.replace(/\?/g, () => '$' + ++n);
    siap.set(teks, sql);
  }
  return sql;
}

// Pengecekan rutin tiap perangkat: sesi, akun, dan revisi sekaligus dalam satu perintah kecil.
const CEK = `SELECT (SELECT revision FROM app_meta WHERE id=1) AS revision
  FROM auth_sessions s JOIN auth_credentials c ON c.username=s.username AND c.epoch=s.epoch
  WHERE s.token_hash=? AND s.expires_at>? AND c.busy_until<=?
  AND EXISTS (SELECT 1 FROM app_records m, app_records u WHERE m.kind='members' AND m.idx>=0 AND u.kind='users' AND u.idx>=0
    AND m.payload::jsonb->>'subject'='local:'||s.username AND m.payload::jsonb->'active' IS DISTINCT FROM 'false'::jsonb
    AND u.payload::jsonb->>'username'=m.payload::jsonb->>'username' AND u.payload::jsonb->'aktif' IS DISTINCT FROM 'false'::jsonb)`;

// Lewat Hyperdrive: enkripsi diurus Cloudflare, dan perintah harus disiapkan (prepare) supaya tidak macet.
export function pgDatabase(alamat, hyperdrive = false) {
  const lokal = /@(127\.0\.0\.1|localhost)[:/]/.test(alamat);
  let sql = null;
  // Sambungan baru dibuka saat pertama kali dipakai, jadi berkas CSS/JS/gambar tidak menyentuh database.
  const buka = () => sql ??= postgres(alamat, {
    max: 1, prepare: hyperdrive, fetch_types: false, connect_timeout: 15, onnotice: () => {},
    ssl: lokal || hyperdrive ? false : 'require',
    types: { bigint: { to: 20, from: [20], serialize: String, parse: Number } }
  });
  const pernyataan = (text, args = []) => ({ text, args, bind: (...isi) => pernyataan(text, isi) });
  return {
    prepare: text => pernyataan(text),
    // Seperti D1: satu batch adalah satu transaksi. Batch baca memakai satu potret data yang sama.
    batch(daftar) {
      const jalan = daftar.map(s => /^\s*CREATE TABLE IF NOT EXISTS/i.test(s.text) ? null : { sql: kePostgres(s.text), args: s.args });
      if (jalan.every(s => !s)) return Promise.resolve(daftar.map(() => ({ results: [], meta: { changes: 0 } }))); // tabel sudah ada di supabase/skema.sql
      const hasil = (r, baca) => ({ results: [...r], meta: { changes: baca ? 0 : r.count ?? 0 } });
      // Satu perintah sudah utuh dengan sendirinya, jadi tidak perlu dibungkus transaksi.
      if (jalan.length === 1) return buka().unsafe(jalan[0].sql, jalan[0].args, { prepare: hyperdrive }).then(r => [hasil(r, /^\s*select/i.test(jalan[0].sql))]);
      const baca = jalan.every(s => !s || /^\s*select/i.test(s.sql));
      return buka().begin(baca ? 'isolation level repeatable read read only' : '', tx =>
        Promise.all(jalan.map(async s => {
          if (!s) return { results: [], meta: { changes: 0 } };
          return hasil(await tx.unsafe(s.sql, s.args, { prepare: hyperdrive }), baca);
        })));
    },
    // Hasil: nomor revisi, atau null bila sesi atau akun tidak berlaku.
    async cekRevisi(sidikSesi, kini) {
      return (await this.batch([pernyataan(CEK, [sidikSesi, kini, kini])]))[0].results[0]?.revision ?? null;
    },
    // Baris yang berubah sesudah revisi tertentu, dan jumlah seluruh baris untuk memastikan tidak ada yang terhapus.
    perubahan: rev => [pernyataan('SELECT key,kind,idx,payload FROM app_records WHERE rev>?', [rev]), pernyataan('SELECT count(*)::int AS n FROM app_records')],
    tutup: async () => { const s = sql; sql = null; await s?.end({ timeout: 5 }); }
  };
}
