// Berkas ber-?v= hanya disimpan lama oleh browser bila isinya memang versi itu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import repoWorker from '../server/worker.mjs';
import tayangWorker from '../worker/worker.js';

const html = readFileSync(new URL('../public/login.html', import.meta.url), 'utf8');
const alamat = [...html.matchAll(/(?:src|href)="\/?((?:css|js)\/[^"]+\?v=[0-9a-f]{10})"/g)].map(m => m[1]);
const asal = 'https://toko.test';

for (const [nama, worker] of [['server', repoWorker], ['worker', tayangWorker]]) {
  const minta = (jalur, isi, opsi = {}) => {
    let diterima;
    const ASSETS = { fetch: async r => { diterima = r; const b = isi ?? readFileSync(new URL('../public' + new URL(r.url).pathname, import.meta.url)); return new Response(b, { headers: { ETag: '"' + (isi ? 'lama' : 'baru') + '"', 'Content-Type': 'text/css' } }); } };
    return worker.fetch(new Request(asal + '/' + jalur, opsi), { APP_ORIGIN: asal, DB: {}, ASSETS }).then(r => ({ r, diterima }));
  };
  test(nama + ': semua berkas versi ini disimpan lama dan isinya utuh', async () => {
    assert.ok(alamat.length > 5);
    for (const a of alamat) for (let i = 0; i < 2; i++) {
      const { r } = await minta(a);
      assert.match(r.headers.get('Cache-Control'), /immutable/, a);
      assert.deepEqual(Buffer.from(await r.arrayBuffer()), readFileSync(new URL('../public/' + a.split('?')[0], import.meta.url)));
    }
  });
  test(nama + ': isi lama di alamat baru tidak disimpan', async () => {
    const { r } = await minta(alamat[0], 'isi lama');
    assert.equal(r.headers.get('Cache-Control'), 'no-store');
    assert.equal(await r.text(), 'isi lama');
  });
  test(nama + ': versi asal-asalan tidak disimpan dan berkas selalu dikirim utuh', async () => {
    const { r, diterima } = await minta(alamat[0].split('?')[0] + '?v=1', null, { headers: { 'If-None-Match': '"lama"' } });
    assert.equal(r.headers.get('Cache-Control'), 'no-store');
    assert.equal(diterima.headers.get('If-None-Match'), null);
  });
}
