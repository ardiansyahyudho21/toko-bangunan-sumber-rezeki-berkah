// Skenario toko yang sama dijalankan di D1 (SQLite) dan Supabase (PostgreSQL di memori), lalu setiap jawaban dibandingkan.
// Butuh "npm install" satu kali. Tanpa itu, uji ini dilewati.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';
import net from 'node:net';
import { DatabaseSync } from 'node:sqlite';

let PGlite, PGLiteSocketServer;
try { ({ PGlite } = await import('@electric-sql/pglite')); ({ PGLiteSocketServer } = await import('@electric-sql/pglite-socket')); } catch {}
// worker/pg.js memakai soket Cloudflare; di Node dipakai sumbernya langsung.
if (PGlite) registerHooks({ resolve: (n, c, lanjut) => lanjut(n === './pg.js' ? new URL('../server/pg.mjs', import.meta.url).href : n, c) });
const { default: worker } = await import('../worker/worker.js?uji-supabase');

const origin = "https://toko.test";
const migrasi = readdirSync(new URL('../drizzle/', import.meta.url)).filter(n => n.endsWith('.sql')).sort().map(n => readFileSync(new URL('../drizzle/' + n, import.meta.url), 'utf8'));

function sqliteD1() {
  const db = new DatabaseSync(":memory:");
  for (const m of migrasi) db.exec(m);
  // Dua tabel ini dibuat langsung di D1 toko, belum ada di folder drizzle.
  db.exec('CREATE TABLE IF NOT EXISTS auth_recovery (username TEXT PRIMARY KEY, code_hash TEXT NOT NULL, expires_at INTEGER NOT NULL, created_by TEXT NOT NULL, created_at INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS auth_reset_requests (token_hash TEXT PRIMARY KEY, username TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0)');
  const statement = (text, args = []) => ({ text, args, bind: (...a) => statement(text, a) });
  return {
    prepare: (t) => statement(t),
    async batch(list) {
      db.exec("BEGIN");
      try {
        const out = list.map((s) => {
          const q = db.prepare(s.text);
          return /^\s*select/i.test(s.text)
            ? { results: q.all(...s.args), meta: { changes: 0 } }
            : { results: [], meta: { changes: Number(q.run(...s.args).changes) } };
        });
        db.exec("COMMIT");
        return out;
      } catch (e) { db.exec("ROLLBACK"); throw e; }
    }
  };
}

function client(worker, env) {
  const cookies = {};
  return async function request(path, who, body, ip = "10.0.0.1") {
    const headers = { "CF-Connecting-IP": ip };
    if (cookies[who]) headers.Cookie = cookies[who];
    if (body) Object.assign(headers, { Origin: origin, "X-SRB-Request": "app", "Content-Type": "application/json" });
    const waits = [];
    const res = await worker.fetch(new Request(origin + path, { method: body ? "POST" : "GET", headers, body: body && JSON.stringify(body) }), env, { waitUntil: (p) => waits.push(p) });
    await Promise.all(waits);
    const set = res.headers.get("Set-Cookie");
    if (set) cookies[who] = set.split(";")[0];
    const text = await res.text();
    let json; try { json = JSON.parse(text); } catch { json = text; }
    return { status: res.status, body: json };
  };
}

