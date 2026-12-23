/* TB SRB - xlsx.js : penulis file Excel (.xlsx) murni JavaScript.
   Tanpa library & tanpa internet (aplikasi ini harus tetap jalan offline).
   File .xlsx = zip berisi XML; di sini zip dibuat sendiri (kompresi deflate bila browser mendukung).

   Pemakaian:
     SRB.xlsx.save('nama.xlsx', [sheet, sheet, ...])   // membangun + mengunduh
     SRB.xlsx.build([...])                              // -> Promise<Blob>
   Sheet:
     { name, title, subtitle, cols:[{ h, w, t, sum }], rows:[[...]], flags:[...], sumWhere:{col,val}, notes:[...], freezeCols }
     t   : 's' teks (bawaan) · 'i' bilangan bulat · 'q' jumlah (boleh pecahan) · 'n' 2 desimal · 'rp' Rupiah
           'dt' tanggal+jam · 'd' tanggal · 'p' persen (nilai 0..1)
     sum : true -> baris TOTAL berisi rumus SUBTOTAL (ikut filter) atau SUMIFS bila sheet.sumWhere diisi
     sel : nilai biasa, atau { f:'rumus', v:nilaiTersimpan }. Dalam rumus: {Judul Kolom} = sel kolom itu di baris yang sama,
           {{Judul Kolom}} = seluruh rentang data kolom itu (mutlak).
     flags[i] === 'void' -> baris diberi latar merah muda (mis. nota batal).
   Teks selalu disimpan sebagai teks (bukan rumus), jadi isi seperti "=1+1" dari input pengguna tidak akan dieksekusi Excel. */
