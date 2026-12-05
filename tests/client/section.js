/* Ambil satu bagian dari berkas gabungan berdasarkan penanda "/* ===== nama.js ===== *\/". */
const fs = require('node:fs'), path = require('node:path');
module.exports = (bundle, name) => {
  const src = fs.readFileSync(path.join(__dirname, '../../public/js', bundle), 'utf8');
  const mark = '/* ===== ' + name + '.js ===== */', start = src.indexOf(mark);
  if (start < 0) throw new Error('Bagian ' + name + ' tidak ada di ' + bundle);
  const end = src.indexOf('/* ===== ', start + mark.length);
  return src.slice(start, end < 0 ? undefined : end);
};
