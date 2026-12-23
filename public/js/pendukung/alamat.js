/*
 * TB SRB - alamat.js
 * Merapikan alamat yang ditulis bebas menjadi urutan tetap:
 * jalan / patokan, RT/RW, desa, kecamatan, kabupaten, kode pos. Tidak ada kata yang dibuang.
 */
(function (S) {
  'use strict'; if (!S) return;
  const KEC = ['Salem', 'Bantarkawung', 'Bumiayu', 'Paguyangan', 'Sirampog', 'Tonjong', 'Larangan', 'Ketanggungan', 'Banjarharjo', 'Losari', 'Tanjung', 'Kersana', 'Bulakamba', 'Wanasari', 'Songgom', 'Jatibarang'];
  const PATOKAN = 'depan|belakang|samping|dekat|sebelah|seberang|jalan|jln|jl|gang|gg|rumah|toko|warung|masjid|mushola|musholla|sd|smp|sma|pasar|no|nomor|blok|perum|perumahan|dukuh|dusun|rt|rw|desa|ds|kel|kelurahan|kec|kecamatan|kab|kabupaten|kota|kode|pos|patokan';
  const LABEL = '(?:' + PATOKAN + ')';
  const besar = s => s.replace(/[a-zà-ÿ][\wà-ÿ']*/gi, w => /^(rt|rw|sd|sdn|smp|smpn|sma|smk|mi|mts|ma|tk|spbu|bri|bca|bni|pln|pdam|btn)$/i.test(w) ? w.toUpperCase() : /^[A-Z0-9]{2,4}$/.test(w) && !/^(JLN|GANG|DESA)$/.test(w) ? w : w[0].toUpperCase() + w.slice(1).toLowerCase());
  const rapat = s => s.replace(/\s+/g, ' ').replace(/\s*,[\s,]*/g, ', ').replace(/^[\s,.;-]+|[\s,;-]+$/g, '').trim();
  const beda = (a, b) => { // jarak salah ketik
    const d = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } }
    return d[b.length];
  };
  const kenal = (w, longgar) => { const x = w.toLowerCase(); return KEC.find(k => k.toLowerCase() === x) || (longgar && x.length > 5 ? KEC.find(k => beda(k.toLowerCase(), x) <= 1) : undefined); };

  S.uraiAlamat = teks => {
    let s = ' ' + String(teks || '').replace(/[\r\n;]+/g, ', ').replace(/\b(kec|kab|desa|ds|kel|jl|jln|gg|no|rt|rw)\.(?=\S)/gi, '$1. ').replace(/\s+/g, ' ') + ' ';
    const h = { rinci: '', rt: '', rw: '', desa: '', kec: '', kab: '', pos: '' };
    const ambil = (re, f) => { s = s.replace(re, (...m) => { const r = f(...m); return r === false ? m[0] : ' , '; }); };
    /* Nama setelah label: berhenti di koma, angka, atau kata patokan. */
    const nama = label => new RegExp('(^|[\\s,.])(' + label + ")\\.?\\s*:?\\s+((?!" + LABEL + "\\b)[a-zà-ÿ'()-]+(?:\\s+(?!" + LABEL + "\\b)[a-zà-ÿ'()-]+){0,3})", 'i');
    ambil(/\brt\.?\s*[:.]?\s*0*(\d{1,3})\s*[\/,.-]?\s*(?:rw\.?\s*[:.]?\s*)0*(\d{1,3})\b/i, (_, a, b) => { h.rt = a; h.rw = b; });
    if (!h.rt) ambil(/\brt\s*\/\s*rw\s*[:.]?\s*0*(\d{1,3})\s*[\/ -]\s*0*(\d{1,3})\b/i, (_, a, b) => { h.rt = a; h.rw = b; });
    if (!h.rt) ambil(/\brt\.?\s*[:.]?\s*0*(\d{1,3})\s*[\/-]\s*0*(\d{1,3})\b/i, (_, a, b) => { h.rt = a; h.rw = b; });
    if (!h.rt) ambil(/\brt\.?\s*[:.]?\s*0*(\d{1,3})\b/i, (_, a) => { h.rt = a; });
    if (!h.rw) ambil(/\brw\.?\s*[:.]?\s*0*(\d{1,3})\b/i, (_, a) => { h.rw = a; });
    ambil(/(?:\bkode\s*pos\.?\s*:?\s*)(\d{5})\b/i, (_, a) => { h.pos = a; });
    if (!h.pos) ambil(/(^|[\s,])([1-9]\d{4})(?=\s*,?\s*$)/, (_, a, b) => { h.pos = b; });
    const potong = (isi, pilih) => { const w = isi.trim().split(' '), n = pilih(w); return [w.slice(0, n).join(' '), w.slice(n).join(' ')]; };
    const label = (l, simpan) => { const m = nama(l).exec(s); if (!m) return; const sisa = simpan(m[3], m[2]); s = s.slice(0, m.index) + m[1] + ', ' + (sisa ? sisa + ' ' : '') + ', ' + s.slice(m.index + m[0].length); };
    label('kec|kecamatan', isi => { const [a, b] = potong(isi, w => kenal(w[0], true) || /^brebes$/i.test(w[0]) ? 1 : w.length); h.kec = kenal(a, true) || a; return b; });
    label('kab|kabupaten|kota', (isi, l) => { const [a, b] = potong(isi, w => /^(brebes|tegal|cirebon|pemalang|kuningan)$/i.test(w[0]) ? 1 : w.length); h.kab = (/^kota$/i.test(l) ? 'Kota ' : 'Kab. ') + besar(a); return b; });
    label('desa|ds|kel|kelurahan', (isi, l) => { const [a, b] = potong(isi, w => { const i = w.findIndex((x, j) => j && (kenal(x, true) || /^brebes$/i.test(x))); return i > 0 ? i : w.length; }); h.desa = (/^kel/i.test(l) ? 'Kel. ' : 'Desa ') + besar(a); return b; });
    /* Tanpa label: nama kecamatan yang dikenal atau "Brebes" di akhir. Nama jalan seperti "Jl. Raya Tanjung" dibiarkan. */
    const bagian = rapat(s).split(', ').filter(Boolean);
    for (let i = bagian.length - 1; i >= 0; i--) {
      let w = bagian[i].split(' ');
      const bebas = re => !re.test(w.join(' ')) || /\d$/.test(w[w.length - 2] || '');   // sesudah nomor rumah pasti bukan nama jalan
      if (!h.kab && w.length && /^brebes$/i.test(w[w.length - 1]) && bebas(/^(jl|jln|jalan|gg|gang)\b/i)) { h.kab = 'Kab. Brebes'; w.pop(); }
      if (!h.kec && w.length && kenal(w[w.length - 1]) && bebas(/^(jl|jln|jalan|gg|gang|pasar|toko|depan|dekat|samping|belakang)\b/i)) { h.kec = kenal(w.pop()); }
      bagian[i] = w.join(' ');
    }
    /* "Losari" juga ada di Cirebon, jadi kabupatennya tidak ditebak. */
    if (!h.kab && KEC.includes(h.kec) && h.kec !== 'Losari') h.kab = 'Kab. Brebes';
    if (h.kec) h.kec = besar(h.kec);
    h.rinci = besar(rapat(bagian.filter(Boolean).join(', ')
      .replace(/(^|[\s,])(?:jln|jalan|jl)\b\.?\s*/gi, '$1Jl. ').replace(/(^|[\s,])(?:gang|gg)\b\.?\s*/gi, '$1Gg. ').replace(/(^|[\s,])(?:nomor|nomer|no)\b\.?\s*(?=\d)/gi, '$1No. ')
      .replace(/(^|, )(?:desa|ds|kel|kelurahan|kec|kecamatan|kab|kabupaten|rt|rw)\.?(?=,|$)/gi, '$1')));
    return h;
  };
  const dua = n => String(n).padStart(2, '0');
  S.rapikanAlamat = teks => {
    const h = S.uraiAlamat(teks);
    return [h.rinci, [h.rt && 'RT ' + dua(h.rt), h.rw && 'RW ' + dua(h.rw)].filter(Boolean).join('/'), h.desa, h.kec && 'Kec. ' + h.kec, [h.kab, h.pos].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  };
  /* Bagian yang masih kosong, beserta teks awalan yang ditambahkan saat dipilih. */
  S.kurangAlamat = teks => {
    const h = S.uraiAlamat(teks);
    return [['Jalan / patokan', h.rinci, ''], ['RT/RW', h.rt, 'RT '], ['Desa', h.desa, 'Desa '], ['Kecamatan', h.kec, 'Kec. ']].filter(x => !x[1]).map(x => ({ nama: x[0], awal: x[2] }));
  };

  /* Pasang pemandu di bawah kolom alamat. */
  S.panduAlamat = input => {
    const box = document.createElement('div'); box.className = 'al-pandu'; box.setAttribute('role', 'status'); input.after(box);
    let asli = null, rapi = null;
    const gambar = () => {
      const v = input.value.trim(); if (!v) { box.replaceChildren(); return; }
      const k = S.kurangAlamat(v), ubah = rapi === input.value && asli !== null;
      box.innerHTML = (k.length ? '<span>Lengkapi</span>' + k.map(x => '<button type="button" data-no-icon data-no-save-fx data-awal="' + S.esc(x.awal) + '">' + S.esc(x.nama) + '</button>').join('') : '<span class="al-ok">Alamat lengkap</span>') +
        (ubah ? '<button type="button" class="al-balik" data-no-icon data-no-save-fx data-balik>Kembalikan tulisan asli</button>' : '');
    };
    const rapikan = () => { const v = input.value, r = S.rapikanAlamat(v); if (r && r !== v) { asli = v; rapi = r; input.value = r; input.dispatchEvent(new Event('input', { bubbles: true })); } gambar(); };
    let jaga = false;
    input.addEventListener('input', () => { if (input.value !== rapi) { rapi = asli = null; } gambar(); });
    input.addEventListener('change', () => { if (!jaga) rapikan(); });
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); input.blur(); } });
    box.addEventListener('pointerdown', () => { jaga = true; setTimeout(() => { jaga = false; }, 400); });
    box.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; e.preventDefault();
      if ('balik' in b.dataset) { input.value = asli; rapi = asli = null; input.dispatchEvent(new Event('input', { bubbles: true })); return; }
      const a = b.dataset.awal, v = input.value.trim().replace(/,$/, '');
      if (a) { input.value = v + ', ' + a; input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
      else { input.value = ', ' + v; input.focus(); input.setSelectionRange(0, 0); }
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    return { gambar, rapikan };
  };
})(window.SRB);