async function scenario(request) {
  const log = [];
  const call = async (label, ...a) => { const r = await request(...a); log.push([label, r.status, r.body]); return r; };
  const boot = async (who) => (await request("/api/bootstrap", who)).body;
  const op = async (label, who, operation, args = [], extra = {}) => {
    const revision = extra.revision ?? (await boot(who)).revision;
    return call(label, "/api/operation", who, { operation, args, revision, requestId: extra.requestId ?? crypto.randomUUID() });
  };
  const login = (label, who, username, password, as, ip) => call(label, "/api/auth/login", who, { username, password, as }, ip);

  await call("status awal", "/api/auth/status");
  await call("aktivasi salah", "/api/auth/setup", "o", { token: "x", password: "Rahasia-toko-91" });
  await call("aktivasi", "/api/auth/setup", "o", { token: "token-uji", password: "Rahasia-toko-91" });
  await call("status", "/api/auth/status");
  await call("tanpa sesi", "/api/bootstrap", "none");
  await op("tambah kepala", "o", "addUser", [{ username: "kepala", nama: "Kepala Uji", role: "kepala", password: "Kepala-toko-92" }]);
  await op("tambah kasir", "o", "addUser", [{ username: "kasir", nama: "Kasir Uji", role: "kasir", password: "Kasir-toko-93" }]);
  await login("password salah", "k", "kasir", "bukan-ini-123", "kasir");
  await login("peran salah", "k", "kasir", "Kasir-toko-93", "owner");
  await login("masuk kepala", "h", "kepala", "Kepala-toko-92", "kepala");
  await login("masuk kasir", "k", "kasir", "Kasir-toko-93", "kasir");

  const product = (nama, stok) => ({ nama, kategori: "Cat", satuan: "pcs", stok, harga_beli: 1000, harga_jual: 2000, min: 1 });
  const added = await op("barang", "h", "addProducts", [[product("Barang A", 10), product("Barang B", 60)]]);
  const pid = added.body.result?.[0]?.id;
  await op("kasir dilarang", "k", "addProducts", [[product("C", 1)]]);
  await op("buka kasir", "k", "openShift", [100000]);
  const b = await boot("k"), requestId = crypto.randomUUID(), sale = [{ items: [{ pid, qty: 2 }], metode: "T", bayar: 5000 }];
  const first = await op("jual tunai", "k", "checkout", sale, { revision: b.revision, requestId });
  await op("kirim ulang", "k", "checkout", sale, { revision: b.revision, requestId });
  await op("id dipakai ulang", "k", "checkout", [{ ...sale[0], bayar: 6000 }], { requestId });
  await op("revisi usang", "k", "checkout", sale, { revision: b.revision });
  const bon = await op("jual BON", "k", "checkout", [{ items: [{ pid, qty: 1 }], metode: "BON", pelanggan: "Pelanggan Uji", telepon: "081234567890", bayar: 0 }]);
  await op("bayar BON", "h", "receiveBon", [bon.body.result?.no, { amount: 2000, metode: "T" }]);
  await op("batal nota", "h", "voidTx", [first.body.result?.no, "uji"]);
  const masuk = await op("barang masuk", "h", "addStockIn", [{ pid, qty: 5, harga_beli: 1000, supplier: "Pemasok Uji" }]);
  await op("setujui masuk", "h", "approveStockIn", [masuk.body.result?.id]);
  const foto = "data:image/png;base64,iVBORw0KGgo=", foto2 = "data:image/png;base64,iVBORw0KGgoAAAA=";
  const qris = await op("jual QRIS dengan bukti", "k", "checkout", [{ items: [{ pid, qty: 1 }], metode: "Q", bayar: 0, bukti: foto }]);
  await call("lihat bukti", "/api/bukti/" + encodeURIComponent(qris.body.result?.no), "h");
  await op("bukti diganti saat dikonfirmasi", "h", "confirmPayment", [qris.body.result?.no, true, foto2]);
  await call("lihat bukti kedua", "/api/bukti/" + encodeURIComponent(qris.body.result?.no), "h");
  await call("bukti tidak ada", "/api/bukti/TIDAK-ADA", "h");
  const nanti = await op("bayar nanti", "k", "checkout", [{ items: [{ pid, qty: 1 }], metode: "T", bayar: 0, nanti: true, pelanggan: "Pak 'Joko' \"?\" — é" }]);
  await op("lunasi nanti", "k", "confirmPayment", [nanti.body.result?.no, true, null, 5000]);
  const izin = await op("minta izin harga", "k", "mintaIzinHarga", [{ pid, harga: 1500, qty: 1, alasan: "langganan" }]);
  await op("setujui izin", "h", "putuskanIzin", [izin.body.result?.id, true]);
  await op("hapus barang", "h", "deleteProduct", [added.body.result?.[1]?.id]);
  await op("tutup kasir", "k", "closeShift", [{ hitung: 100000, catatan: "uji selisih" }]);

  const race = await boot("k");
  const both = await Promise.all([1, 2].map(() => request("/api/operation", "k", { operation: "openShift", args: [1000], revision: race.revision, requestId: crypto.randomUUID() })));
  log.push(["dua perangkat bersamaan", both.map((r) => r.status).sort()]);

  await call("revisi", "/api/revision", "o");
  await call("keadaan akhir", "/api/bootstrap", "o");
  const backup = await call("cadangan", "/api/backup", "o");
  await op("pulihkan", "o", "restore", [JSON.stringify(backup.body)]);

  await call("ganti password kasir", "/api/auth/password", "o", { username: "kasir", currentPassword: "Rahasia-toko-91", password: "Kasir-baru-94" });
  await call("sesi lama kasir", "/api/bootstrap", "k");
  await login("masuk password baru", "k", "kasir", "Kasir-baru-94", "kasir");
  surat.length = 0;
  {
    await call("minta reset", "/api/auth/recovery/request", "r", { username: "kasir" });
    const t = /#t=([A-Za-z0-9_-]{43})/.exec(surat.join(" "))?.[1];
    log.push(["surat reset terkirim", !!t]);
    const kode = await call("setujui reset", "/api/auth/recovery/approve", "r", { token: t });
    await call("tautan dipakai lagi", "/api/auth/recovery/approve", "r", { token: t });
    await call("kode salah", "/api/auth/recovery/reset", "r", { username: "kasir", code: "AAAA-BBBB-CCCC", password: "Kasir-ulang-95" });
    await call("reset password", "/api/auth/recovery/reset", "r", { username: "kasir", code: kode.body.code, password: "Kasir-ulang-95" });
    await login("masuk setelah reset", "k", "kasir", "Kasir-ulang-95", "kasir");
  }
  await call("kode pemulihan owner", "/api/auth/recovery/create", "o", { username: "kasir", currentPassword: "Rahasia-toko-91" });
  await op("nonaktifkan kasir", "o", "setUserActive", ["kasir", false]);
  await call("kasir nonaktif", "/api/bootstrap", "k");
  await call("keluar", "/api/auth/logout", "h", {});
  await call("setelah keluar", "/api/bootstrap", "h");
  for (let i = 0; i < 11; i++) await login("batas " + i, "x", "siapa", "salah-password-1", "kasir", "10.0.0.9");
  return log;
}

