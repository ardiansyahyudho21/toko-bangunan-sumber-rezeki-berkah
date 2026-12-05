/* Real business modules with isolated storage and an Indonesian store clock. */
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '../../public');
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('PASS ' + name); }
  catch (err) { failed++; console.error('FAIL ' + name + '\n' + err.stack); }
}
function setup(iso = '2026-10-30T10:00:00+07:00') {
  const store = {}, ctx = { console, setTimeout, clearTimeout, TextEncoder, Blob, URL, JSON, Math,
    now: Date.parse(iso), tick: 0, freeze: false,
    Event: class { constructor(type) { this.type = type; } }, navigator: {}, location: {},
    document: { addEventListener() {}, documentElement: { addEventListener() {} }, contains() { return true; } },
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => store[k] = String(v), removeItem: k => delete store[k] },
    addEventListener() {}, dispatchEvent() {}, matchMedia: () => ({ matches: false }) };
  ctx.Date = class extends Date {
    constructor(...args) { super(...(args.length ? args : [ctx.now])); }
    static now() { return ctx.now + (ctx.freeze ? 0 : ctx.tick++); }
  };
  ctx.window = ctx; ctx.global = ctx; vm.createContext(ctx);
  function load(name) { vm.runInContext(fs.readFileSync(path.join(root, 'js', name + '.js'), 'utf8'), ctx); }
  ['core', 'seed', 'operations-core'].forEach(load);
  const S = ctx.SRB; S.toast = () => {};
  store['tbsrb.db.v1'] = JSON.stringify(S.seed('bersih')); S.login('admin', 'admin123');
  function product(extra = {}) {
    return S.addProducts([Object.assign({ nama: 'Produk ' + S.db.get().products.length, kategori: 'Cat', satuan: 'pcs', stok: 10, harga_beli: 1000, harga_jual: 2000, min: 1 }, extra)])[0].id;
  }
  function at(iso) { ctx.now = Date.parse(iso); ctx.tick = 0; }
  function sale(pid, extra = {}) { return S.checkout(Object.assign({ items: [{ pid, qty: 1 }], metode: 'T', bayar: 2000 }, extra)); }
  return { S, ctx, store, load, product, at, sale };
}