(function (root) {
  'use strict';
  const SRB = root.SRB || (root.SRB = {});
  const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const enc = new TextEncoder();

  /* ---------- ZIP ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = u8 => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  async function deflate(u8) {
    if (typeof CompressionStream === 'undefined') return null;
    try {
      const cs = new CompressionStream('deflate-raw'), w = cs.writable.getWriter();
      w.write(u8); w.close();
      return new Uint8Array(await new Response(cs.readable).arrayBuffer());
    } catch (e) { return null; }
  }
  async function zip(files) {
    const parts = [], central = []; let offset = 0;
    const now = new Date(), tm = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xFFFF, dt = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xFFFF;
    for (const f of files) {
      const name = enc.encode(f.name), crc = crc32(f.data);
      let data = f.data, method = 0;
      const z = await deflate(f.data);
      if (z && z.length < f.data.length) { data = z; method = 8; }
      const lh = new Uint8Array(30 + name.length), v = new DataView(lh.buffer);
      v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x0800, true); v.setUint16(8, method, true);
      v.setUint16(10, tm, true); v.setUint16(12, dt, true); v.setUint32(14, crc, true); v.setUint32(18, data.length, true); v.setUint32(22, f.data.length, true);
      v.setUint16(26, name.length, true); v.setUint16(28, 0, true); lh.set(name, 30);
      parts.push(lh, data);
      const ch = new Uint8Array(46 + name.length), c = new DataView(ch.buffer);
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, method, true);
      c.setUint16(12, tm, true); c.setUint16(14, dt, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, f.data.length, true);
      c.setUint16(28, name.length, true); c.setUint32(42, offset, true); ch.set(name, 46);
      central.push(ch); offset += lh.length + data.length;
    }
    const csize = central.reduce((a, b) => a + b.length, 0), end = new Uint8Array(22), e = new DataView(end.buffer);
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [end]), { type: MIME });
  }

  /* ---------- XML & gaya ---------- */
  const esc = s => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const colL = i => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const NUMFMT = { s: 0, i: 3, q: 0, n: 4, rp: 164, dt: 165, d: 166, p: 167 };
  const HALIGN = { dt: 'center', d: 'center' };
  // font: 0 biasa · 1 tebal · 2 tebal putih (judul kolom) · 3 judul besar · 4 catatan kecil miring
  // fill: 0 tanpa · 1 (cadangan Excel) · 2 biru tua (judul kolom) · 3 biru muda (TOTAL) · 4 merah muda (batal)
  function Styles() {
    const list = [], map = new Map();
    const xf = o => {
      const k = [o.num | 0, o.font | 0, o.fill | 0, o.border | 0, o.h || '', o.wrap ? 1 : 0, o.ind | 0].join('|');
      let i = map.get(k); if (i == null) { i = list.length; list.push(o); map.set(k, i); } return i;
    };
    xf({});
    const xml = () => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<numFmts count="4"><numFmt numFmtId="164" formatCode="&quot;Rp&quot; #,##0;-&quot;Rp&quot; #,##0"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy\\ hh:mm"/><numFmt numFmtId="166" formatCode="dd/mm/yyyy"/><numFmt numFmtId="167" formatCode="0.0%"/></numFmts>' +
      '<fonts count="5">' +
      '<font><sz val="10"/><name val="Arial"/><family val="2"/></font>' +
      '<font><b/><sz val="10"/><name val="Arial"/><family val="2"/></font>' +
      '<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/><family val="2"/></font>' +
      '<font><b/><sz val="14"/><color rgb="FF1E3A5F"/><name val="Arial"/><family val="2"/></font>' +
      '<font><i/><sz val="9"/><color rgb="FF64748B"/><name val="Arial"/><family val="2"/></font>' +
      '</fonts>' +
      '<fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FF1E3A5F"/><bgColor indexed="64"/></patternFill></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FFE8EEF7"/><bgColor indexed="64"/></patternFill></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FFFEE2E2"/><bgColor indexed="64"/></patternFill></fill></fills>' +
      '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>' +
      '<border><left style="thin"><color rgb="FF000000"/></left><right style="thin"><color rgb="FF000000"/></right><top style="thin"><color rgb="FF000000"/></top><bottom style="thin"><color rgb="FF000000"/></bottom><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="' + list.length + '">' + list.map(o => '<xf numFmtId="' + (o.num | 0) + '" fontId="' + (o.font | 0) + '" fillId="' + (o.fill | 0) + '" borderId="' + (o.border | 0) + '" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment' + (o.h ? ' horizontal="' + o.h + '"' : '') + (o.ind ? ' indent="' + o.ind + '"' : '') + ' vertical="center"' + (o.wrap ? ' wrapText="1"' : '') + '/></xf>').join('') + '</cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    return { xf, xml };
  }

  const serial = t => Math.round((t / 864e5 + 25569 - new Date(t).getTimezoneOffset() / 1440) * 1e6) / 1e6;
  const isNum = v => typeof v === 'number' && isFinite(v);
  const MAXTXT = 32000;

  /* ---------- Satu sheet ---------- */
  function sheetXml(sh, S) {
    const cols = sh.cols, nc = cols.length, rows = sh.rows || [], flags = sh.flags || [];
    const idx = {}; cols.forEach((c, i) => { idx[c.h] = i; });
    const out = []; let r = 1;
    /* Lebar kolom mengikuti isi (tidak ada #### atau teks terpotong), tinggi baris mengikuti teks yang dibungkus. */
    const MAXW = 48, show = (v, t) => {
      if (v && typeof v === 'object') v = v.v;
      if (v == null || v === '') return 0;
      if (t === 'dt') return 16; if (t === 'd') return 10; if (t === 'p') return 7;
      if (typeof v !== 'number') return String(v).length;
      const n = Math.round(Math.abs(v)).toString().length; return n + Math.floor((n - 1) / 3) + (v < 0 ? 1 : 0) + (t === 'rp' ? 3 : t === 'i' ? 0 : 3);
    };
    const widths = cols.map((c, i) => {
      let m = Math.max(...String(c.h).split(/\s+/).map(x => x.length)) + 5, tot = 0;
      for (const row of rows) { const v = row[i]; m = Math.max(m, show(v, c.t) + 4); if (c.sum) { const n = v && typeof v === 'object' ? v.v : v; if (isNum(n)) tot += n; } }
      if (c.sum) m = Math.max(m, show(tot, c.t) + 4);
      return Math.max(c.w || 14, Math.min(m, Math.max(MAXW, c.w || 0)));
    });
    const totalW = widths.reduce((a, b) => a + b, 0), lines = (len, wd) => Math.max(1, Math.ceil(len / Math.max(4, wd - 2)));
    const merges = [], wide = (rr) => { if (nc > 1) merges.push('A' + rr + ':' + colL(nc - 1) + rr); };
    const align = (c, i) => c.a || HALIGN[c.t] || (c.t && c.t !== 's' ? 'right' : widths[i] <= 13 ? 'center' : 'left');
    const kosong = !rows.length, BARIS_KOSONG = 5;
    const cs = (c, rr, text, s) => '<c r="' + colL(c) + rr + '" s="' + s + '" t="inlineStr"><is><t xml:space="preserve">' + esc(String(text).slice(0, MAXTXT)) + '</t></is></c>';
    const ce = (c, rr, s) => '<c r="' + colL(c) + rr + '" s="' + s + '"/>';
    if (sh.title) { out.push('<row r="' + r + '" ht="28" customHeight="1">' + cs(0, r, sh.title, S.xf({ font: 3, h: 'center', wrap: true })) + '</row>'); wide(r); r++; }
    if (sh.subtitle) { out.push('<row r="' + r + '" ht="' + (lines(sh.subtitle.length, totalW) * 13 + 5) + '" customHeight="1">' + cs(0, r, sh.subtitle, S.xf({ font: 4, h: 'center', wrap: true })) + '</row>'); wide(r); r++; }
    if (sh.title || sh.subtitle) r++;
    const hr = r, hs = S.xf({ font: 2, fill: 2, border: 1, h: 'center', wrap: true });
    out.push('<row r="' + hr + '" ht="34" customHeight="1">' + cols.map((c, i) => cs(i, hr, c.h, hs)).join('') + '</row>');
    r++;
    const first = r, last = first + (kosong ? BARIS_KOSONG : rows.length) - 1;
    const fx = (str, row) => str.replace(/\{\{([^}]+)\}\}/g, (m, h) => { const i = idx[h]; if (i == null) throw new Error('Kolom tidak ada: ' + h); return '$' + colL(i) + '$' + first + ':$' + colL(i) + '$' + last; })
      .replace(/\{([^}]+)\}/g, (m, h) => { const i = idx[h]; if (i == null) throw new Error('Kolom tidak ada: ' + h); return colL(i) + row; });
    const sums = cols.map(() => 0), sw = sh.sumWhere, swi = sw ? idx[sw.col] : -1;
    rows.forEach((row, ri) => {
      const rr = first + ri, fill = flags[ri] === 'void' ? 4 : 0, cells = [];
      for (let c = 0; c < nc; c++) {
        const col = cols[c], t = col.t || 's', v = row[c];
        const s = S.xf({ num: NUMFMT[t] || 0, fill, border: 1, h: align(col, c), ind: align(col, c) === 'center' ? 0 : 1, wrap: t === 's' });
        const inSum = !sw || row[swi] === sw.val;
        if (v == null || v === '') { cells.push(ce(c, rr, s)); continue; }
        if (typeof v === 'object' && v.f != null) {
          cells.push('<c r="' + colL(c) + rr + '" s="' + s + '"><f>' + esc(fx(v.f, rr)) + '</f>' + (isNum(v.v) ? '<v>' + v.v + '</v>' : '') + '</c>');
          if (col.sum && inSum && isNum(v.v)) sums[c] += v.v; continue;
        }
        if ((t === 'dt' || t === 'd') && isNum(v)) { cells.push('<c r="' + colL(c) + rr + '" s="' + s + '"><v>' + serial(v) + '</v></c>'); continue; }
        if (isNum(v) && t !== 's') { cells.push('<c r="' + colL(c) + rr + '" s="' + s + '"><v>' + v + '</v></c>'); if (col.sum && inSum) sums[c] += v; continue; }
        cells.push(cs(c, rr, v, s));
      }
      const tall = Math.max(...cols.map((c, i) => (c.t || 's') === 's' ? lines(show(row[i], 's'), widths[i]) : 1));
      out.push('<row r="' + rr + '" ht="' + Math.min(400, tall * 13 + 7) + '" customHeight="1">' + cells.join('') + '</row>');
    });
    /* Tanpa data: tabel tetap dibuat lengkap dengan garisnya. */
    if (kosong) for (let i = 0; i < BARIS_KOSONG; i++) {
      const rr = first + i, s = S.xf({ border: 1, h: 'center' });
      out.push('<row r="' + rr + '" ht="20" customHeight="1">' + cols.map((c, k) => i === 0 && k === 0 ? cs(0, rr, 'Belum ada data', s) : ce(k, rr, s)).join('') + '</row>');
      if (i === 0) wide(rr);
    }
    r = last + 1;
    if (cols.some(c => c.sum)) {
      const ts = S.xf({ font: 1, fill: 3, border: 1, h: 'center' }), cells = [];
      for (let c = 0; c < nc; c++) {
        const col = cols[c], s = S.xf({ num: NUMFMT[col.t || 's'] || 0, font: 1, fill: 3, border: 1, h: align(col, c), ind: align(col, c) === 'center' ? 0 : 1 });
        if (col.sum) {
          const rng = colL(c) + first + ':' + colL(c) + last;
          const f = sw ? 'SUMIFS(' + rng + ',' + colL(swi) + first + ':' + colL(swi) + last + ',"' + sw.val + '")' : 'SUBTOTAL(109,' + rng + ')';
          cells.push('<c r="' + colL(c) + r + '" s="' + s + '"><f>' + esc(f) + '</f><v>' + Math.round(sums[c] * 1e6) / 1e6 + '</v></c>');
        } else if (c === 0) cells.push(cs(0, r, 'TOTAL', ts)); else cells.push(ce(c, r, s));
      }
      out.push('<row r="' + r + '" ht="22" customHeight="1">' + cells.join('') + '</row>'); r++;
    }
    if (sh.notes && sh.notes.length) { r++; sh.notes.forEach(n => { out.push('<row r="' + r + '" ht="' + (lines(n.length, totalW) * 13 + 4) + '" customHeight="1">' + cs(0, r, n, S.xf({ font: 4, h: 'center', wrap: true })) + '</row>'); wide(r); r++; }); }
    const lastRow = r - 1, fc = sh.freezeCols || 0, tl = colL(fc) + (hr + 1);
    const pane = fc
      ? '<pane xSplit="' + fc + '" ySplit="' + hr + '" topLeftCell="' + tl + '" activePane="bottomRight" state="frozen"/><selection pane="topRight"/><selection pane="bottomLeft"/><selection pane="bottomRight" activeCell="' + tl + '" sqref="' + tl + '"/>'
      : '<pane ySplit="' + hr + '" topLeftCell="A' + (hr + 1) + '" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A' + (hr + 1) + '" sqref="A' + (hr + 1) + '"/>';
    return { hr, xml: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
      '<dimension ref="A1:' + colL(nc - 1) + Math.max(lastRow, 1) + '"/>' +
      '<sheetViews><sheetView showGridLines="0" workbookViewId="0">' + pane + '</sheetView></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="15"/>' +
      '<cols>' + cols.map((c, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + widths[i] + '" customWidth="1"/>').join('') + '</cols>' +
      '<sheetData>' + out.join('') + '</sheetData>' +
      (rows.length ? '<autoFilter ref="A' + hr + ':' + colL(nc - 1) + last + '"/>' : '') +
      (merges.length ? '<mergeCells count="' + merges.length + '">' + merges.map(m => '<mergeCell ref="' + m + '"/>').join('') + '</mergeCells>' : '') +
      '<printOptions horizontalCentered="1"/><pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>' +
      '<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>' };
  }

  const safeName = (n, used) => {
    let s = String(n || 'Sheet').replace(/[\\\/?*\[\]:]/g, '-').trim().slice(0, 31) || 'Sheet', k = s, i = 2;
    while (used.has(k.toLowerCase())) { const suf = ' (' + i++ + ')'; k = s.slice(0, 31 - suf.length) + suf; }
    used.add(k.toLowerCase()); return k;
  };

  /* ---------- Buku kerja ---------- */
  async function build(sheets) {
    if (!sheets || !sheets.length) throw new Error('Tidak ada data untuk diunduh');
    const S = Styles(), used = new Set(), files = [], names = [], heads = [];
    sheets.forEach((sh, i) => {
      const nm = safeName(sh.name, used), x = sheetXml(sh, S);
      names.push(nm); heads.push(x.hr);
      files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: enc.encode(x.xml) });
    });
    const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const NS = 'http://schemas.openxmlformats.org/';
    files.unshift(
      { name: '[Content_Types].xml', data: enc.encode(H + '<Types xmlns="' + NS + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' + sheets.map((s, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>') },
      { name: '_rels/.rels', data: enc.encode(H + '<Relationships xmlns="' + NS + 'package/2006/relationships"><Relationship Id="rId1" Type="' + NS + 'officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="' + NS + 'package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>') },
      { name: 'docProps/core.xml', data: enc.encode(H + '<cp:coreProperties xmlns:cp="' + NS + 'package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:creator>TB SRB</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">' + new Date().toISOString().replace(/\.\d+Z$/, 'Z') + '</dcterms:created></cp:coreProperties>') },
      { name: 'xl/workbook.xml', data: enc.encode(H + '<workbook xmlns="' + NS + 'spreadsheetml/2006/main" xmlns:r="' + NS + 'officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>' + names.map((n, i) => '<sheet name="' + esc(n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets><definedNames>' + names.map((n, i) => '<definedName name="_xlnm.Print_Titles" localSheetId="' + i + '">\'' + esc(n.replace(/'/g, "''")) + '\'!$' + heads[i] + ':$' + heads[i] + '</definedName>').join('') + '</definedNames><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>') },
      { name: 'xl/_rels/workbook.xml.rels', data: enc.encode(H + '<Relationships xmlns="' + NS + 'package/2006/relationships">' + sheets.map((s, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + NS + 'officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="' + NS + 'officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>') },
      { name: 'xl/styles.xml', data: enc.encode(S.xml()) }
    );
    return zip(files);
  }

  async function save(filename, sheets) {
    const blob = await build(sheets), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    return blob;
  }

  SRB.xlsx = { build, save, colL };
})(typeof window !== 'undefined' ? window : globalThis);