// Nilai yang memang acak atau bergantung waktu disamarkan.
const mask = (v) => JSON.stringify(v, (k, x) =>
  // id dan kode buatan aplikasi mengandung waktu dan angka acak
  /^(id|pid|code|ref)$|Id$/.test(k) && typeof x === "string" && /^[A-Za-z0-9-]{12,}$/.test(x) ? "<id>" :
  typeof x === "number" && x > 1e12 ? "<waktu>" :
  typeof x === "string" ? x.replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, "<waktu>").replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, "<uuid>").replace(/[0-9a-f]{64}/g, "<digest>") : x);

const where = (x, y) => { let i = 0; while (x[i] === y[i] && i < x.length) i++; return "D1: " + y.slice(i - 80, i + 80) + " | Supabase: " + x.slice(i - 80, i + 80); };

// Tidak ada email sungguhan yang keluar selama uji.
const surat = [];
globalThis.fetch = async (u, o) => { if (!/brevo|resend/.test(String(u))) throw Error('uji tidak boleh ke internet: ' + u); surat.push(String(o?.body)); return Response.json({ messageId: 'x', id: 'x' }); };
const dasar = { APP_ORIGIN: origin, SETUP_TOKEN: "token-uji", ADMIN_EMAIL: "a@b.test", BREVO_API_KEY: "uji", BREVO_FROM: "a@b.test", MAIL_FROM: "a@b.test", MAIL_NAME: "TB", ASSETS: { fetch: async () => new Response("ok") } };
const PORT = 54329;

