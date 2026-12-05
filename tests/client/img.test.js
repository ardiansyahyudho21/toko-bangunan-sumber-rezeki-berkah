/* Regression: correct product identity, user precedence, folder mapping and failure fallback. */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const base = path.join(__dirname, '../../public'), listeners = {}, sandbox = { window: { SRB: { esc: s => String(s).replace(/"/g, '&quot;') } }, document: { addEventListener: (name, fn) => { listeners[name] = fn; } } };
vm.createContext(sandbox);
['foto-produk.js', 'img.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(base, 'js', f), 'utf8'), sandbox));
const S = sandbox.window.SRB, rows = S.PHOTO_CATALOG;
let count = 0;
function check(name, fn) { fn(); count++; console.log('PASS ' + name); }
const row = rows.find(r => r.sku === 'KBL-001');
const fields = ['sku', 'nama', 'kategori', 'merk', 'jenis', 'ukuran', 'motif', 'satuan'];
const p = Object.fromEntries(fields.map((k, i) => [k, row.signature.split('|')[i]])); p.sku = row.sku;
check('171 unique, safe JPG filenames', () => { assert.equal(rows.length, 171); assert.equal(new Set(rows.map(r => r.file)).size, 171); rows.forEach(r => assert.match(r.file, /^[a-z0-9-]+\.jpg$/)); });
check('all mapped photos exist and have JPEG signatures', () => rows.forEach(r => { const b = fs.readFileSync(path.join(base, 'FOTO-PRODUK', r.file)); assert.equal(b[0], 255); assert.equal(b[1], 216); }));
check('known product resolves shared folder', () => assert.equal(S.img(p), 'FOTO-PRODUK/' + row.file));
check('uploaded photo wins', () => assert.equal(S.img({...p, foto: 'data:image/jpeg;base64,example'}), 'data:image/jpeg;base64,example'));
check('explicit folder path wins', () => assert.equal(S.img({...p, foto: 'FOTO-PRODUK/my-photo.jpg'}), 'FOTO-PRODUK/my-photo.jpg'));
check('changed brand never inherits old photo', () => assert.match(S.img({...p, merk: 'Other'}), /^data:image\/svg\+xml/));
check('changed size never inherits old photo', () => assert.match(S.img({...p, ukuran: '100 m / roll'}), /^data:image\/svg\+xml/));
check('new product gets predictable filename', () => assert.equal(S.img({sku:'NEW-001',nama:'Kran Baru ½ inch'}), 'FOTO-PRODUK/new-001-kran-baru-1-2-inch.jpg'));
check('empty new product gets placeholder', () => assert.match(S.img({}), /^data:image\/svg\+xml/));
check('reference status visible and custom image suppresses it', () => { const r = rows.find(x => x.status === 'referensi'), q = Object.fromEntries(fields.map((k,i) => [k,r.signature.split('|')[i]])); q.sku=r.sku; assert.match(S.photoBadge(q), /Foto referensi/); assert.equal(S.photoBadge({...q,foto:'own.jpg'}), ''); });
check('failed product image gets a placeholder', () => { const im = {matches:()=>true,getAttribute:()=> 'missing.jpg',src:''};listeners.error({target:im}); assert.match(im.src,/^data:image\/svg\+xml/); });
check('fallback does not loop or replace unrelated images', () => { const im = {matches:()=>true,getAttribute:()=>S.photoFallback(),src:'unchanged'};listeners.error({target:im});assert.equal(im.src,'unchanged');const logo={matches:()=>false,src:'logo.png'};listeners.error({target:logo});assert.equal(logo.src,'logo.png'); });
console.log(count + ' tes foto lulus, 0 gagal');
