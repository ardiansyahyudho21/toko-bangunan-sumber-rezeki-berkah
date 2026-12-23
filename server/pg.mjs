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
  [/(?<!")\bwindow\b(?!")/g, '"window"']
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

export function pgDatabase(alamat) {
  const lokal = /@(127\.0\.0\.1|localhost)[:/]/.test(alamat);
  let sql = null;
  // Sambungan baru dibuka saat pertama kali dipakai, jadi berkas CSS/JS/gambar tidak menyentuh database.
  const buka = () => sql ??= postgres(alamat, {
    max: 1, prepare: false, fetch_types: false, connect_timeout: 15, onnotice: () => {},
    ssl: lokal || /\.hyperdrive\.local/.test(alamat) ? false : 'require',
    types: { bigint: { to: 20, from: [20], serialize: String, parse: Number } }
  });
  const pernyataan = (text, args = []) => ({ text, args, bind: (...isi) => pernyataan(text, isi) });
  return {
    prepare: text => pernyataan(text),
    // Seperti D1: satu batch adalah satu transaksi. Batch baca memakai satu potret data yang sama.
    batch(daftar) {
      const jalan = daftar.map(s => /^\s*CREATE TABLE IF NOT EXISTS/i.test(s.text) ? null : { sql: kePostgres(s.text), args: s.args });
      if (jalan.every(s => !s)) return Promise.resolve(daftar.map(() => ({ results: [], meta: { changes: 0 } }))); // tabel sudah ada di supabase/skema.sql
      const baca = jalan.every(s => !s || /^\s*select/i.test(s.sql));
      return buka().begin(baca ? 'isolation level repeatable read read only' : '', tx =>
        Promise.all(jalan.map(async s => {
          if (!s) return { results: [], meta: { changes: 0 } };
          const r = await tx.unsafe(s.sql, s.args);
          return { results: [...r], meta: { changes: baca ? 0 : r.count ?? 0 } };
        })));
    },
    tutup: async () => { const s = sql; sql = null; await s?.end({ timeout: 5 }); }
  };
}