test("Supabase berperilaku sama dengan D1", { skip: !PGlite && "jalankan npm install dulu" }, async () => {
  const pg = await PGlite.create();
  for (const n of ["skema.sql", "skema-2.sql", "skema-2.sql"]) await pg.exec(readFileSync(new URL("../supabase/" + n, import.meta.url), "utf8"));
  const server = new PGLiteSocketServer({ db: pg, port: PORT, host: "127.0.0.1", maxConnections: 10 });
  await server.start();
  try {
    const a = await scenario(client(worker, { ...dasar, DATABASE: "d1", DB: sqliteD1() }));
    const b = await scenario(client(worker, { ...dasar, DATABASE: "supabase", SUPABASE_DB_URL: "postgres://postgres:postgres@127.0.0.1:" + PORT + "/postgres" }));
    if (process.env.RINCI) console.log(a.map(r => r[0] + "=" + (Array.isArray(r[1]) ? r[1].join("/") : r[1]) + (r[1] >= 400 ? " " + (r[2]?.error || "") : "")).join("\n"));
    assert.equal(b.length, a.length);
    for (let i = 0; i < a.length; i++) {
      const x = mask(b[i]), y = mask(a[i]);
      assert.ok(x === y, "beda pada: " + a[i][0] + " >> " + (x === y ? "" : where(x, y)));
    }
    const { rows: rls } = await pg.query("select count(*)::int n from pg_class where relnamespace='public'::regnamespace and relkind='r' and not relrowsecurity");
    assert.equal(rls[0].n, 0, "semua tabel harus tertutup dari API publik Supabase");
  } finally {
    await server.stop();
    await pg.close();
  }
});

test("Mode beku: data bisa dilihat, perubahan ditolak", async () => {
  const DB = sqliteD1(), biasa = client(worker, { ...dasar, DB });
  await biasa("/api/auth/setup", "o", { token: "token-uji", password: "Rahasia-toko-91" });
  const beku = client(worker, { ...dasar, BEKU: "1", DB });
  assert.equal((await beku("/api/auth/status")).status, 200);
  const r = await beku("/api/auth/login", "o", { username: "admin", password: "Rahasia-toko-91" });
  assert.equal(r.status, 503);
  assert.match(r.body.error, /sedang dipindahkan/);
});

test("Supabase dipilih tanpa alamat: ditolak dengan jelas, tidak diam-diam kembali ke D1", async () => {
  const r = await client(worker, { ...dasar, DATABASE: "supabase", DB: sqliteD1() })("/api/auth/status");
  assert.equal(r.status, 503);
});