test('R01: first open shift retains cash sales and expenses across midnight', () => {
  const { S, product, sale, at } = setup('2026-10-30T23:50:00+07:00'), pid = product();
  S.openShift(100000); sale(pid); S.addCash({ type: 'out', method: 'T', amount: 500, note: 'Beli kantong' });
  const from = S.shiftState('admin').from;
  at('2026-10-31T00:05:00+07:00');
  assert.equal(S.shiftState('admin').from, from); assert.equal(S.shiftState('admin').tunai, 1500);
  assert.equal(S.closeShift({ hitung: 101500, catatan: '' }).selisih, 0);
});
test('R01: one active shift can span multiple days without losing receipts', () => {
  const { S, product, sale, at } = setup(), pid = product(); S.openShift(100000); sale(pid);
  at('2026-11-02T09:00:00+07:00'); sale(pid);
  assert.equal(S.shiftState('admin').tunai, 4000);
});
test('R02: late transfer confirmation belongs to the receiving shift', () => {
  const { S, product, sale, at } = setup(), pid = product(); S.openShift(100000);
  const tx = sale(pid, { metode: 'B', konfirmasi: false });
  const closed = S.closeShift({ hitung: 100000, catatan: '' });
  at('2026-10-30T11:00:00+07:00'); const active = S.openShift(100000); S.confirmPayment(tx.no, 'TRF123');
  assert.equal(closed.transfer, 0); assert.equal(closed.pending, 1);
  assert.equal(S.shiftState('admin').transfer, 2000);
  assert.equal(S.paymentReceipts()[0].shiftId, active.id);
});
test('R02: confirmation by a different cashier is attributed to that recipient', () => {
  const { S, product, sale } = setup(), pid = product(); S.openShift(100000);
  const tx = sale(pid, { metode: 'Q', konfirmasi: false });
  S.login('kasir', 'kasir123'); S.openShift(0); S.confirmPayment(tx.no, 'QRIS123');
  assert.equal(S.shiftState('kasir').qris, 2000); assert.equal(S.shiftState('admin').qris, 0);
  assert.throws(() => S.confirmPayment(tx.no, 'QRIS123'), /sudah lunas/);
  assert.equal(S.paymentReceipts().filter(p => p.no === tx.no).length, 1);
});
test('shift IDs prevent loss or double counting when closing and opening in the same millisecond', () => {
  const { S, ctx, product, sale } = setup(), pid = product(); ctx.freeze = true;
  S.openShift(0); sale(pid); S.closeShift({ hitung: 2000, catatan: '' });
  S.openShift(0); sale(pid, { items: [{ pid, qty: 2 }], bayar: 4000 });
  S.addCash({ type: 'in', method: 'T', amount: 1000, note: 'Tambahan modal' });
  assert.equal(S.shiftState('admin').tunai, 5000);
  assert.equal(S.closeShift({ hitung: 5000, catatan: '' }).selisih, 0);
  assert.equal(S.shiftState('admin').tunai, 0);
});
test('BON cash receipts and refund cash remain in an overnight shift', () => {
  const { S, product, sale, at } = setup('2026-10-30T23:50:00+07:00'), pid = product();
  S.openShift(100000); const tx = sale(pid); const bon = sale(pid, { metode: 'BON', pelanggan: 'Pelanggan', telepon: '08123456789', bayar: 0 });
  S.receiveBon(bon.no, { amount: 1000, metode: 'T' });
  S.returnItems({ no: tx.no, lines: [{ index: 0, qty: 1, condition: 'good' }], method: 'T', reason: 'Salah ukuran' });
  at('2026-10-31T00:05:00+07:00'); assert.equal(S.shiftState('admin').tunai, 1000);
});
test('pre-opening payments still count once when a cashier opens late', () => {
  const { S, product, sale } = setup(), pid = product(); sale(pid); S.openShift(100000);
  assert.equal(S.shiftState('admin').tunai, 2000);
  S.closeShift({ hitung: 102000, catatan: '' }); S.openShift(0);
  assert.equal(S.shiftState('admin').tunai, 0);
});
test('R03: cancelling pending stock restores its original cost after restock', () => {
  const { S, product, sale } = setup(), pid = product();
  const tx = sale(pid, { items: [{ pid, qty: 5 }], metode: 'B', konfirmasi: false });
  S.addStockIn({ pid, qty: 5, hb: 3000 }); S.voidTx(tx.no, 'Pesanan dibatalkan');
  assert.equal(S.P(pid).stok, 15); assert.equal(S.P(pid).harga_beli, 1667);
});
test('R03: failing to save a cancellation rolls back stock, cost and status together', () => {
  const { S, ctx, product, sale } = setup(), pid = product();
  const tx = sale(pid, { items: [{ pid, qty: 5 }], metode: 'B', konfirmasi: false }); S.addStockIn({ pid, qty: 5, hb: 3000 });
  const before = S.db.exportJSON(), original = ctx.localStorage.setItem; ctx.localStorage.setItem = () => { throw Error('quota'); };
  assert.throws(() => S.voidTx(tx.no, 'Pesanan dibatalkan')); ctx.localStorage.setItem = original;
  assert.equal(S.db.exportJSON(), before);
});
test('R04: category and product net sales reconcile with invoice discount', () => {
  const { S, product, sale } = setup(), pid = product({ harga_jual: 100000 });
  const tx = sale(pid, { bayar: 100000, diskon: 10000 });
  assert.equal(S.sumTx([tx]).omzet, 90000);
  assert.equal(S.categoryStats(0, Infinity).reduce((n, x) => n + x.omzet, 0), 90000);
  assert.equal(S.productStats(0, Infinity).reduce((n, x) => n + x.omzet, 0), 90000);
});
test('R04: fractional quantities, multiple categories and one rupiah discount reconcile exactly', () => {
  const { S, product } = setup(), a = product({ satuan: 'meter', harga_jual: 3, harga_beli: 0 }), b = product({ kategori: 'Lampu', harga_jual: 2, harga_beli: 0 });
  const tx = S.checkout({ items: [{ pid: a, qty: 0.25 }, { pid: b, qty: 1 }], metode: 'T', bayar: 7, diskon: 1, ongkir: 5 });
  assert.equal(S.lineAmounts(tx).reduce((n, x) => n + x, 0), 2);
  assert.equal(S.categoryStats(0, Infinity).reduce((n, x) => n + x.omzet, 0), 2);
  assert.equal(S.productStats(0, Infinity).reduce((n, x) => n + x.omzet, 0), 2);
});
test('discount allocation conserves integer rupiah at large supported amounts', () => {
  const { S, product } = setup(), a = product({ stok: 1000000, harga_jual: 999999999 }), b = product({ stok: 1000000, harga_jual: 888888888 });
  const tx = S.checkout({ items: [{ pid: a, qty: 1000000 }, { pid: b, qty: 1000000 }], metode: 'T', bayar: 2000000000000000, diskon: 123456789 });
  assert.equal(S.lineAmounts(tx).reduce((n, x) => n + x, 0), tx.total);
});
test('R05: sold inactive products remain in historical statistics', () => {
  const { S, product, sale } = setup(), pid = product(); sale(pid); S.P(pid).aktif = false; S.db.save();
  const row = S.productStats(0, Infinity).find(x => x.p.id === pid);
  assert.equal(row.qty, 1); assert.equal(row.omzet, 2000); assert.equal(row.p.aktif, false);
});
test('inactive unsold products do not clutter slow-moving product rankings', () => {
  const { S, product } = setup(), pid = product(); S.P(pid).aktif = false; S.db.save();
  assert.equal(S.productStats(0, Infinity).some(x => x.p.id === pid), false);
});
test('R07: category snapshot survives catalogue edits, reload and restore', () => {
  const { S, product, sale } = setup(), pid = product({ kategori: 'Kategori Lama' }); const tx = sale(pid);
  S.P(pid).kategori = 'Kategori Baru'; S.db.save(); S.db.importJSON(S.db.exportJSON());
  assert.equal(S.db.get().tx[0].items[0][7], 'Kategori Lama');
  assert.equal(S.categoryStats(0, Infinity).find(x => x.kategori === 'Kategori Lama').omzet, tx.total);
  assert.equal(S.categoryStats(0, Infinity).find(x => x.kategori === 'Kategori Baru').omzet, 0);
});
test('legacy category migration captures once and is idempotent', () => {
  const { S, product, sale } = setup(), pid = product(); sale(pid);
  const legacy = JSON.parse(S.db.exportJSON()); legacy.v = 3; legacy.tx[0].items[0].length = 7;
  S.db.importJSON(JSON.stringify(legacy)); assert.equal(S.db.get().v, 4);
  S.P(pid).kategori = 'Lampu'; S.db.save(); S.db.reload();
  assert.equal(S.db.get().tx[0].items[0][7], 'Cat');
});
test('R08: cancelled invoices retain outgoing stock and dated reversal balances', () => {
  const { S, product, sale, at } = setup(), pid = product(); const tx = sale(pid, { metode: 'B', konfirmasi: false });
  at('2026-10-31T10:00:00+07:00'); S.voidTx(tx.no, 'Pelanggan batal');
  const entries = S.ledger().filter(e => e.ref === tx.no);
  assert.equal(entries.length, 2); assert.equal(entries[0].jenis, 'keluar'); assert.equal(entries[0].qty, -1); assert.equal(entries[0].after, 9);
  assert.equal(entries[1].jenis, 'batal_nota'); assert.equal(entries[1].qty, 1); assert.equal(entries[1].after, 10); assert(entries[1].t > entries[0].t);
});
test('R09: pending invoices are retained in Excel but excluded from totals', () => {
  const { S, product, sale, load } = setup(), pid = product(); sale(pid); sale(pid, { metode: 'B', konfirmasi: false });
  sale(pid, { metode: 'BON', bayar: 0, pelanggan: 'Pelanggan', telepon: '08123456789' }); load('export');
  const notes = S.db.get().tx, sheet = S.excel.sheets.nota(notes), status = sheet.cols.findIndex(c => c.h === 'Status'), total = sheet.cols.findIndex(c => c.h === 'Total');
  assert.equal(sheet.rows[1][status], 'MENUNGGU BAYAR');
  assert.equal(sheet.rows.filter(r => r[status] === sheet.sumWhere.val).reduce((n, r) => n + r[total], 0), notes.filter(S.counted).reduce((n, x) => n + x.total, 0));
  const detail = S.excel.sheets.detail(notes); assert.equal(detail.rows[1][2], 'MENUNGGU BAYAR');
});
test('Excel detail keeps historical category after the catalogue changes', () => {
  const { S, product, sale, load } = setup(), pid = product(); sale(pid); S.P(pid).kategori = 'Lampu'; S.db.save(); load('export');
  const sheet = S.excel.sheets.detail(S.db.get().tx), index = sheet.cols.findIndex(c => c.h === 'Kategori'); assert.equal(sheet.rows[0][index], 'Cat');
});
test('late payment save failure preserves pending status and receipt count', () => {
  const { S, ctx, product, sale } = setup(), pid = product(); S.openShift(0); const tx = sale(pid, { metode: 'B', konfirmasi: false });
  const before = S.db.exportJSON(), original = ctx.localStorage.setItem; ctx.localStorage.setItem = () => { throw Error('quota'); };
  assert.throws(() => S.confirmPayment(tx.no, 'TRF123')); ctx.localStorage.setItem = original;
  assert.equal(S.db.exportJSON(), before); assert.equal(S.paymentReceipts().length, 0);
});