test("Beberapa server Supabase: hanya mengambil yang berubah dan tetap melihat data yang sama", { skip: !PGlite && "jalankan npm install dulu" }, async () => {
  const pg = await PGlite.create();
  for (const n of ["skema.sql", "skema-2.sql"]) await pg.exec(readFileSync(new URL("../supabase/" + n, import.meta.url), "utf8"));
  const server = new PGLiteSocketServer({ db: pg, port: PORT + 1, host: "127.0.0.1", maxConnections: 10 });
  await server.start();
  // Perantara untuk menghitung byte dan perintah yang lewat.
  let byte = 0, perintah = 0;
  const lewat = net.createServer(k => {
    const s = net.connect(PORT + 1, "127.0.0.1");
    k.on("data", d => { perintah += d.toString("latin1").split("E\0\0\0\u0009\0").length - 1 + (/Q\0\0\0.(begin|commit|rollback)/i.test(d.toString("latin1")) ? 1 : 0); s.write(d); });
    s.on("data", d => { byte += d.length; k.write(d); });
    for (const [a, b] of [[k, s], [s, k]]) { a.on("error", () => b.destroy()); a.on("close", () => b.destroy()); }
  });
  await new Promise(ok => lewat.listen(PORT + 2, "127.0.0.1", ok));
  const ukur = async kerja => { byte = perintah = 0; const hasil = await kerja(); return { hasil, byte, perintah }; };
  try {
    const env = { ...dasar, DATABASE: "supabase", SUPABASE_DB_URL: "postgres://postgres:postgres@127.0.0.1:" + (PORT + 2) + "/postgres" };
    // Setiap impor terpisah punya ingatan sendiri, seperti server Cloudflare yang berbeda.
    const [a, b] = await Promise.all(["a", "b"].map(async n => client((await import("../worker/worker.js?server-" + n)).default, env)));
    let nomor = 0;
    const baru = async () => client((await import("../worker/worker.js?server-baru-" + ++nomor)).default, env);
    await a("/api/auth/setup", "o", { token: "token-uji", password: "Rahasia-toko-91" });
    const kerja = async (srv, operation, args) => {
      const r = await srv("/api/operation", "h", { operation, args, revision: (await srv("/api/bootstrap", "h")).body.revision, requestId: crypto.randomUUID() });
      assert.equal(r.status, 200, operation + ": " + r.body?.error);
      return r.body;
    };
    const rev = (await a("/api/bootstrap", "o")).body.revision;
    assert.equal((await a("/api/operation", "o", { operation: "addUser", args: [{ username: "kepala", nama: "Kepala", role: "kepala", password: "Kepala-toko-92" }], revision: rev, requestId: crypto.randomUUID() })).status, 200);
    for (const s of [a, b]) assert.equal((await s("/api/auth/login", "h", { username: "kepala", password: "Kepala-toko-92", as: "kepala" })).status, 200);
    const barang = await kerja(a, "addProducts", [Array.from({ length: 400 }, (_, i) => ({ nama: "Barang " + i, kategori: "Cat", satuan: "pcs", stok: 9, harga_beli: 1000, harga_jual: 2000, min: 1 }))]);
    const lihat = async srv => { const { revision, data } = (await srv("/api/bootstrap", "h")).body; return { revision, data }; };
    const samaSemua = async pesan => {
      const c = await baru(); await c("/api/auth/login", "h", { username: "kepala", password: "Kepala-toko-92", as: "kepala" });
      const utuh = await ukur(() => lihat(c)), x = await lihat(a), y = await lihat(b);
      assert.deepEqual(x, utuh.hasil, pesan + ": server a"); assert.deepEqual(y, utuh.hasil, pesan + ": server b");
      return utuh;
    };
    const utuh = await samaSemua("awal");
    await kerja(b, "deleteProduct", [barang.result[3].id]);
    await samaSemua("sesudah hapus di b");
    await kerja(a, "deleteProduct", [barang.result.at(-1).id]);
    await kerja(b, "addProducts", [[{ nama: "Pengganti", kategori: "Cat", satuan: "pcs", stok: 1, harga_beli: 1, harga_jual: 2, min: 0 }]]);
    await samaSemua("sesudah hapus lalu tambah");
    await kerja(a, "addProducts", [[{ nama: "Satu lagi", kategori: "Cat", satuan: "pcs", stok: 1, harga_beli: 1, harga_jual: 2, min: 0 }]]);
    const susul = await ukur(() => lihat(b));
    assert.ok(susul.byte < utuh.byte / 3, "menyusul " + susul.byte + " byte, baca utuh " + utuh.byte + " byte");
    const cek = await ukur(() => b("/api/revision", "h"));
    assert.equal(cek.hasil.status, 200);
    if (process.env.RINCI) console.log({ utuh: utuh.byte, susul: susul.byte, cek: cek.byte, perintahCek: cek.perintah, perintahSusul: susul.perintah });
    assert.equal(cek.perintah, 1, "pengecekan rutin harus satu perintah");
    await b("/api/auth/logout", "h", {});
    assert.equal((await b("/api/revision", "h")).status, 401);
    assert.equal((await b("/api/revision", "tamu")).status, 401);
  } finally {
    lewat.close(); await server.stop(); await pg.close();
  }
});