const fixture = setup();
const F = fixture.S, fp = fixture.product(); F.openShift(100000);
fixture.sale(fp, { items: [{ pid: fp, qty: 2 }], bayar: 4000 }); fixture.sale(fp, { metode: 'B', konfirmasi: false });
const fb = fixture.sale(fp, { metode: 'BON', bayar: 1000, pelanggan: 'Pelanggan', telepon: '08123456789' });
F.receiveBon(fb.no, { amount: 1000, metode: 'T' }); F.addCash({ type: 'in', method: 'T', amount: 10000, note: 'Modal tambahan' });
F.returnItems({ no: F.db.get().tx[0].no, lines: [{ index: 0, qty: 1, condition: 'good' }], method: 'T', reason: 'Salah ukuran' });
F.addStockIn({ pid: fp, qty: 3, hb: 2000 }); F.adjustStock({ pid: fp, delta: -1, alasan: 'Barang rusak' });
F.closeShift({ hitung: 100000 + F.shiftState('admin').tunai, catatan: '' });
const backup = F.db.exportJSON();
test('valid backup round-trips with receipts, returns, cost and shift links', () => { assert.equal(F.validateDB(JSON.parse(backup)), null); F.db.importJSON(backup); assert.equal(F.db.exportJSON(), backup); });
const corruptions = [
  ['negative stock', d => d.products[0].stok = -5],
  ['fractional pcs stock', d => d.products[0].stok = 1.5],
  ['negative selling price', d => d.products[0].harga_jual = -1],
  ['duplicate product ID', d => d.products.push({ ...d.products[0], sku: 'OTHER' })],
  ['duplicate SKU', d => d.products.push({ ...d.products[0], id: 'OTHER', sku: d.products[0].sku.toLowerCase() })],
  ['duplicate username', d => d.users.push({ ...d.users[0] })],
  ['no active owner', d => d.users[0].aktif = false],
  ['unknown user role', d => d.users[0].role = 'administrator'],
  ['negative quantity', d => d.tx[0].items[0][1] = -99],
  ['fractional pcs quantity', d => d.tx[0].items[0][1] = 1.5],
  ['wrong invoice total', d => d.tx[0].total = 1],
  ['duplicate invoice number', d => d.tx.push(JSON.parse(JSON.stringify(d.tx[0])))],
  ['duplicate invoice line', d => d.tx[0].items.push([...d.tx[0].items[0]])],
  ['missing product reference', d => d.tx[0].items[0][0] = 'missing'],
  ['unknown payment method', d => d.tx[0].metode = 'X'],
  ['underpaid cash', d => d.tx[0].bayar = 1],
  ['pending transfer with received money', d => d.tx[1].bayar = 100],
  ['unknown receipt recipient', d => d.tx[0].lunasInfo.by = 'missing'],
  ['inconsistent BON balance', d => d.tx[2].bon.payments[0].after = 1],
  ['negative cash movement', d => d.cash[0].amount = -1],
  ['unknown cash recipient', d => d.cash[0].by = 'missing'],
  ['excess returned quantity', d => d.returns[0].lines[0].qty = 999],
  ['wrong refund amount', d => d.cash.find(c => c.type === 'refund').amount = 1],
  ['wrong return cost', d => d.returns[0].cost = 1],
  ['orphan refund', d => d.returns = []],
  ['unknown receiving shift', d => d.tx[0].lunasInfo.shiftId = 'missing'],
  ['duplicate active shift', d => { delete d.openShifts[0].closedAt; d.openShifts.push({ ...d.openShifts[0], id: 'OTHER' }); }],
  ['inconsistent closing balance', d => d.shift[0].selisih = 1],
  ['invalid stock receipt', d => d.masuk[0].qty = -1],
  ['duplicate stock movement ID', d => d.masuk.push({ ...d.masuk[0] })],
  ['missing correction product', d => d.koreksi[0].pid = 'missing'],
  ['broken settings', d => d.settings.bank = null],
  ['broken audit details', d => d.audit[0].changes = [null]],
  ['future unsupported schema', d => d.v = 999]
];
for (const [name, mutate] of corruptions) test('R06: reject backup with ' + name, () => { const data = JSON.parse(backup); mutate(data); assert.notEqual(F.validateDB(data), null); });
test('R06: failed restore cannot overwrite the current database', () => {
  const before = F.db.exportJSON(), data = JSON.parse(before); data.products[0].stok = -1;
  assert.throws(() => F.db.importJSON(JSON.stringify(data)), /ditolak/); assert.equal(F.db.exportJSON(), before);
});
test('legacy v1 demo backup restores without silently dropping transactions', () => {
  const { S } = setup(), legacy = S.seed(), count = legacy.tx.length; assert(count > 1000);
  assert.equal(S.validateDB(legacy), null); S.db.importJSON(JSON.stringify(legacy));
  assert.equal(S.db.get().tx.length, count); assert(S.db.get().tx.every(x => x.items.every(l => l.length >= 8)));
});
test('restoring an unsorted legacy backup preserves chronological report totals and unique numbers', () => {
  const { S, product, sale, at } = setup(), pid = product(); sale(pid); at('2026-10-31T10:00:00+07:00'); sale(pid);
  const data = JSON.parse(S.db.exportJSON()); data.tx.reverse(); S.db.importJSON(JSON.stringify(data));
  assert.equal(S.series('harian', 2).reduce((n, x) => n + x.omzet, 0), 4000);
  at('2026-10-30T11:00:00+07:00'); const tx = sale(pid); assert.equal(tx.no, 'SRB-261030-0002');
});
test('stock movement precision is rejected before it can create an invalid backup', () => {
  const { S, product } = setup(), pid = product({ satuan: 'meter' });
  assert.throws(() => S.addStockIn({ pid, qty: 0.001, hb: 1000 }), /desimal/);
  assert.throws(() => S.adjustStock({ pid, delta: 0.001, alasan: 'Koreksi' }), /desimal/);
  assert.throws(() => S.addStockIn({ pid, qty: 1, hb: NaN }), /Harga beli/);
  assert.equal(S.validateDB(JSON.parse(S.db.exportJSON())), null);
});
test('same-millisecond stock movements retain unique IDs and valid backups', () => {
  const { S, ctx, product } = setup(), pid = product(); ctx.freeze = true;
  S.addStockIn({ pid, qty: 1, hb: 1000 }); S.addStockIn({ pid, qty: 1, hb: 1000 });
  S.adjustStock({ pid, delta: -1, alasan: 'Barang rusak' }); S.adjustStock({ pid, delta: -1, alasan: 'Barang hilang' });
  assert.equal(S.validateDB(JSON.parse(S.db.exportJSON())), null);
});
(async () => {
  const name = 'R09: generated XLSX contains unpaid status and correct formula cached totals';
  try {
    const { S, product, sale, load } = setup(), pid = product(); sale(pid); sale(pid, { metode: 'B', konfirmasi: false });
    sale(pid, { metode: 'BON', bayar: 0, pelanggan: 'Pelanggan', telepon: '08123456789' }); load('xlsx'); load('export');
    const sheets = [S.excel.sheets.nota(S.db.get().tx), S.excel.sheets.detail(S.db.get().tx)];
    const bytes = Buffer.from(await (await S.xlsx.build(sheets)).arrayBuffer()), entries = new Map();
    for (let at = 0; bytes.readUInt32LE(at) === 0x04034b50;) {
      const method = bytes.readUInt16LE(at + 8), size = bytes.readUInt32LE(at + 18), nameLength = bytes.readUInt16LE(at + 26), extra = bytes.readUInt16LE(at + 28);
      const filename = bytes.toString('utf8', at + 30, at + 30 + nameLength), start = at + 30 + nameLength + extra, data = bytes.subarray(start, start + size);
      entries.set(filename, (method === 8 ? require('node:zlib').inflateRawSync(data) : data).toString('utf8')); at = start + size;
    }
    assert(entries.has('[Content_Types].xml')); assert(entries.has('xl/workbook.xml'));
    for (let i = 0; i < sheets.length; i++) {
      const xml = entries.get('xl/worksheets/sheet' + (i + 1) + '.xml'); assert.match(xml, /MENUNGGU BAYAR/);
      const total = [...xml.matchAll(/<row r="(\d+)">([\s\S]*?)<\/row>/g)].find(m => /<t[^>]*>TOTAL<\/t>/.test(m[2])); assert(total);
      const column = S.xlsx.colL(sheets[i].cols.findIndex(c => c.h === (i === 0 ? 'Total' : 'Subtotal')));
      const cell = total[2].match(new RegExp('<c r="' + column + total[1] + '"[^>]*>([\\s\\S]*?)<\\/c>'));
      assert.match(cell[1], /SUMIFS/); assert.match(cell[1], /Sah/); assert.match(cell[1], /<v>4000<\/v>/);
    }
    if (process.env.SRB_XLSX_CHECK_OUTPUT) fs.writeFileSync(process.env.SRB_XLSX_CHECK_OUTPUT, bytes);
    passed++; console.log('PASS ' + name);
  } catch (err) { failed++; console.error('FAIL ' + name + '\n' + err.stack); }
  console.log(passed + ' tes regresi lulus, ' + failed + ' gagal');
  if (failed) process.exitCode = 1;
})();
