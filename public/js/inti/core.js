/*
 * TB SRB - core.js
 * Isi: format angka/tanggal, penyimpanan data (localStorage), login,
 * logika stok (barang masuk / penjualan), laporan, dan kerangka tampilan.
 * Semua halaman memuat file ini lebih dulu (lihat bagian bawah tiap .html).
 */
(function (w, d) {
  'use strict';
  const SRB = (w.SRB = {});
  const DB_KEY = 'tbsrb.db.v1';
  const SESSION_KEY = 'tbsrb.session.v1';

  /* ---------- Format angka & tanggal ---------- */
  const BLN = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  const BLN_PANJANG = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  const HARI = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
  const p2 = n => String(n).padStart(2, '0');
  SRB.BLN = BLN; SRB.BLN_PANJANG = BLN_PANJANG; SRB.HARI = HARI; SRB.p2 = p2;
  SRB.rp = n => (n < 0 ? '-' : '') + 'Rp ' + Math.abs(Math.round(n || 0)).toLocaleString('id-ID');
  // Nominal rupiah: angka bulat; pemisah ribuan Indonesia diterima tanpa mengubah minus menjadi positif.
  SRB.moneyValue = value => { const raw = String(value == null ? '' : value).trim().replace(/^Rp\s*/i,''); if (!raw) return 0; if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(raw)) return NaN; const n = Number(raw.replace(/\./g,'')); return Number.isSafeInteger(n) ? n : NaN; };
  SRB.moneyText = value => Number.isSafeInteger(value) && value >= 0 ? value.toLocaleString('id-ID') : '';
  let fieldErrorId = 0;
  SRB.fieldError = (input, message) => {
    if (!input) return;
    if (!input._errorEl) {
      const el = d.createElement('small'); el.className = 'field-error'; el.id = 'field-error-' + (++fieldErrorId); el.setAttribute('aria-live', 'polite'); el.hidden = true;
      input.insertAdjacentElement('afterend', el); input._errorEl = el;
      input.setAttribute('aria-describedby', ((input.getAttribute('aria-describedby') || '') + ' ' + el.id).trim());
    }
    input._errorEl.textContent = message || ''; input._errorEl.hidden = !message;
    input.setAttribute('aria-invalid', message ? 'true' : 'false'); input.setCustomValidity(message || '');
  };
  SRB.formatMoneyInput = input => {
    const raw = input.value, pos = input.selectionStart, plain = raw.trim().replace(/^Rp\s*/i, '');
    let error = '', n = 0;
    if (plain && !/^[\d.]+$/.test(plain)) error = 'Gunakan rupiah bulat, tanpa minus atau desimal. Contoh: 125.000.';
    else if (plain) { n = Number(plain.replace(/\./g, '')); if (!Number.isSafeInteger(n)) error = 'Nominal terlalu besar. Periksa kembali jumlah uang.'; }
    if (!error) {
      const formatted = plain ? SRB.moneyText(n) : '';
      if (formatted !== raw) {
        const digitsRight = pos == null ? 0 : (raw.slice(pos).match(/\d/g) || []).length;
        input.value = formatted;
        if (d.activeElement === input && pos != null) {
          let caret = formatted.length, remaining = digitsRight;
          while (caret > 0 && remaining > 0) { caret--; if (/\d/.test(formatted[caret])) remaining--; }
          input.setSelectionRange(caret, caret);
        }
      }
      if (plain && input.min !== '' && Number.isFinite(Number(input.min)) && n < Number(input.min)) error = 'Nominal minimal ' + SRB.rp(Number(input.min)) + '.';
      if (plain && input.max !== '' && Number.isFinite(Number(input.max)) && n > Number(input.max)) error = 'Nominal maksimal ' + SRB.rp(Number(input.max)) + '.';
    }
    SRB.fieldError(input, error);
    return !error;
  };
  SRB.moneyField = input => {
    if (!input || input._moneyReady) return;
    input._moneyReady = true; input.dataset.money = 'true';
    input.type = 'text'; input.inputMode = 'numeric'; input.autocomplete = 'off';
    input.addEventListener('input', () => { if (!input._composing) SRB.formatMoneyInput(input); });
    input.addEventListener('compositionstart', () => { input._composing = true; });
    input.addEventListener('compositionend', () => { input._composing = false; SRB.formatMoneyInput(input); input.dispatchEvent(new Event('input', { bubbles: true })); });
    input.addEventListener('beforeinput', e => {
      const pos = input.selectionStart;
      if (input.readOnly || pos == null || pos !== input.selectionEnd || !/deleteContent(?:Backward|Forward)/.test(e.inputType)) return;
      const back = e.inputType === 'deleteContentBackward', at = back ? pos - 1 : pos;
      if (input.value[at] !== '.') return;
      e.preventDefault();
      const from = back ? Math.max(0, at - 1) : at, to = back ? pos : Math.min(input.value.length, at + 2);
      input.value = input.value.slice(0, from) + input.value.slice(to); input.setSelectionRange(from, from);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    input.addEventListener('blur', () => SRB.formatMoneyInput(input));
    SRB.formatMoneyInput(input);
  };
  // PDF lampiran: PSTN NSN 10/11 digit, kode wilayah dan digit pelanggan D=2..9.
  // Pola seluler dilengkapi metadata Google libphonenumber (snapshot 23-10-2026).
  const PHONE_MOBILE = /^(?:8[1-35-9]\d{7,10})$/;
  const PHONE_FIXED = /^(?:2[124]\d{7,8}|619\d{8}|2(?:1(?:14|500)|2\d{3})\d{3}|61\d{5,8}|(?:2(?:[35][1-4]|6[0-8]|7[1-6]|8\d|9[1-8])|3(?:1|[25][1-8]|3[1-68]|4[1-3]|6[1-3568]|7[0-469]|8\d)|4(?:0[1-589]|1[01347-9]|2[0-36-8]|3[0-24-68]|43|5[1-378]|6[1-5]|7[134]|8[1245])|5(?:1[1-35-9]|2[25-8]|3[124-9]|4[1-3589]|5[1-46]|6[1-8])|6(?:[25]\d|3[1-69]|4[1-6])|7(?:02|[125][1-9]|[36]\d|4[1-8]|7[0-36-9])|9(?:0[12]|1[013-8]|2[0-479]|5[125-8]|6[23679]|7[159]|8[01346]))\d{5,8})$/;
  SRB.phoneCheck = (value, opt) => {
    opt = opt || {}; const raw = String(value == null ? '' : value).trim();
    const fail = error => ({ valid: false, error, national: '', international: '' });
    if (!raw) return opt.required ? fail('Nomor HP wajib diisi. Contoh: 0812 3456 7890.') : { valid: true, error: '', national: '', international: '' };
    if (!/^[+\d\s().-]+$/.test(raw) || (raw.match(/\(/g) || []).length !== (raw.match(/\)/g) || []).length) return fail('Gunakan angka. Spasi, tanda hubung dan kurung berpasangan boleh dipakai.');
    const compact = raw.replace(/[\s().-]/g, ''); let nsn;
    if (/^\+62\d+$/.test(compact)) nsn = compact.slice(3);
    else if (/^62\d+$/.test(compact)) nsn = compact.slice(2);
    else if (/^0\d+$/.test(compact)) nsn = compact.slice(1);
    else return fail('Awali nomor dengan 0 atau +62. Contoh: 0812 3456 7890.');
    if (nsn.startsWith('0')) return fail('Setelah +62, jangan tulis 0. Contoh: +62 812 3456 7890.');
    if (nsn.startsWith('8')) {
      if (nsn.length < 9 || nsn.length > 12) return fail('Nomor HP harus 10–13 digit.');
      if (!PHONE_MOBILE.test(nsn)) return fail('Awalan nomor seluler tidak sesuai. Gunakan nomor HP Indonesia yang benar, misalnya 0812….');
    } else {
      if (opt.mobileOnly) return fail('Kolom ini memerlukan nomor HP 08… atau +628…, bukan nomor telepon tetap.');
      if (![10, 11].includes(nsn.length)) return fail('Sesuai acuan PDF, telepon tetap terdiri dari 10 atau 11 digit di luar prefiks 0 / +62. Sertakan kode wilayah.');
      const areaLength = /^(21|22|24|31|61)/.test(nsn) ? 2 : 3;
      if (!PHONE_FIXED.test(nsn) || !/[2-9]/.test(nsn[areaLength] || '')) return fail('Periksa kode wilayah dan nomor pelanggan. Digit pertama pelanggan harus 2–9.');
    }
    return { valid: true, error: '', national: '0' + nsn, international: '+62' + nsn };
  };
  SRB.validatePhoneField = (input, force) => {
    if (!input) return true;
    const result = SRB.phoneCheck(input.value, { required: input.required, mobileOnly: input.id === 'bon-tel' });
    SRB.fieldError(input, (!result.valid && (force || input.value || input._phoneTouched)) ? result.error : '');
    return result.valid;
  };
  SRB.num = n => (Math.round((n || 0) * 100) / 100).toLocaleString('id-ID');
  SRB.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  SRB.dayKey = t => { const x = new Date(t); return x.getFullYear() + '-' + p2(x.getMonth() + 1) + '-' + p2(x.getDate()); };
  SRB.fmtDate = t => { const x = new Date(t); return x.getDate() + ' ' + BLN[x.getMonth()] + ' ' + x.getFullYear(); };
  SRB.fmtTime = t => { const x = new Date(t); return p2(x.getHours()) + ':' + p2(x.getMinutes()); };
  SRB.fmtDT = t => SRB.fmtDate(t) + ' ' + SRB.fmtTime(t);
  SRB.startOfDay = t => { const x = new Date(t); x.setHours(0, 0, 0, 0); return x.getTime(); };
  SRB.addDays = (t, n) => { const x = new Date(t); x.setDate(x.getDate() + n); return x.getTime(); };
  SRB.startOfWeek = t => { const x = new Date(SRB.startOfDay(t)); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.getTime(); }; // minggu mulai Senin
  SRB.startOfMonth = t => { const x = new Date(t); return new Date(x.getFullYear(), x.getMonth(), 1).getTime(); };
  SRB.addMonths = (t, n) => { const x = new Date(t); return new Date(x.getFullYear(), x.getMonth() + n, 1).getTime(); };
  SRB.startOfYear = t => new Date(new Date(t).getFullYear(), 0, 1).getTime();
  SRB.parseDate = s => { const [y, m, dd] = s.split('-').map(Number); return new Date(y, m - 1, dd).getTime(); };
  SRB.inputDate = t => SRB.dayKey(t);

  /* ---------- Penyimpanan data (localStorage) ----------
   * Seluruh data toko disimpan 1 objek JSON:
   * { products, suppliers, tx, masuk, koreksi, users, settings }
   * Jika nanti pindah ke server/database, cukup ganti bagian ini. */
  let DB = null, PMAP = null, CORRUPT = null, BASE_RAW = null;
  const SNAP_KEY = 'tbsrb.snap.v1', SNAP_T = 'tbsrb.snap.t', BAD_KEY = 'tbsrb.rusak.v1';
  /* Pemeriksaan ringan saat membuka data: hanya struktur dasar. Data yang tidak lolos TIDAK ditimpa (lihat get()). */
  const structErr = o => {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return 'isi data bukan objek data toko';
    for (const k of ['products', 'tx', 'masuk', 'koreksi', 'suppliers', 'users']) if (!Array.isArray(o[k])) return 'bagian "' + k + '" hilang atau rusak';
    if (!o.settings || typeof o.settings !== 'object' || Array.isArray(o.settings)) return 'bagian "settings" hilang atau rusak';
    return null;
  };
  const emptyDB = () => ({ v: 4, demo: false, products: [], suppliers: [], customers: [], employees: [], supplierProfiles: [], supplierBills: [], tx: [], masuk: [], koreksi: [], shift: [], users: [], settings: SRB.defaultSettings() });
  /* Tulis ke localStorage. Bila penuh: buang salinan otomatis (bukan data utama) lalu coba sekali lagi. */
  const put = txt => {
    try { localStorage.setItem(DB_KEY, txt); return; } catch (e) { }
    try { localStorage.removeItem(SNAP_KEY); localStorage.removeItem(SNAP_T); } catch (e) { }
    try { localStorage.setItem(DB_KEY, txt); return; } catch (e) { }
    if (!CORRUPT) { try { localStorage.removeItem(BAD_KEY); } catch (e) { } }
    localStorage.setItem(DB_KEY, txt);
  };
  const dl = (txt, name) => { const a = d.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = name; d.body.appendChild(a); a.click(); a.remove(); };
  /* Hapus per fitur (Pengaturan > Zona Berbahaya). Tiap bagian hanya menghapus riwayatnya; stok barang, akun, dan pengaturan tidak berubah. */
  SRB.RESET_PARTS = {
    shift: nd => { nd.shift = []; nd.openShifts = (nd.openShifts || []).filter(a => !a.closedAt); },
    tx: nd => { nd.tx = []; nd.returns = []; nd.cash = (nd.cash || []).filter(c => c.type !== 'refund'); },
    masuk: nd => { nd.masuk = []; },
    koreksi: nd => { nd.koreksi = []; },
    cash: nd => { nd.cash = (nd.cash || []).filter(c => c.type === 'refund'); },
    returns: nd => { nd.returns = []; nd.cash = (nd.cash || []).filter(c => c.type !== 'refund'); },
    audit: nd => { nd.audit = []; },
    suppliers: nd => { nd.suppliers = []; }
  };
  SRB.db = {
    get() {
      if (DB) return DB;
      let raw = null; try { raw = localStorage.getItem(DB_KEY); } catch (e) { }
      if (raw == null) {                      // belum ada data sama sekali: pemakaian pertama -> data contoh
        DB = SRB.seed(); try { put(JSON.stringify(DB)); BASE_RAW = localStorage.getItem(DB_KEY); } catch (e) { }
      } else {
        let o = null, why = null;
        try { o = JSON.parse(raw); } catch (e) { why = 'isi data tidak bisa dibaca (bukan JSON yang utuh)'; }
        if (!why) why = structErr(o);
        if (why) {                            // RUSAK: jangan timpa. Simpan salinan, tampilkan layar pemulihan.
          CORRUPT = { raw, why };
          try { localStorage.setItem(BAD_KEY, raw); } catch (e) { }
          DB = emptyDB(); SRB.recovery();
        } else DB = o;
      }
      BASE_RAW = localStorage.getItem(DB_KEY);
      SRB.migrate(DB); PMAP = null;
      return DB;
    },
    save() {
      SRB.db.get();                           // cache bisa baru dikosongkan oleh tab lain
      if (CORRUPT) { SRB.toast('Data toko rusak. Perubahan tidak disimpan supaya data lama tidak tertimpa.', 'err'); throw new Error('Data toko rusak'); }
      if (SRB.assertWritable) SRB.assertWritable();
      const current = localStorage.getItem(DB_KEY);
      if (current !== BASE_RAW) { DB = null; PMAP = null; throw new Error('Data berubah di tab lain. Muat ulang halaman lalu periksa kembali sebelum menyimpan.'); }
      if (SRB.recordChanges) SRB.recordChanges(BASE_RAW ? JSON.parse(BASE_RAW) : null, DB);
      PMAP = null;
      try { put(JSON.stringify(DB)); BASE_RAW = localStorage.getItem(DB_KEY);
        try { const t = Number(localStorage.getItem(SNAP_T)); if (current && (!t || Date.now()-t>900000)) {localStorage.setItem(SNAP_KEY,current);localStorage.setItem(SNAP_T,String(Date.now()));} } catch (_) { /* main write succeeded; snapshot is optional */ }
      }

      catch (e) { DB = BASE_RAW ? JSON.parse(BASE_RAW) : null; PMAP = null; SRB.toast('Perubahan belum tersimpan. Penyimpanan browser tidak tersedia atau penuh. Unduh cadangan data.', 'err'); throw e; }
      w.dispatchEvent(new Event('srb:update'));
    },
    reload() { DB = null; PMAP = null; CORRUPT = null; },   // buang cache memori; data dimuat ulang dari localStorage
    corrupt() { return CORRUPT; },
    /* Salinan otomatis (1 slot) sebelum data ditimpa. Melengkapi unduhan cadangan manual. */
    snapshot() {
      if (CORRUPT) return false;
      try { localStorage.setItem(SNAP_KEY, SRB.db.exportJSON()); localStorage.setItem(SNAP_T, String(Date.now())); return true; }
      catch (e) { try { localStorage.removeItem(SNAP_KEY); localStorage.removeItem(SNAP_T); } catch (_) { } return false; }
    },
    snapshotInfo() { try { const t = +localStorage.getItem(SNAP_T); return t && localStorage.getItem(SNAP_KEY) ? { t } : null; } catch (e) { return null; } },
    restoreSnapshot() { const raw = localStorage.getItem(SNAP_KEY); if (!raw) throw new Error('Belum ada salinan otomatis'); SRB.db.importJSON(raw); },
    /* mode 'kosong'  : hapus riwayat (nota, stok masuk, koreksi, tutup kasir); barang tetap, stok 0.
     * mode 'bersih'  : hapus SEMUA barang & riwayat (mulai dari nol).
     * mode undefined : ganti dengan data contoh fiktif.
     * Akun, password, identitas toko, dan pengaturan nota/ongkir/QRIS TIDAK diubah. */
    reset(mode) {
      if (SRB.assertWritable) SRB.assertWritable();
      const cur = SRB.db.get(), okCur = !CORRUPT && cur.users.length > 0;
      if (!CORRUPT) SRB.db.snapshot();
      let nd;
      if (typeof mode === 'string' && mode.indexOf('part:') === 0) {
        const fn = SRB.RESET_PARTS[mode.slice(5)]; if (!fn || !okCur) throw new Error('Bagian data tidak dikenal');
        nd = JSON.parse(JSON.stringify(cur)); fn(nd);
      } else if (mode === 'kosong' && okCur) {
        nd = JSON.parse(JSON.stringify(cur)); nd.tx = []; nd.masuk = []; nd.koreksi = []; nd.shift = []; nd.cash = []; nd.returns = []; nd.openShifts = []; nd.audit = []; nd.products.forEach(p => { p.stok = 0; if (p.stokWarna) Object.keys(p.stokWarna).forEach(w => { p.stokWarna[w] = 0; }); });
      } else {
        nd = SRB.seed(mode === 'bersih' ? 'bersih' : undefined);
        if (okCur) {
          nd.users = cur.users;
          nd.settings = cur.settings;
          const usernames = new Set(cur.users.map(user => user.username));
          const owner = cur.users.find(user => user.role === 'owner') || cur.users[0];
          for (const note of nd.tx) {
            if (!usernames.has(note.kasir)) note.kasir = owner.username;
          }
        }
      }
      SRB.migrate(nd);
      put(JSON.stringify(nd));
      BASE_RAW = localStorage.getItem(DB_KEY); DB = nd; CORRUPT = null; PMAP = null; w.dispatchEvent(new Event('srb:update'));
    },
    exportJSON() { return JSON.stringify(SRB.db.get()); },
    /* Pulihkan cadangan: validasi skema lengkap dulu; bila gagal disimpan, data lama dikembalikan (rollback). */
    importJSON(txt) {
      if (SRB.assertWritable) SRB.assertWritable();
      let o; try { o = JSON.parse(txt); } catch (e) { throw new Error('File bukan JSON yang valid'); }
      const err = SRB.validateDB(o); if (err) throw new Error('Cadangan ditolak: ' + err);
      SRB.migrate(o);
      SRB.db.get(); SRB.db.snapshot();
      const old = DB, oldC = CORRUPT; DB = o; CORRUPT = null; PMAP = null;
      try { put(JSON.stringify(DB)); BASE_RAW = localStorage.getItem(DB_KEY); }
      catch (e) { DB = old; CORRUPT = oldC; PMAP = null; throw new Error('Penyimpanan penuh, data lama tidak diubah'); }
      w.dispatchEvent(new Event('srb:update'));
    }
  };
  /* Layar pemulihan: tampil bila data di browser rusak. Tidak ada yang ditimpa sebelum pengguna memilih. */
  SRB.recovery = () => {
    if (SRB._recShown) return; SRB._recShown = true;
    const show = () => {
      const bad = CORRUPT; if (!bad) return;
      const ov = d.createElement('div');
      ov.setAttribute('style', 'position:fixed;inset:0;z-index:99999;background:#0f172a;display:flex;align-items:center;justify-content:center;padding:20px;font-family:Poppins,system-ui,Arial,sans-serif');
      ov.innerHTML = '<div style="background:#fff;max-width:520px;width:100%;border-radius:14px;padding:24px;line-height:1.5;color:#1e293b"><h2 style="margin:0 0 8px;font-size:20px">Data toko tidak bisa dibaca</h2>' +
        '<p style="margin:0 0 6px">Aplikasi <b>tidak menimpa</b> data Anda. Salinan data yang bermasalah sudah disimpan di browser ini.</p><p style="margin:0 0 16px;color:#64748b;font-size:14px">Penyebab: ' + SRB.esc(bad.why) + '.</p>' +
        '<div style="display:flex;flex-direction:column;gap:10px"><button id="rc-dl" style="padding:11px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;font-size:15px;cursor:pointer">1. Unduh salinan data yang bermasalah</button>' +
        '<label style="padding:11px;border-radius:8px;border:1px solid #cbd5e1;font-size:15px;cursor:pointer;text-align:center;display:block">2. Pulihkan dari file cadangan (.json)<input id="rc-f" type="file" accept=".json" hidden></label>' +
        '<button id="rc-new" style="padding:11px;border-radius:8px;border:0;background:#dc2626;color:#fff;font-size:15px;cursor:pointer">3. Mulai dari nol (kosong, akun kembali ke bawaan)</button></div>' +
        '<p id="rc-msg" style="margin:12px 0 0;color:#b3261e;font-size:14px"></p></div>';
      d.body.appendChild(ov);
      const msg = t => { ov.querySelector('#rc-msg').textContent = t; };
      ov.querySelector('#rc-dl').addEventListener('click', () => dl(bad.raw, 'data-bermasalah-tb-srb-' + SRB.dayKey(Date.now()) + '.json'));
      ov.querySelector('#rc-f').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { SRB.db.importJSON(r.result); location.reload(); } catch (err) { msg(err.message); } }; r.readAsText(f); });
      ov.querySelector('#rc-new').addEventListener('click', () => { if (!w.confirm('Mulai dari nol? Salinan data bermasalah tetap tersimpan di browser, tetapi tidak akan tampil lagi. Sebaiknya unduh salinannya dulu (tombol 1).')) return; try { SRB.db.reset('bersih'); location.reload(); } catch (err) { msg(err.message); } });
    };
    if (d.body) show(); else d.addEventListener('DOMContentLoaded', show);
  };
  /* Skema wajib: tiap bagian harus ada dan bertipe benar, supaya login/halaman tidak crash setelah restore. */
  SRB.validateDB = o => {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return 'isi file bukan objek data toko';
    for (const k of ['products', 'tx', 'masuk', 'koreksi', 'suppliers', 'users']) if (!Array.isArray(o[k])) return 'bagian "' + k + '" tidak ada / bukan daftar';
    if (o.shift !== undefined && !Array.isArray(o.shift)) return 'bagian "shift" bukan daftar';
    if (o.v !== undefined && (!Number.isInteger(o.v) || o.v < 1 || o.v > 4)) return 'Format cadangan tidak didukung';
    if (!o.settings || typeof o.settings !== 'object' || Array.isArray(o.settings)) return 'bagian "settings" tidak ada';
    const text = s => typeof s === 'string' && s.trim().length > 0;
    const money = n => Number.isSafeInteger(n) && n >= 0;
    const time = n => Number.isSafeInteger(n) && n >= 0;
    const price = n => Number.isFinite(n) && n >= 0 && n <= 1e9;
    const quantity = (n, unit, positive) => Number.isFinite(n) && (positive ? n > 0 : n >= 0) && Number.isSafeInteger(Math.round(n * 100)) && Math.abs(n * 100 - Math.round(n * 100)) < 0.00001 && (['meter','kg','liter'].includes(String(unit).toLowerCase()) || Number.isInteger(n));
    const unique = (rows, key, normalize) => { const seen = new Set(); return rows.every(x => { if (!x || !text(x[key])) return false; const k = normalize ? x[key].trim().toLowerCase() : x[key]; if (seen.has(k)) return false; seen.add(k); return true; }); };
    if (!unique(o.users, 'username', true) || !o.users.every(u => text(u.nama) && text(u.hash) && ['owner','kepala','kasir'].includes(u.role) && (u.aktif === undefined || typeof u.aktif === 'boolean'))) return 'akun pengguna tidak valid / username ganda';
    if (!o.users.some(u => u.role === 'owner' && u.aktif !== false)) return 'tidak ada akun owner aktif yang valid';
    const users = new Set(o.users.map(u => u.username));
    if (!unique(o.products, 'id') || !o.products.every(p => text(p.nama) && text(p.satuan) && quantity(p.stok, p.satuan, false) && price(p.harga_beli) && price(p.harga_jual) && p.harga_jual > 0 && (p.min === undefined || quantity(p.min, p.satuan, false)))) return 'ada barang dengan stok / harga tidak valid atau ID ganda';
    const skus = new Set();
    for (const p of o.products) { if (!text(p.sku)) return 'kode barang tidak lengkap'; const key = p.sku.trim().toLowerCase(); if (skus.has(key)) return 'kode barang ganda'; skus.add(key); }
    const products = new Map(o.products.map(p => [p.id, p]));
    const actor = x => x && time(x.t) && users.has(x.by);
    const cancellation = x => actor(x) && text(x.alasan);
    if (!o.suppliers.every(s => typeof s === 'string')) return 'daftar supplier tidak valid';
    const st = o.settings;
    if (!st.toko || !text(st.toko.nama) || !['gudang','subjudul','alamat','telp'].every(k => typeof st.toko[k] === 'string') || !st.nota || !['58','80','a5'].includes(st.nota.ukuran) || typeof st.nota.footer !== 'string' || typeof st.nota.autoCetak !== 'boolean' || !st.bank || !['nama','rek','an'].every(k => typeof st.bank[k] === 'string') || !Array.isArray(st.ongkir) || !st.ongkir.every(x => x && text(x.label) && money(x.tarif))) return 'pengaturan toko / pembayaran tidak lengkap';
    if (!unique(o.tx, 'no')) return 'nomor nota ganda / tidak valid';
    for (const x of o.tx) {
      if (!time(x.t) || !users.has(x.kasir) || !['T','B','Q','BON'].includes(x.metode) || !Array.isArray(x.items) || !x.items.length || !money(x.total) || x.total <= 0 || !money(x.bayar) || typeof x.pelanggan !== 'string' || (x.lunas !== undefined && typeof x.lunas !== 'boolean')) return 'ada nota dengan data tidak lengkap';
      let subtotal = 0; const ids = new Set();
      for (const l of x.items) {
        const p = Array.isArray(l) && products.get(l[0]);
        const lk = Array.isArray(l) ? l[0] + '|' + (l[5] || '') + '|' + (l[9] || '') : '';
        if (!p || ids.has(lk) || !quantity(l[1], l[5] || p.satuan, true) || !price(l[2]) || l[2] <= 0 || !price(l[3]) || [4,5,6,7,9].some(i => l[i] !== undefined && !text(l[i])) || (l[8] !== undefined && !(Number.isFinite(l[8]) && l[8] > 0 && l[8] <= 1e6))) return 'rincian / jumlah barang nota tidak valid';
        ids.add(lk); subtotal += Math.round(l[1] * l[2]);
      }
      const diskon = x.diskon === undefined ? 0 : x.diskon, ongkir = x.ongkir === undefined ? 0 : x.ongkir;
      if (!money(subtotal) || !money(diskon) || diskon > subtotal || !money(ongkir) || x.total !== subtotal - diskon + ongkir) return 'total nota tidak sesuai rincian, diskon, dan ongkir';
      if ((x.sales !== undefined && (typeof x.sales !== 'string' || x.sales.length > 40)) || (x.po !== undefined && (typeof x.po !== 'string' || x.po.length > 40)) || (x.faktur !== undefined && x.faktur !== 'pajak')) return 'data sales, faktur, atau nomor PO nota tidak valid';
      if (x.batal !== undefined && (!cancellation(x.batal) || x.batal.t < x.t)) return 'data pembatalan nota tidak valid';
      if (x.lunasInfo !== undefined && (!actor(x.lunasInfo) || x.lunasInfo.t < x.t)) return 'data penerimaan pembayaran tidak valid';
      if (x.metode === 'T' && (x.lunas === false ? x.bayar !== 0 : x.bayar < x.total)) return 'pembayaran tunai tidak sesuai total';
      if (['B','Q'].includes(x.metode) && (x.lunas === false ? x.bayar !== 0 : x.bayar !== x.total || !text(x.ref) || x.ref.trim().length < 4)) return 'saldo / referensi pembayaran non-tunai tidak valid';
    }
    for (const [key, delta] of [['masuk', false], ['koreksi', true]]) {
      if (!unique(o[key], 'id')) return 'ID ganda / rusak pada ' + key;
      for (const x of o[key]) {
        const p = products.get(x.pid), n = delta ? Math.abs(x.delta) : x.qty;
        if (!p || !actor(x) || !quantity(n, p.satuan, true) || (delta ? !Number.isFinite(x.delta) || !text(x.alasan) : !price(x.hb)) || (x.batal !== undefined && (!cancellation(x.batal) || x.batal.t < x.t))) return 'riwayat ' + key + ' tidak valid';
      }
    }
    if (!unique(o.shift || [], 'id')) return 'ID tutup kasir ganda / tidak valid';
    for (const x of o.shift || []) {
      if (!users.has(x.kasir) || !time(x.from) || !time(x.to) || x.to < x.from || !money(x.awal) || !money(x.hitung) || !Number.isSafeInteger(x.tunai) || !money(x.transfer) || !money(x.qris) || !money(x.pending) || !money(x.n) || !Number.isSafeInteger(x.selisih) || x.selisih !== x.hitung - x.awal - x.tunai || typeof x.catatan !== 'string') return 'data / saldo tutup kasir tidak valid';
    }
    const validCopies = copies => Array.isArray(copies) && copies.length === 3 && copies.every(c => c && typeof c.warna === 'string' && typeof c.penerima === 'string');
    if (o.settings.bonCopies !== undefined && !validCopies(o.settings.bonCopies)) return 'pengaturan rangkap BON tidak valid';
    for (const x of o.tx.filter(x => x.metode === 'BON')) {
      const b = x.bon;
      if (!b || !text(b.telepon) || !time(b.due) || b.due < x.t || !Array.isArray(b.payments) || b.payments.length > 4) return 'data BON tidak lengkap';
      if (b.copies !== undefined && !validCopies(b.copies)) return 'rangkap nota BON tidak valid';
      let paid = 0;
      const ids = new Set();
      for (const p of b.payments) {
        if (!p || !text(p.id) || ids.has(p.id) || !actor(p) || p.t < x.t || !money(p.amount) || p.amount <= 0 || !['T','B','Q'].includes(p.metode) || (p.metode !== 'T' && (!text(p.ref) || p.ref.trim().length < 4)) || p.before !== x.total - paid || p.after !== p.before - p.amount) return 'riwayat cicilan BON tidak valid';
        ids.add(p.id); paid += p.amount;
      }
      if (paid > x.total || x.bayar !== paid || x.lunas !== (paid === x.total) || (b.payments.length === 4 && paid !== x.total)) return 'sisa BON tidak sesuai riwayat pembayaran';
    }
    return null;
  };
  /* v4: kategori juga disimpan pada indeks 7. Kategori lama memakai katalog saat migrasi; riwayat yang tidak pernah direkam tidak dapat ditebak. */
  /* Kemasan cat & thinner (aturan toko): cat 5 kg = galon; semua ukuran liter (1 L, 2 L, 5 L, ...) = kaleng. */
  SRB.kemasan = p => {
    if (!p || !/^(cat|thinner)$/i.test(String(p.kategori || '').trim())) return '';
    const uk = String(p.ukuran || '') + ' ' + String(p.nama || '');
    if (/(^|\s)\d+([.,]\d+)?\s*(liter|ltr|l)\b/i.test(uk)) return 'kaleng';
    if (/^cat$/i.test(String(p.kategori).trim()) && /(^|\s)5\s*kg\b/i.test(uk)) return 'galon';
    return '';
  };
  SRB.migrate = o => {
    (o.products || []).forEach(p => { const k = SRB.kemasan(p); if (k && p.satuan !== k) p.satuan = k; });
    if (!Array.isArray(o.shift)) o.shift = [];
    for (const k of ['cash', 'returns', 'openShifts', 'audit', 'opname']) if (!Array.isArray(o[k])) o[k] = [];
    if (!Array.isArray(o.customers)) o.customers = SRB.legacyCustomers(o);
    if (!Array.isArray(o.employees)) o.employees = [];
    for (const k of ['supplierProfiles', 'supplierBills']) if (!Array.isArray(o[k])) o[k] = [];
    /* Tanda DATA CONTOH. Data lama (tanpa tanda) dikenali dari ciri data bawaan: koreksi 'K1' atau katalog P001/CAT-001 dengan >=150 barang. */
    if (o.demo === undefined) o.demo = o.koreksi.some(k => k && k.id === 'K1' && k.alasan === 'Pecah saat bongkar muat') || (o.products.length >= 150 && o.products.some(p => p.id === 'P001' && p.sku === 'CAT-001'));
    const pm = new Map(o.products.map(p => [p.id, p]));
    o.tx.forEach(x => {
      if (x.metode !== 'BON' && x.lunas === undefined) x.lunas = true;
      if (x.diskon === undefined) x.diskon = 0; if (x.ongkir === undefined) x.ongkir = 0;
      x.items.forEach(l => { const p = pm.get(l[0]); if (l[4] === undefined) l[4] = p ? p.nama : l[0]; if (l[5] === undefined) l[5] = p ? p.satuan : ''; if (l[6] === undefined) l[6] = p ? p.sku : ''; if (l[7] === undefined) l[7] = p && p.kategori ? p.kategori : 'Lainnya'; });
    });
    o.tx.sort((a, b) => a.t - b.t);
    o.v = 4; return o;
  };
  // Update real-time antar tab: bila tab lain mengubah data, muat ulang & beri tahu halaman ini.
  w.addEventListener('storage', e => { if (e.key === DB_KEY) { const bad = !!CORRUPT; SRB.db.reload(); if (bad) { location.reload(); return; } w.dispatchEvent(new Event('srb:update')); } });
  SRB.P = id => { if (!PMAP) { PMAP = new Map(); SRB.db.get().products.forEach(p => PMAP.set(p.id, p)); } return PMAP.get(id); };
  SRB.settings = () => SRB.db.get().settings;
  const KATEGORI_DASAR = ['Cat', 'Thinner', 'Kuas', 'Granit', 'Keramik', 'Roofing', 'Kabel', 'Lampu', 'Stepnosing', 'Lem', 'Amplas', 'Steker & Saklar', 'Kloset', 'Semen & Besi', 'Pipa & Kran'];
  // Daftar kategori = kategori dasar + kategori baru yang pernah dibuat saat menambah barang.
  Object.defineProperty(SRB, 'KATEGORI', { get() { const x = KATEGORI_DASAR.slice(); SRB.db.get().products.forEach(p => { if (p.kategori && !x.includes(p.kategori)) x.push(p.kategori); }); return x; } });

  /* Satuan yang boleh pecahan (eceran): meter, kg, liter. Satuan lain harus bilangan bulat. */
  SRB.isDecimalUnit = p => ['meter', 'kg', 'liter'].includes(String((p && p.satuan) || '').toLowerCase());
  SRB.qtyNorm = (p, v) => { v = +v || 0; return SRB.isDecimalUnit(p) ? Math.round(v * 100) / 100 : Math.floor(v); };
  SRB.qtyStep = p => SRB.isDecimalUnit(p) ? 'any' : '1';
  SRB.round2 = v => Math.round(v * 100) / 100;
  SRB.MAX_DISKON_KASIR = 0.10; // kasir maksimal memberi diskon 10% dari subtotal; owner bebas
  // Kasir boleh mengisi potongan berapa pun, tetapi potongan nota wajib disetujui owner (lihat Izin ubah harga)
  SRB.maxDiskon = sub => SRB.isOwner() ? sub : Math.max(0, sub - 1);
  /* Tawar-menawar per barang: harga satuan boleh diturunkan di keranjang.
   * Kasir: paling rendah 10% di bawah harga normal dan tidak di bawah modal; owner bebas (minimal Rp 1). */
  SRB.hargaMinSet = p => p.harga_min > 0 ? Math.min(p.harga_min, p.harga_jual) : 0;   // batas terendah yang diatur owner per barang (0 = ikut aturan umum)
  // Batas bawah harga yang boleh DIMINTA kasir: tidak di bawah modal / harga minimum barang. Tetap perlu izin owner.
  SRB.minHarga = p => SRB.isOwner() ? 1 : Math.min(p.harga_jual, Math.max(p.harga_beli || 0, SRB.hargaMinSet(p)) || 1);
  /* Satuan jual bertingkat: stok selalu disimpan dalam satuan dasar (p.satuan, mis. meter / kg / pcs).
   * p.jual = [{satuan:'roll', isi:100, harga:679000}] -> 1 roll mengurangi stok 100 meter. */
  SRB.DECIMAL_UNITS = ['meter', 'kg', 'liter'];
  /* Katalog warna per merek/jenis cat. Tiap item: [nama, kode, tanda, hex]; hex kosong = transparan. Warna disalin dari kartu warna aslinya.
   * Nilai warna yang disimpan di barang dan nota = 'Nama Kode' (tanpa kode: 'Nama'). Propan Decor: C = Decorcryl, L = Decorlotus. */
  SRB.KATALOGS = [{"id":"propan","nama":"Propan Decor (ready mix Decorcryl / Decorlotus)","legend":true,"grup":[{"judul":"","cols":5,"items":[["Satin White","4105","CL","#F3EAEB"],["Soft Blue","5103","CL","#D8E5F5"],["Violet","5102","C","#CFD1E8"],["Sassy Lilac","4108","CL","#D0C6E1"],["River Rouge","4402","C","#9681BC"],["Geranium","3304","C","#DA272D"],["Natural Red","3305","C","#AC2625"],["Misty Pink","4104","CL","#D8BDCE"],["Resounding Rose","4102","CL","#EFA9CD"],["Tulip","3309","C","#EB799A"],["Tangerine","2303","C","#EC673A"],["Smokey Topaz","1301","C","#D1AA35"],["Banana","8107","CL","#FFF8AF"],["Cheese","1201","C","#F7D347"],["Bright Yellow","1203","C","#FFD749"],["Cornfield","1206","C","#FFC066"],["Light Stone","1404","C","#BB9E7E"],["Olive","8113","C","#E1D799"],["Paradise Green","8203","C","#D0D428"],["Bamboo","8105","C","#D4DE97"],["Surf Green","8102","CL","#D2D9B7"],["Aspen Leaf","8104","C","#DEE1C4"],["Green Tea","8201","C","#BAD876"],["Inland","7409","C","#75BF80"],["Adam Green","7108","CL","#BED8B1"],["Sky Blue","7101","C","#DEEFE7"],["Ice Blue","6106","CL","#EBF5F4"],["Bright Blue","5408","C","#0169B2"],["Regatta","5419","C","#3B86B0"],["Blue Tuscany","5109","CL","#9BCBEF"],["Serene Sea","5110","CL","#ACD5E9"],["Aquamarine","6102","CL","#8DD2F3"]]},{"judul":"","cols":4,"items":[["Macadamia","8116","CL","#FFF9DF"],["Butternut","1110","CL","#FEECC6"],["Golden Shower","1120","CL","#FFECD3"],["Magnolia","1114","CL","#FFE4B7"],["Sagoo","1111","CL","#FFEBBC"],["Lotus","1134","CL","#FFE3BE"],["Apricot","1141","C","#FDD6AD"],["Jimbaran Beige","1118","C","#D8C7A9"],["Jasmine","2105","L","#FDEADC"],["Rose Pink","2110","CL","#FDD8CF"],["Peach Whisper","2106","C","#F6D1B4"],["Coral Red","2411","C","#D58A75"],["Calm Grey","7110","CL","#EAE9E7"],["Dove","9105","C","#C2C3BB"],["Smoke Grey","8101","C","#B6B6AC"],["Persian Plum","3409","C","#B06869"],["Prime Grey","9401","C","#A8A39D"],["Castle Grey","8405","C","#9F998B"],["Brown Stone","2407","C","#6A523A"],["Black","9406","C","#010101"]]}]},{"id":"avian_kb","nama":"Avian Kayu dan Besi","grup":[{"judul":"","cols":4,"items":[["Natural White","110","","#FFFEF9"],["Broken White","370","","#F9F7BE"],["Pearl White","461","","#F7F6BD"],["Lunar Cream","462","","#F8E893"],["Banana","470","","#F4EA66"],["Lemonade","480","","#F1EB0F"],["Flame Orange","190","","#EF4E32"],["Chile Red","178","","#DE3329"],["Sunrise","191","","#F2672E"],["Golden Brown","329","","#9B503B"],["Copra Brown","330","","#8E4620"],["Light Mahogany","334","","#7D342B"],["Golden Yellow","466","","#FFC728"],["Medium Yellow","465","","#F9A430"],["Carrot","160","","#F16739"],["Vermillion","192","","#B1212A"],["Sunkist","199","","#F49322"],["Pumpkin Orange","179","","#F57D40"],["Mocha","310","","#8F424C"],["Maroon","194","","#5E0D13"],["Candy Brown","301","","#7E5B3F"],["Suede","303","","#665744"],["Leather","305","","#41383B"],["Saddle Brown","306","","#3F2E24"],["Golden Honey","328","","#A48149"],["Caramel Apple","333","","#A06B29"],["Cinnamon","309","","#7C4B46"],["Mahogany Brown","331","","#6D2818"],["Super Black","SB","","#0A0B0D"]]}]},{"id":"nodrop","nama":"Avian No Drop (ready mix)","grup":[{"judul":"","cols":4,"items":[["Transparan","001","",""],["Champagne","035","","#FBFACE"],["Pineapple","060","","#F7F6B5"],["Banana","025","","#F6CF0E"],["Brilliant White","BW","","#FFFFFF"],["Peachy","065","","#FAEBC0"],["Orange","061","","#FCBE85"],["Carrot","062","","#F89F45"],["Putih","009","","#FFFFFF"],["Kuning","017","","#FCEDB4"],["Papaya","019","","#F18348"],["Safari","066","","#985E38"],["Sakura","063","","#FCF0F4"],["Strawberry","029","","#F1A1AE"],["Red Apple","064","","#9A2724"],["Merah","007","","#7B2121"],["Lakestone","032","","#E0DFDA"],["Sandstone","031","","#BFB29F"],["Mocha","011","","#847B72"],["Coklat","006","","#602C1F"],["Abu Vulkanik","033","","#C1C8D0"],["Abu-abu Muda","010","","#9BA6AC"],["Gun Metal","024","","#61686E"],["Abu-abu","002","","#484D53"],["M White","MW","","#F5F8FD"],["Biru Laut","036","","#93D7E2"],["Biru","004","","#22A4DE"],["Biru Cerah","022","","#1968B3"],["Lime","057","","#D7E9C1"],["Apple","026","","#C4DE87"],["Melon","021","","#98CB54"],["Kiwi","020","","#43B74A"],["Tosca","058","","#63C4B0"],["Guava","034","","#0E7B41"],["Biru Dongker","059","","#173F72"],["Hitam","003","","#0B0C0E"]]}]},{"id":"permaproof","nama":"Permaproof","grup":[{"judul":"","cols":4,"items":[["Transparent","911","",""],["White","900","","#FFFFFF"],["Passion Grey","903","","#A7AFB1"],["Blue","901","","#04BCEE"],["Leaf","912","","#7DAD40"],["Nagoya Green","904","","#063C24"],["Ash Grey","918","","#818286"],["Beige","914","","#EFD59A"],["Apricot","915","","#EF9B2B"],["Papaya","916","","#F15B29"],["Grey","902","","#515B5D"],["Wood","906","","#9D4736"],["Oxide Red","905","","#5E2013"],["Mocha","909","","#89796C"],["Coffee Brown","908","","#3A2C2B"]]}]},{"id":"nippon_ws","nama":"Nippon Paint Woodstain","grup":[{"judul":"","cols":4,"items":[["Clear Matt","112","","#DFBF85"],["Clear Gloss","111","","#E5C68E"],["Pine","108","","#E1AB3A"],["Oak","106","","#E59D40"],["Cherry","105","","#D87B29"],["Walnut","101","","#BA5C35"],["Palisander","103","","#6E382B"],["Akasia","102","","#43312B"],["Ebony","110","","#3E2F26"],["Olive Grey","107","","#6A4C3A"],["Mahogany","104","","#5E3024"],["Antique Black","109","","#3B3027"]]}]},{"id":"propan_ws","nama":"Propan Woodstain","grup":[{"judul":"","cols":4,"items":[["CS W 47","","","#969607"],["CS W50","","","#E08C52"],["CS W 42","","","#426154"],["CS W 34","","","#7B4E1A"],["Clear Gloss","","","#DEBA7D"],["Cherry","","","#E05914"],["Teak","","","#854923"],["Walnut","","","#643330"],["Light Walnut","","","#904B29"],["Dark Brown","","","#382726"],["Akasia","","","#302222"],["Akasia Bali","","","#2C201F"],["Palisander","","","#2A2427"]]}]},{"id":"decolux","nama":"Decolux Wood and Metal Paint (Warna Agung)","grup":[{"judul":"Gloss","cols":4,"items":[["Light Cream Yellow","802","","#DCBF7B"],["Tarakan White","8011","","#E0DB9F"],["Smart Cream","8016","","#F68B30"],["Pale Lemon","894","","#F6E597"],["Tomato Orange","8017","","#E87A49"],["Pretty Yellow","8014","","#EEE858"]]},{"judul":"","cols":5,"items":[["White","8000","","#F8F8F9"],["Pink","875","","#F0B4AD"],["Signal Red","828","","#B02028"],["Gambir","830","","#DD5F2D"],["Traffic Yellow","870","","#EEC024"],["Putih Ayu","801","","#F1EEF3"],["Pthalein Red","8037","","#E3668B"],["Hokian Red","8036","","#942921"],["Golden Brown","825","","#733918"],["Oker Brown","8029","","#A55F30"],["SW","","","#F1F1F2"],["Antelope","8038","","#D72833"],["Redwood","8035","","#4B1B24"],["Magic Red","8033","","#581D14"],["Old Brown","8030","","#895030"]]},{"judul":"","cols":5,"items":[["Belinda White","8012","","#EAE2C8"],["Vellum","872","","#BEC5AA"],["Carita Blue","8020","","#356EAD"],["Permutt Green","864","","#7CC2A8"],["Belimbing","8024","","#8BC768"],["Pale Yellow","873","","#DFD3A9"],["Asmat Grey","8023","","#949A8A"],["Sky Blue","861","","#4974A8"],["Eggshell Blue","890","","#669687"],["Spring Green","869","","#559751"],["Ivory","846","","#A49A78"],["Dover Grey","850","","#858B77"],["Optimist Blue","8021","","#184C8A"],["Inlet Blue","856","","#88A4A9"],["Bamboo Green","8026","","#1A7552"],["Dark Earth","814","","#6D6561"],["Cement Grey","8022","","#788A8D"],["Ocean Blue","845","","#1B4074"],["Fresh Green","8025","","#509FAD"],["Perfect Green","8027","","#194923"],["Mahoni","824","","#4B433E"],["Smoke Grey","893","","#767B79"],["Mood Purple","8040","","#8470B3"],["Blue Green","878","","#327079"],["Selecta Green","8028","","#003C2C"],["Black","8001","","#231F20"],["Leather","843","","#221412"],["West Pumpkin","8039","","#693260"],["Tosca","879","","#4A756E"],["Bottle Green","800","","#172A24"]]},{"judul":"Doff","cols":4,"items":[["White","","","#F1F1F2"],["Leather","81402","","#2F010B"],["Black","","","#231F20"],["Black Semidoff","8004","","#3E3D3F"]]},{"judul":"Metallic","cols":4,"items":[["Silver","8002","","#C0C0C0"],["Gold","8003","","#B66927"],["Copper","8005","","#AF4F30"]]}]}];
  SRB.WARNA_INFO = {};
  SRB.KATALOGS.forEach(k => k.grup.forEach((g, gi) => g.items.forEach(c => { const v = c[0] + (c[1] ? ' ' + c[1] : ''); SRB.WARNA_INFO[v] = { nama: c[0], kode: c[1], tag: c[2], hex: c[3], kat: k.id, g: k.id + ':' + gi, cols: g.cols, judul: g.judul }; })));
  SRB.warnaList = id => { const k = SRB.KATALOGS.find(x => x.id === id); return k ? [].concat(...k.grup.map(g => g.items.map(c => c[0] + (c[1] ? ' ' + c[1] : '')))) : []; };
  SRB.WARNA_KATALOG = SRB.warnaList('propan');
  SRB.WARNA_TEMBOK = SRB.WARNA_MINYAK = SRB.WARNA_WATERPROOF = SRB.WARNA_KATALOG;
  SRB.warnaParts = w => SRB.WARNA_INFO[w] ? { nama: SRB.WARNA_INFO[w].nama, kode: SRB.WARNA_INFO[w].kode } : (() => { const m = /^(.*\S)\s+(\d{4})$/.exec(String(w)); return m ? { nama: m[1], kode: m[2] } : { nama: String(w), kode: '' }; })();
  /* Palet katalog warna: kode warna tiap nama warna ready mix (hanya tampilan; yang tersimpan di nota tetap namanya). */
  SRB.WARNA_HEX = { 'Putih': '#FAFAF8', 'Broken White': '#F1EDE2', 'Putih Gading': '#F3E9D0', 'Krem': '#EEDDB5', 'Kuning Muda': '#F6E78C', 'Kuning Gading': '#EBD997', 'Salem (Peach)': '#F5C3A3', 'Pink Muda': '#F3C5CE', 'Ungu Muda': '#CDBFDF', 'Biru Muda': '#BDD8EE', 'Biru Langit': '#9ACBEA', 'Hijau Muda': '#C3E0B4', 'Hijau Apel': '#A4CE6A', 'Abu-abu Muda': '#D4D6D9', 'Abu-abu': '#9A9EA3', 'Coklat Susu': '#C8A688', 'Hitam': '#1B1B1D', 'Hitam Doff': '#303033', 'Silver': '#BEC2C7', 'Merah': '#C62828', 'Merah Marun': '#7B1E2B', 'Merah Bata': '#A5412F', 'Oranye': '#EF7D1A', 'Kuning': '#F4C20D', 'Hijau': '#2E8B4A', 'Hijau Tua': '#1E5B3A', 'Biru': '#1F5FBF', 'Biru Tua': '#14306B', 'Coklat': '#7A4B2A', 'Coklat Tua': '#4A2E1B', 'Transparan': '' };
  Object.keys(SRB.WARNA_INFO).forEach(v => { SRB.WARNA_HEX[v] = SRB.WARNA_INFO[v].hex; });
  SRB.warnaHex = n => SRB.WARNA_HEX[n] != null ? SRB.WARNA_HEX[n] : '#CCCCCC';
  /* Bulatan warna kecil; 'Transparan' digambar kotak-kotak. */
  SRB.swatch = (n, cls) => '<i class="swatch' + (cls ? ' ' + cls : '') + (SRB.warnaHex(n) ? '' : ' clear') + '" style="' + (SRB.warnaHex(n) ? 'background:' + SRB.warnaHex(n) : '') + '" aria-hidden="true"></i>';
  /* Stok per warna (cat ready mix): p.stokWarna = { 'Nama Kode': jumlah }. Jumlah semua warna selalu sama dengan p.stok (satuan dasar). */
  SRB.hasWarna = p => !!p && Array.isArray(p.warna) && p.warna.length > 0;
  SRB.stokW = (p, w) => SRB.round2(Number(p && p.stokWarna && p.stokWarna[w]) || 0);
  SRB.stokWarnaList = p => SRB.hasWarna(p) ? p.warna.map(w => ({ warna: w, stok: SRB.stokW(p, w) })) : [];
  /* Ubah stok satu warna (stok total diubah pemanggil). strict: warna wajib dikenal; bila tidak, pakai warna pertama (data lama tanpa warna). */
  SRB.moveWarna = (p, w, delta, strict) => {
    if (!SRB.hasWarna(p)) return;
    if (!w || !p.warna.includes(w)) { if (strict) throw new Error('Pilih warna untuk "' + p.nama + '"'); w = p.warna[0]; }
    if (!p.stokWarna || typeof p.stokWarna !== 'object') p.stokWarna = {};
    p.stokWarna[w] = SRB.round2(SRB.stokW(p, w) + delta);
  };
  /* Samakan stokWarna dengan daftar warna dan stok total. Warna dihapus harus berstok 0; selisih/ stok lama tanpa rincian dicatat di warna pertama. */
  SRB.syncStokWarna = p => {
    if (!SRB.hasWarna(p)) { delete p.stokWarna; return; }
    const old = p.stokWarna && typeof p.stokWarna === 'object' ? p.stokWarna : null, next = {};
    if (old) Object.keys(old).forEach(w => { if (!p.warna.includes(w) && SRB.round2(Number(old[w]) || 0) > 0) throw new Error('Warna "' + w + '" masih punya stok ' + SRB.num(old[w]) + ' ' + p.satuan + '. Nolkan stok warna itu lewat Stok Opname sebelum menghapusnya dari daftar.'); });
    p.warna.forEach(w => { next[w] = old ? SRB.round2(Number(old[w]) || 0) : 0; });
    const sum = SRB.round2(p.warna.reduce((a, w) => a + next[w], 0)), diff = SRB.round2((Number(p.stok) || 0) - sum);
    if (diff) next[p.warna[0]] = SRB.round2(next[p.warna[0]] + diff);
    p.stokWarna = next;
  };
  SRB.isDecimalName = n => SRB.DECIMAL_UNITS.includes(String(n || '').toLowerCase());
  SRB.units = p => p ? [{ satuan: p.satuan, isi: 1, harga: p.harga_jual, dasar: true }].concat((Array.isArray(p.jual) ? p.jual : []).filter(u => u && u.satuan && u.isi > 0 && u.harga > 0)) : [];
  SRB.unitOf = (p, name) => { const list = SRB.units(p); return name ? list.find(u => u.satuan === name) || null : list[0] || null; };
  SRB.unitLabel = (p, u) => u.dasar ? u.satuan : u.satuan + ' (isi ' + SRB.num(u.isi) + ' ' + p.satuan + ')';
  SRB.lineIsi = l => (l && l[8] > 0 ? l[8] : 1);
  SRB.lineBase = l => SRB.round2(l[1] * SRB.lineIsi(l));
  SRB.lineNormal = (l, p) => { const u = p && SRB.unitOf(p, l[5]); return u && Math.abs(u.isi - SRB.lineIsi(l)) < 1e-9 ? u.harga : 0; };
  SRB.minHargaUnit = (p, u) => { if (!u || u.dasar) return SRB.minHarga(p); if (SRB.isOwner()) return 1; return Math.min(u.harga, Math.ceil((p.harga_beli || 0) * u.isi) || 1); };
  /* Teks stok dengan satuan besar, mis. "250 meter (2 roll + 50 meter)" */
  SRB.stokText = (p, v) => {
    v = v === undefined ? p.stok : v; const base = SRB.num(v) + ' ' + p.satuan;
    const big = SRB.units(p).filter(u => !u.dasar && u.isi > 1).sort((a, b) => b.isi - a.isi)[0];
    if (!big || v < big.isi) return base;
    const n = Math.floor(v / big.isi + 1e-9), rest = SRB.round2(v - n * big.isi);
    return base + ' (' + SRB.num(n) + ' ' + big.satuan + (rest > 0 ? ' + ' + SRB.num(rest) + ' ' + p.satuan : '') + ')';
  };
  SRB.unitPrice = (l, p) => { const u = SRB.unitOf(p, l.unit) || SRB.unitOf(p), normal = u.harga; return Number.isSafeInteger(l.harga) && l.harga > 0 && l.harga < normal ? l.harga : normal; };

  /* ---------- Login ----------
   * Login diverifikasi di sisi browser; data tersimpan di localStorage. */
  SRB.hash = s => { let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36); };
  SRB.session = () => {
    let s; try { s = JSON.parse(localStorage.getItem(SESSION_KEY)); } catch (e) { return null; }
    if (s) { const u = SRB.db.get().users.find(x => x.username === s.username); if (!u || u.aktif === false) return null; s.role = u.role; s.nama = u.nama; } // akun dinonaktifkan -> sesi tidak berlaku
    return s;
  };
  const LOCK_KEY = 'tbsrb.lock.v1', MAX_GAGAL = 5, LOCK_MS = 60000;
  /* detik tersisa bila login sedang dikunci (5x gagal -> kunci 60 dtk); 0 bila tidak. Hanya penghalang ringan di sisi klien. */
  SRB.loginLock = () => { try { const k = JSON.parse(localStorage.getItem(LOCK_KEY)) || {}; return k.until > Date.now() ? Math.ceil((k.until - Date.now()) / 1000) : 0; } catch (e) { return 0; } };
  SRB.login = (username, password) => {
    if (SRB.loginLock()) return null;
    const u = SRB.db.get().users.find(x => x.username === username.trim().toLowerCase());
    if (!u || u.aktif === false || u.hash !== SRB.hash(password)) {
      let k = {}; try { k = JSON.parse(localStorage.getItem(LOCK_KEY)) || {}; } catch (e) { }
      k.n = (k.n || 0) + 1; if (k.n >= MAX_GAGAL) { k = { n: 0, until: Date.now() + LOCK_MS }; }
      localStorage.setItem(LOCK_KEY, JSON.stringify(k)); return null;
    }
    localStorage.removeItem(LOCK_KEY);
    const s = { username: u.username, nama: u.nama, role: u.role, t: Date.now() };
    localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    return s;
  };
  /* Manajemen akun (khusus owner). Akun tidak dihapus, hanya dinonaktifkan, supaya kolom 'kasir' di nota lama tetap bermakna. */
  SRB.addUser = o => {
    if (!SRB.isOwner()) throw new Error('Hanya owner yang boleh menambah akun');
    const db = SRB.db.get(), un = String(o.username || '').trim().toLowerCase(), nama = String(o.nama || '').trim();
    if (!/^[a-z0-9_.]{3,20}$/.test(un)) throw new Error('Username 3–20 karakter: huruf kecil, angka, titik, garis bawah');
    if (!nama) throw new Error('Nama wajib diisi');
    if (!['owner', 'kepala', 'kasir'].includes(o.role)) throw new Error('Peran tidak valid');
    if (String(o.password || '').length < 8) throw new Error('Password minimal 8 karakter');
    if (db.users.some(u => u.username === un)) throw new Error('Username sudah dipakai');
    db.users.push({ username: un, nama, role: o.role, hash: SRB.hash(o.password), aktif: true });
    SRB.db.save();
  };
  SRB.setUserActive = (un, aktif) => {
    if (!SRB.isOwner()) throw new Error('Hanya owner yang boleh mengubah akun');
    const db = SRB.db.get(), u = db.users.find(x => x.username === un);
    if (!u) throw new Error('Akun tidak ditemukan');
    if (!aktif) {
      if (un === (SRB.session() || {}).username) throw new Error('Tidak bisa menonaktifkan akun yang sedang dipakai');
      if (u.role === 'owner' && db.users.filter(x => x.role === 'owner' && x.aktif !== false).length < 2) throw new Error('Harus ada minimal 1 owner aktif');
    }
    u.aktif = !!aktif; SRB.db.save();
  };
  SRB.logout = () => { localStorage.removeItem(SESSION_KEY); location.href = 'login.html'; };
  SRB.isOwner = () => (SRB.session() || {}).role === 'owner';
  /* Tiga peran: owner (pemilik), kepala (Kepala Toko: stok & persetujuan harga kasir), kasir (penjualan). */
  SRB.ROLE_LABEL = { owner: 'Owner', kepala: 'Kepala Toko', kasir: 'Kasir' };
  SRB.roleLabel = r => SRB.ROLE_LABEL[r] || r;
  SRB.isKepala = () => (SRB.session() || {}).role === 'kepala';
  SRB.canGudang = () => ['owner', 'kepala'].includes((SRB.session() || {}).role);   // pemeriksaan dasar mesin; pembagian tugas (teknis = Kepala Toko, owner memantau) dijaga server/api.mjs dan menu
  SRB.homeOf = r => r === 'owner' ? 'index.html' : r === 'kepala' ? 'stok.html' : 'kasir.html';

  /* ---------- Transaksi: SELL OUT otomatis ---------- */
  SRB.nextNota = t => {
    const x = new Date(t);
    const prefix = 'SRB-' + String(x.getFullYear()).slice(2) + p2(x.getMonth() + 1) + p2(x.getDate()) + '-';
    const n = SRB.db.get().tx.reduce((max, tx) => tx.no.startsWith(prefix) ? Math.max(max, Number(tx.no.slice(prefix.length)) || 0) : max, 0) + 1;
    return prefix + String(n).padStart(4, '0');
  };

  /* ---------- Pelanggan: daftar, nama unik, skor kredit BON ---------- */
  SRB.custKey = n => String(n == null ? '' : n).toLowerCase().replace(/[^a-z0-9]/g, '');
  SRB.KREDIT = [{ k: 'A', min: 90, label: 'Sangat baik', layak: true }, { k: 'B', min: 75, label: 'Baik', layak: true }, { k: 'C', min: 55, label: 'Waspada', layak: true }, { k: 'D', min: 0, label: 'Tidak layak BON', layak: false }];
  SRB.legacyCustomers = db => {
    const map = new Map(), out = [];
    (db.tx || []).forEach(x => {
      const key = SRB.custKey(x.pelanggan); if (!key || key === 'umum') return;
      let c = map.get(key); if (!c) { c = { id: 'C' + String(out.length + 1).padStart(4, '0'), nama: String(x.pelanggan).trim(), telepon: '', alamat: '', dibuat: x.t, by: x.kasir }; map.set(key, c); out.push(c); }
      if (x.bon && x.bon.telepon) c.telepon = x.bon.telepon; if (x.alamat) c.alamat = x.alamat;
    });
    return out;
  };
  SRB.customers = () => { const db = SRB.db.get(); return Array.isArray(db.customers) ? db.customers : SRB.legacyCustomers(db); };
  SRB.custTx = c => SRB.db.get().tx.filter(x => x.pelangganId === c.id || (x.pelangganId === undefined && SRB.custKey(x.pelanggan) === SRB.custKey(c.nama)));
  SRB.custOf = tx => SRB.customers().find(c => c.id === tx.pelangganId) || SRB.customers().find(c => tx.pelangganId === undefined && SRB.custKey(c.nama) === SRB.custKey(tx.pelanggan)) || null;
  SRB.nextCustId = list => 'C' + String(list.reduce((m, c) => Math.max(m, parseInt(String(c.id).slice(1), 10) || 0), 0) + 1).padStart(4, '0');
  /* Jadwal tenor: pembayaran 1 = tanggal nota, lalu tiap minggu, pembayaran ke-4 = jatuh tempo BON. Dasar catatan keterlambatan. */
  const DAYMS = 864e5, eod = t => { const d = new Date(t); d.setHours(23, 59, 59, 999); return +d; };
  SRB.bonSlots = tx => {
    const pay = tx.bon.payments, bal = SRB.bonBalance(tx), now = Date.now();
    const count = bal === 0 && !tx.batal ? Math.max(1, pay.length) : 4, out = [];
    for (let i = 0; i < count; i++) {
      const due = i === 0 ? tx.t : i === 3 ? tx.bon.due : Math.min(eod(tx.t + 7 * i * DAYMS), tx.bon.due), p = pay[i];
      let state, daysLate = 0;
      if (p) { const late = i > 0 && p.t > eod(due); state = late ? 'late' : 'ok'; if (late) daysLate = Math.max(1, Math.round((eod(p.t) - eod(due)) / DAYMS)); }
      else if (i > 0 && !tx.batal && bal > 0 && now > eod(due)) { state = 'overdue'; daysLate = Math.max(1, Math.round((eod(now) - eod(due)) / DAYMS)); }
      else state = 'next';
      out.push({ i, due, p, state, daysLate });
    }
    const pending = out.filter(x => !x.p);
    pending.forEach((x, k) => { x.plan = k === pending.length - 1 ? bal - Math.round(bal / pending.length) * (pending.length - 1) : Math.round(bal / pending.length); });
    return out;
  };
  SRB.kreditKategori = score => SRB.KREDIT.find(x => score >= x.min);
  SRB.bonCredit = c => {
    const list = c ? SRB.custTx(c).filter(x => x.metode === 'BON' && !x.batal) : [];
    let ontime = 0, late = 0, overdue = 0, lateDays = 0, owed = 0;
    list.forEach(x => { owed += SRB.bonBalance(x); SRB.bonSlots(x).forEach(sl => { if (sl.i === 0) return; if (sl.state === 'ok') ontime++; else if (sl.state === 'late') { late++; lateDays += sl.daysLate; } else if (sl.state === 'overdue') { overdue++; lateDays += sl.daysLate; } }); });
    const score = Math.max(0, 100 - late * 10 - overdue * 20), kat = SRB.kreditKategori(score);
    const kesempatan = !!(c && c.kesempatan && c.kesempatan.sisa > 0);
    return { nota: list.length, lunas: list.filter(x => !SRB.bonBalance(x)).length, ontime, late, overdue, lateDays, owed, score, baru: list.length === 0, k: list.length ? kat.k : 'Baru', label: list.length ? kat.label : 'Belum ada riwayat BON', layak: kat.layak, kesempatan };
  };
  /* Owner memberi kesempatan satu kali BON lagi untuk pelanggan yang skornya jelek (mis. pelanggan memohon). Terpakai saat nota BON berikutnya dibuat. */
  SRB.beriKesempatanBon = (id, alasan) => {
    if (!SRB.canGudang()) throw new Error('Kesempatan BON diberikan oleh Kepala Toko');
    const db = SRB.db.get(), c = (db.customers || []).find(x => x.id === id), s = SRB.session() || {};
    if (!c) throw new Error('Pelanggan tidak ditemukan');
    alasan = String(alasan || '').trim();
    if (alasan.length < 3 || alasan.length > 200) throw new Error('Isi alasan memberi kesempatan (3 sampai 200 huruf)');
    const before = c.kesempatan;
    c.kesempatan = { t: Date.now(), by: s.username || '', alasan, sisa: 1 };
    c.riwayatKesempatan = (c.riwayatKesempatan || []).concat([{ t: c.kesempatan.t, by: c.kesempatan.by, alasan }]).slice(-20);
    try { SRB.db.save(); } catch (e) { c.kesempatan = before; c.riwayatKesempatan.pop(); throw e; }
    return c;
  };
  SRB.cabutKesempatanBon = id => {
    if (!SRB.canGudang()) throw new Error('Kesempatan BON diubah oleh Kepala Toko');
    const c = (SRB.db.get().customers || []).find(x => x.id === id);
    if (!c || !c.kesempatan || !(c.kesempatan.sisa > 0)) throw new Error('Pelanggan ini tidak punya kesempatan BON aktif');
    c.kesempatan.sisa = 0; c.kesempatan.dicabut = Date.now(); SRB.db.save(); return c;
  };
  SRB.saveCustomer = o => {
    const db = SRB.db.get(), s = SRB.session(); if (!s) throw new Error('Login dahulu');
    if (!Array.isArray(db.customers)) db.customers = SRB.legacyCustomers(db);
    const nama = String(o.nama || '').trim().replace(/\s+/g, ' '), alamat = String(o.alamat || '').trim(), key = SRB.custKey(nama);
    if (!nama || nama.length > 120) throw new Error('Nama pelanggan wajib diisi (maksimal 120 karakter)');
    if (!key || key === 'umum') throw new Error('Nama pelanggan tidak boleh "Umum" atau tanpa huruf / angka');
    if (alamat.length > 300) throw new Error('Alamat maksimal 300 karakter');
    let telepon = String(o.telepon || '').trim(); if (telepon) { const ph = SRB.phoneCheck(telepon, { required: true }); if (!ph.valid) throw new Error(ph.error); telepon = ph.national; }
    const same = db.customers.find(c => SRB.custKey(c.nama) === key && c.id !== o.id);
    if (same) throw new Error('Nama "' + same.nama + '" sudah terdaftar. Beri pembeda pada nama (mis. tambahkan nama jalan atau toko).');
    let c = o.id ? db.customers.find(x => x.id === o.id) : null;
    if (o.id && !c) throw new Error('Pelanggan tidak ditemukan');
    const before = c ? JSON.stringify(c) : null, stamped = [];
    if (c) {
      if (SRB.custKey(c.nama) !== key) {
        if (!SRB.canGudang()) throw new Error('Nama pelanggan diganti oleh Kepala Toko');
        db.tx.forEach(x => { if (x.pelangganId === undefined && SRB.custKey(x.pelanggan) === SRB.custKey(c.nama)) { x.pelangganId = c.id; stamped.push(x); } });
      }
      c.nama = nama; c.telepon = telepon; c.alamat = alamat;
    } else { c = { id: SRB.nextCustId(db.customers), nama, telepon, alamat, dibuat: Date.now(), by: s.username }; db.customers.push(c); }
    try { SRB.db.save(); }
    catch (e) { if (before) { Object.assign(c, JSON.parse(before)); stamped.forEach(x => { delete x.pelangganId; }); } else db.customers.pop(); throw e; }
    return c;
  };

  /* ---------- Izin ubah harga (kasir -> Kepala Toko) ----------
     Kasir boleh menawar harga, tetapi harga di bawah harga normal (atau potongan nota) baru bisa dipakai
     setelah Kepala Toko menekan Setujui. Satu izin hanya untuk satu barang + satuan + harga itu, dipakai sekali di satu nota.
     Status: menunggu -> disetujui / ditolak -> terpakai (setelah nota disimpan) / batal (kasir membatalkan). */
  SRB.izinList = () => { const db = SRB.db.get(); if (!Array.isArray(db.izin)) db.izin = []; return db.izin; };
  SRB.izinPending = () => SRB.izinList().filter(z => z.status === 'menunggu');
  SRB.izinById = id => SRB.izinList().find(z => z.id === id);
  SRB.mintaIzinHarga = o => {
    const s = SRB.session(); if (!s) throw new Error('Login dahulu');
    o = o || {}; const list = SRB.izinList(), t = Date.now(), alasan = String(o.alasan || '').trim().slice(0, 120);
    let z;
    if (o.jenis === 'bon') {
      // Pelanggan dengan riwayat bayar jelek: kasir tidak bisa membuat nota BON sebelum Kepala Toko memberi kesempatan
      const c = (SRB.db.get().customers || []).find(x => x.id === o.cid); if (!c) throw new Error('Pilih pelanggan terdaftar dahulu');
      const kr = SRB.bonCredit(c); if (kr.layak) throw new Error('Pelanggan ini masih layak BON, tidak perlu izin');
      if (kr.kesempatan) throw new Error('Pelanggan ini sudah punya kesempatan BON dari Kepala Toko');
      z = { jenis: 'bon', cid: c.id, nama: c.nama, kat: kr.k, skor: kr.score, owed: kr.owed };
    } else if (o.jenis === 'diskon') {
      const sub = o.sub, diskon = o.diskon;
      if (!Number.isSafeInteger(sub) || sub <= 0 || !Number.isSafeInteger(diskon) || diskon <= 0 || diskon >= sub) throw new Error('Potongan harus rupiah bulat, lebih dari 0, dan kurang dari subtotal');
      z = { jenis: 'diskon', sub, diskon };
    } else {
      const p = SRB.P(o.pid); if (!p || p.aktif === false) throw new Error('Barang tidak ditemukan');
      const u = SRB.unitOf(p, o.unit); if (!u) throw new Error('Satuan jual tidak tersedia');
      if (!Number.isSafeInteger(o.harga) || o.harga <= 0 || o.harga >= u.harga) throw new Error('Harga yang diminta harus rupiah bulat dan di bawah harga normal ' + SRB.rp(u.harga));
      if (o.harga < SRB.minHargaUnit(p, u)) throw new Error('Harga terlalu rendah: tidak boleh di bawah harga modal' + (u.dasar && SRB.hargaMinSet(p) ? ' / harga minimum ' + SRB.rp(SRB.minHarga(p)) : ''));
      z = { jenis: 'harga', pid: p.id, nama: p.nama, sku: p.sku, unit: u.satuan, normal: u.harga, harga: o.harga, qty: Number.isFinite(o.qty) ? SRB.round2(o.qty) : undefined };
    }
    // Permintaan lama dari kasir ini untuk barang/potongan yang sama dianggap batal (diganti yang baru)
    list.forEach(x => { if (x.kasir === s.username && x.status === 'menunggu' && x.jenis === z.jenis && (z.jenis === 'diskon' || z.jenis === 'bon' && x.cid === z.cid || x.pid === z.pid && x.unit === z.unit)) x.status = 'batal'; });
    const n = list.reduce((m, x) => Math.max(m, parseInt(String(x.id).slice(2), 10) || 0), 0) + 1;
    Object.assign(z, { id: 'IZ' + String(n).padStart(4, '0'), t, kasir: s.username, kasirNama: s.nama || s.username, status: 'menunggu' }, alasan ? { alasan } : {});
    list.push(z); if (list.length > 300) list.splice(0, list.length - 300);
    SRB.db.save(); return z;
  };
  SRB.putuskanIzin = (id, setuju, catatan) => {
    if (!SRB.isKepala()) throw new Error('Persetujuan harga kasir dilakukan oleh Kepala Toko');
    const z = SRB.izinById(id); if (!z) throw new Error('Permintaan tidak ditemukan');
    if (z.status !== 'menunggu') throw new Error('Permintaan ini sudah ' + z.status);
    z.status = setuju ? 'disetujui' : 'ditolak'; z.oleh = (SRB.session() || {}).username; z.tPutus = Date.now();
    if (catatan) z.catatan = String(catatan).trim().slice(0, 120);
    if (setuju && z.jenis === 'bon') {   // izin BON = memberi satu kesempatan BON pada pelanggan itu
      const c = (SRB.db.get().customers || []).find(x => x.id === z.cid);
      if (c) { c.kesempatan = { t: Date.now(), by: z.oleh, alasan: z.alasan || 'Disetujui dari permintaan kasir', sisa: 1, izin: z.id }; c.riwayatKesempatan = (c.riwayatKesempatan || []).concat([{ t: c.kesempatan.t, by: z.oleh, alasan: c.kesempatan.alasan }]).slice(-20); }
    }
    SRB.db.save(); return z;
  };
  SRB.batalIzin = id => {
    const z = SRB.izinById(id), s = SRB.session() || {}; if (!z) return null;
    if (z.kasir !== s.username) throw new Error('Bukan permintaan Anda');
    if (z.status === 'menunggu' || z.status === 'disetujui') { z.status = 'batal'; SRB.db.save(); }
    return z;
  };
  /* Izin yang masih sah untuk dipakai kasir ini */
  const izinOk = (id, kasir, cek) => { const z = id && SRB.izinById(id); return z && z.status === 'disetujui' && z.kasir === kasir && cek(z) ? z : null; };
  /* o = {items:[{pid,qty}], pelanggan, pelangganId, diskon, ongkir, alamat, metode:'T'|'B'|'Q', bayar, ref} */
  SRB.checkout = o => {
    const db = SRB.db.get(), lines = [];
    if (!SRB.session()) throw new Error('Login dahulu untuk menyimpan transaksi');
    if (SRB.isKepala()) throw new Error('Penjualan dilakukan oleh kasir');
    if (!Array.isArray(o.items)) throw new Error('Daftar barang tidak valid');
    const ids = new Set(), need = new Map(), pakaiIzin = [];
    if (!o.items.length) throw new Error('Keranjang masih kosong');
    for (const it of o.items) {
      const p = SRB.P(it.pid);
      if (!p || p.aktif === false) throw new Error('Barang tidak ditemukan atau tidak aktif');
      const u = SRB.unitOf(p, it.unit);
      if (!u) throw new Error('Satuan jual "' + it.unit + '" tidak tersedia untuk ' + p.nama);
      const warnaList = Array.isArray(p.warna) ? p.warna : [], warna = String(it.warna || '').trim();
      if (warnaList.length && !warnaList.includes(warna)) throw new Error('Pilih warna untuk "' + p.nama + '"');
      if (!warnaList.length && warna) throw new Error('Barang "' + p.nama + '" tidak punya pilihan warna');
      const key = p.id + '|' + u.satuan + '|' + warna;
      if (ids.has(key)) throw new Error('Barang ganda dalam transaksi'); ids.add(key);
      if (!Number.isFinite(it.qty) || !(it.qty > 0)) throw new Error('Jumlah "' + p.nama + '" tidak valid');
      if (Math.abs(it.qty * 100 - Math.round(it.qty * 100)) > 0.00001) throw new Error('Jumlah maksimal dua angka desimal');
      if (!SRB.isDecimalName(u.satuan) && !Number.isInteger(it.qty)) throw new Error('Jumlah "' + p.nama + '" harus bilangan bulat (satuan ' + u.satuan + ')');
      const base = SRB.round2(it.qty * u.isi), total = SRB.round2((need.get(p.id) || 0) + base); need.set(p.id, total);
      if (total > p.stok + 1e-9) throw new Error('Stok "' + p.nama + '" tidak cukup (sisa ' + SRB.stokText(p) + ')');
      if (warna) { const wk = p.id + '|' + warna, wt = SRB.round2((need.get(wk) || 0) + base); need.set(wk, wt); if (wt > SRB.stokW(p, warna) + 1e-9) throw new Error('Stok warna ' + warna + ' untuk "' + p.nama + '" tidak cukup (sisa ' + SRB.num(SRB.stokW(p, warna)) + ' ' + p.satuan + ')'); }
      let harga = u.harga;
      if (it.harga !== undefined && it.harga !== null) {
        if (!Number.isSafeInteger(it.harga) || it.harga <= 0 || it.harga > u.harga) throw new Error('Harga "' + p.nama + '" harus rupiah bulat dan tidak melebihi harga normal');
        if (!SRB.isOwner()) {
          // Kasir: harga di bawah normal wajib punya izin Kepala Toko yang cocok
          const z = izinOk(it.izin, (SRB.session() || {}).username, z => z.jenis === 'harga' && z.pid === p.id && z.unit === u.satuan && z.harga === it.harga);
          if (!z) throw new Error('Harga "' + p.nama + '" belum disetujui Kepala Toko. Tekan "Ubah harga" lalu tunggu persetujuan.');
          pakaiIzin.push(z);
        } else if (it.harga < SRB.minHargaUnit(p, u)) throw new Error('Harga "' + p.nama + '" terlalu rendah' + (SRB.isOwner() ? '' : u.dasar && SRB.hargaMinSet(p) ? '. Harga minimum barang ini ' + SRB.rp(SRB.minHarga(p)) : '. Kasir maksimal ' + Math.round(SRB.MAX_DISKON_KASIR * 100) + '% di bawah harga normal dan tidak di bawah harga modal'));
        harga = it.harga;
      }
      const line = [p.id, SRB.round2(it.qty), harga, u.dasar ? p.harga_beli : SRB.round2(p.harga_beli * u.isi), p.nama + (warna ? ' · Warna ' + warna : ''), u.satuan, p.sku, p.kategori || 'Lainnya'];
      if (!u.dasar || warna) line.push(u.isi);
      if (warna) line.push(warna);
      lines.push(line);
    }
    const sub = lines.reduce((a, l) => a + Math.round(l[1] * l[2]), 0);
    let diskon = Math.max(0, Math.min(o.diskon || 0, SRB.isOwner() ? sub : sub - 1)), ongkir = Math.max(0, o.ongkir || 0);
    if (diskon > 0 && !SRB.isOwner()) {
      // Kasir: potongan nota juga perlu izin Kepala Toko dengan nominal & subtotal yang sama
      const z = izinOk(o.izinDiskon, (SRB.session() || {}).username, z => z.jenis === 'diskon' && z.diskon === diskon && z.sub === sub);
      if (!z) throw new Error('Potongan ' + SRB.rp(diskon) + ' belum disetujui Kepala Toko. Tekan "Minta persetujuan" pada potongan.');
      pakaiIzin.push(z);
    }
    const total = sub - diskon + ongkir;
    if (![sub,diskon,ongkir,total].every(Number.isSafeInteger) || total <= 0) throw new Error('Total transaksi harus berupa rupiah bulat dan lebih dari 0');
    const nanti = o.metode === 'T' && o.nanti === true;   // tunai dibayar nanti: nota menunggu, belum ada uang masuk laci
    if (o.metode === 'T' && !nanti && (!Number.isSafeInteger(o.bayar) || !(o.bayar >= total))) throw new Error('Uang diterima harus rupiah bulat dan tidak kurang dari total');
    if (!['T','B','Q','BON'].includes(o.metode)) throw new Error('Metode pembayaran tidak valid');
    const isBon = o.metode === 'BON';
    if (isBon && !SRB.session()) throw new Error('Login dahulu untuk membuat BON');
    if (isBon && (!String(o.pelanggan || '').trim() || String(o.pelanggan).trim().toLowerCase() === 'umum')) throw new Error('Nama pelanggan BON wajib diisi');
    if (isBon) { const phone = SRB.phoneCheck(o.telepon, { required: true, mobileOnly: true }); if (!phone.valid) throw new Error(phone.error); }
    if (!Array.isArray(db.customers)) db.customers = SRB.legacyCustomers(db);
    let cust = null, newCust = null; const nm = String(o.pelanggan || '').trim().replace(/\s+/g, ' ');
    if (nm && SRB.custKey(nm) !== 'umum') {
      if (nm.length > 120) throw new Error('Nama pelanggan maksimal 120 karakter');
      const same = db.customers.find(c => SRB.custKey(c.nama) === SRB.custKey(nm));
      if (o.pelangganId) {
        cust = db.customers.find(c => c.id === o.pelangganId);
        if (!cust || SRB.custKey(cust.nama) !== SRB.custKey(nm)) throw new Error('Pelanggan terpilih tidak cocok. Pilih ulang dari daftar pelanggan.');
      } else if (same) throw new Error('Pelanggan "' + same.nama + '" sudah terdaftar. Pilih dari daftar, atau beri pembeda pada nama pelanggan baru (mis. tambahkan nama jalan atau toko).');
      else newCust = { id: SRB.nextCustId(db.customers), nama: nm, telepon: '', alamat: '', dibuat: Date.now(), by: (SRB.session() || {}).username || 'kasir' };
    }
    let pakaiKesempatan = false;
    if (isBon && cust) { const kr = SRB.bonCredit(cust); if (!kr.layak && !SRB.isOwner()) { if (kr.kesempatan) pakaiKesempatan = true; else throw new Error('Pelanggan ini kategori ' + kr.k + ' (skor ' + kr.score + '), tidak layak BON. Minta izin Kepala Toko dahulu (tombol "Minta izin BON" di kasir).'); } }
    const nonTunai = o.metode === 'B' || o.metode === 'Q', lunas = !isBon && (nonTunai ? !!o.konfirmasi : !nanti);
    if (nonTunai && lunas && String(o.ref || '').trim().length < 4) throw new Error('Referensi pembayaran wajib diisi (min. 4 karakter) bila dana sudah masuk');
    const sales = String(o.sales || '').trim(), po = String(o.po || '').trim();
    if (sales.length > 40 || po.length > 40) throw new Error('Nama sales dan nomor PO / SO maksimal 40 karakter');
    if (o.faktur !== undefined && !['non', 'pajak'].includes(o.faktur)) throw new Error('Jenis faktur tidak valid');
    const s = SRB.session() || {}, t = Date.now();
    const tx = { no: SRB.nextNota(t), t, kasir: s.username || 'kasir', pelanggan: (o.pelanggan || '').trim() || 'Umum', metode: o.metode, bayar: o.metode === 'T' ? (nanti ? 0 : o.bayar) : (lunas ? total : 0), lunas, ref: (o.ref || '').trim(), diskon, ongkir, alamat: ongkir > 0 ? (o.alamat || '') : '', total, items: lines };
    if (sales) tx.sales = sales; if (po) tx.po = po; if (o.faktur === 'pajak') tx.faktur = 'pajak';
    if (pakaiIzin.length) { tx.izin = pakaiIzin.map(z => ({ id: z.id, jenis: z.jenis, oleh: z.oleh })); pakaiIzin.forEach(z => { z.status = 'terpakai'; z.nota = tx.no; }); }
    const active = db.openShifts.find(a => !a.closedAt);
    if (active) tx.shiftId = active.id;
    if (isBon) {
      const awal = Number(o.bayar || 0);
      if (!Number.isSafeInteger(total) || total <= 0 || !Number.isSafeInteger(awal) || awal < 0 || awal >= total) throw new Error('Pembayaran awal BON harus kurang dari total dan berupa rupiah bulat');
      const m = o.bonMetode || 'T'; SRB.validateBonMethod(m, o.ref, awal);
      // Tenor: 'bulan' (tanggal sama bulan depan, bawaan) atau 1-4 minggu sesuai kesepakatan dengan tiap toko.
      const tenor = o.tenor === undefined || o.tenor === null || o.tenor === 'bulan' ? 0 : Number(o.tenor);
      if (!Number.isInteger(tenor) || tenor < 0 || tenor > 4) throw new Error('Tenor BON harus 1 bulan atau 1 sampai 4 minggu');
      tx.bon = { telepon: SRB.phoneCheck(o.telepon, { required: true, mobileOnly: true }).national, due: SRB.bonDue(t, tenor), payments: [], copies: JSON.parse(JSON.stringify(SRB.bonCopies())) };
      tx.bayar = awal;
      if (awal) tx.bon.payments.push(Object.assign({ id: tx.no + '-C01', t, amount: awal, metode: m, ref: String(o.ref || '').trim(), by: tx.kasir, before: total, after: total - awal }, active ? { shiftId: active.id } : {}));
    }
    const target = cust || newCust, prevCust = cust ? JSON.stringify(cust) : null;
    if (target) {
      tx.pelangganId = target.id;
      if (cust) tx.pelanggan = cust.nama;
      if (isBon) target.telepon = SRB.phoneCheck(o.telepon, { required: true, mobileOnly: true }).national;
      if (ongkir > 0 && String(o.alamat || '').trim()) target.alamat = String(o.alamat).trim().slice(0, 300);
    }
    if (newCust) db.customers.push(newCust);
    if (pakaiKesempatan) { cust.kesempatan.sisa = 0; cust.kesempatan.dipakai = { t, no: tx.no }; tx.bon.kesempatan = { t: cust.kesempatan.t, by: cust.kesempatan.by, alasan: cust.kesempatan.alasan }; }
    lines.forEach(l => { const p = SRB.P(l[0]); p.stok = SRB.round2(p.stok - SRB.lineBase(l)); SRB.moveWarna(p, l[9], -SRB.lineBase(l), true); }); // stok langsung berkurang (dalam satuan dasar)
    if (!isBon && lunas) tx.lunasInfo = Object.assign({t,by:s.username}, active ? { shiftId: active.id } : {});
    db.tx.push(tx);
    try { SRB.db.save(); }
    catch (e) { // gagal menyimpan (mis. penyimpanan penuh): batalkan semua perubahan di memori
      if (newCust) db.customers.pop(); if (prevCust) Object.assign(cust, JSON.parse(prevCust));
      db.tx.pop(); lines.forEach(l => { const p = db.products.find(x => x.id === l[0]); p.stok = SRB.round2(p.stok + SRB.lineBase(l)); SRB.moveWarna(p, l[9], SRB.lineBase(l)); });
      throw new Error('Transaksi dibatalkan: data gagal disimpan (penyimpanan penuh?). Stok tidak berubah.');
    }
    return tx;
  };

  /* Nota Transfer/QRIS yang belum dikonfirmasi dan nota tunai yang dibayar nanti berstatus lunas=false: stok sudah berkurang, tetapi belum dihitung di total penjualan/laporan. */
  SRB.counted = x => !x.batal && (x.metode === 'BON' || x.lunas !== false);
  SRB.confirmPayment = (no, ref, bukti, uang) => {
    if (bukti != null && bukti !== '' && (typeof bukti !== 'string' || bukti.length > 220000 || !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(bukti))) throw new Error('Foto bukti terlalu besar atau bukan gambar');
    const tx = SRB.db.get().tx.find(x => x.no === no);
    if (!tx) throw new Error('Nota tidak ditemukan');
    if (tx.batal) throw new Error('Nota sudah dibatalkan');
    if (tx.metode === 'BON') throw new Error('Gunakan menu BON untuk mencatat cicilan');
    if (tx.lunas !== false) throw new Error('Nota ini sudah lunas');
    const tunai = tx.metode === 'T', active = SRB.db.get().openShifts.find(a => !a.closedAt);
    if (tunai) {   // tunai yang dibayar nanti masuk ke laci kasir yang sedang buka
      if (!Number.isSafeInteger(uang) || uang < tx.total) throw new Error('Uang diterima harus rupiah bulat dan tidak kurang dari total');
      if (!active) throw new Error('Buka kasir dahulu, uang tunai masuk ke laci kasir');
    } else if (String(ref || '').trim().length < 4) throw new Error('Referensi pembayaran wajib diisi (min. 4 karakter)');
    const s = SRB.session() || {};
    tx.lunas = true; tx.bayar = tunai ? uang : tx.total; if (!tunai) tx.ref = String(ref).trim(); tx.lunasInfo = { t: Date.now(), by: s.username || '' }; if (bukti) tx.bukti = bukti;
    if (active) tx.lunasInfo.shiftId = active.id;
    SRB.db.save(); return tx;
  };

  /* ---------- BON: empat penerimaan pembayaran per nota, satu bulan kalender ---------- */
  SRB.bonDue = (t, minggu) => { if (minggu) { const e = new Date(t); e.setDate(e.getDate() + 7 * minggu); e.setHours(23, 59, 59, 999); return +e; } const x = new Date(t), day = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + 1); const last = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate(); x.setDate(Math.min(day, last)); x.setHours(23,59,59,999); return +x; };
  SRB.bonCopies = () => SRB.settings().bonCopies || [
    { warna: 'Putih', penerima: 'Pelanggan' }, { warna: 'Merah', penerima: 'Arsip toko' }, { warna: 'Kuning', penerima: 'Administrasi' }
  ];
  SRB.bonPaid = tx => tx.bon.payments.reduce((a,p) => a + p.amount, 0);
  SRB.bonBalance = tx => tx.batal ? 0 : Math.max(0, tx.total - SRB.bonPaid(tx));
  SRB.bonStatus = tx => tx.batal ? 'BATAL' : !SRB.bonBalance(tx) ? 'LUNAS' : Date.now() > tx.bon.due ? 'TERLAMBAT' : 'BELUM LUNAS';
  SRB.validateBonMethod = (m, ref, amount) => {
    if (!['T','B','Q'].includes(m)) throw new Error('Metode cicilan tidak valid');
    if (amount > 0 && m !== 'T' && String(ref || '').trim().length < 4) throw new Error('Referensi transfer / QRIS minimal 4 karakter');
  };
  SRB.bonReceipts = (from, to) => SRB.db.get().tx.filter(x => x.metode === 'BON' && !x.batal).flatMap(x => x.bon.payments.map(p => Object.assign({ no: x.no, pelanggan: x.pelanggan }, p))).filter(p => p.t > from && p.t < to);
  SRB.receiveBon = (no, o) => {
    const session = SRB.session();
    if (!session || !['owner','kepala','kasir'].includes(session.role)) throw new Error('Penerimaan BON dilakukan oleh Kepala Toko atau kasir');
    // Muat data tersimpan terbaru sebelum menerima pembayaran dari tab lain.
    SRB.db.reload();
    const db = SRB.db.get(), tx = db.tx.find(x => x.no === no);
    if (!tx || tx.metode !== 'BON' || !tx.bon) throw new Error('Nota BON tidak ditemukan');
    if (tx.batal) throw new Error('Nota sudah dibatalkan');
    const before = SRB.bonBalance(tx), amount = Number(o.amount), n = tx.bon.payments.length;
    if (!before) throw new Error('BON sudah lunas');
    if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('Nominal harus rupiah bulat dan lebih dari nol');
    if (n >= 4) throw new Error('Maksimal 4 kali pembayaran per nota');
    if (n === 3 && amount < before) throw new Error('Pembayaran ke-4 wajib melunasi sisa BON');
    SRB.validateBonMethod(o.metode, o.ref, amount);
    const t = Date.now(), late = t > tx.bon.due;
    if (late && !String(o.catatan || '').trim()) throw new Error('Lewat jatuh tempo: isi catatan keterlambatan');
    /* Kelebihan bayar langsung masuk ke nota BON berikutnya milik pelanggan yang sama (urut nota terlama). */
    const plan = [{ x: tx, amount: Math.min(amount, before) }];
    let rest = amount - plan[0].amount;
    if (rest > 0) {
      const others = SRB.bonOpenFor(tx).filter(x => x.no !== tx.no);
      const cap = others.reduce((a, x) => a + SRB.bonBalance(x), before);
      if (amount > cap) throw new Error('Nominal melebihi total sisa BON pelanggan ini (' + SRB.rp(cap) + ')');
      for (const x of others) {
        if (rest <= 0) break;
        const bal = SRB.bonBalance(x), part = Math.min(rest, bal), k = x.bon.payments.length;
        if (k >= 4 || (k === 3 && part < bal)) throw new Error('Kelebihan bayar tidak bisa dialihkan ke nota ' + x.no + ' karena nota itu sudah 3 kali dibayar dan sisanya ' + SRB.rp(bal) + ' harus dilunasi sekaligus');
        plan.push({ x, amount: part }); rest -= part;
      }
    }
    const active = db.openShifts.find(a => !a.closedAt), ref = String(o.ref || '').trim(), catatan = String(o.catatan || '').trim(), applied = [];
    const apply = (x, amt, note) => {
      const b0 = SRB.bonBalance(x), k = x.bon.payments.length;
      const r = { id: x.no + '-C' + String(k + 1).padStart(2,'0'), t, amount: amt, metode: o.metode, ref, by: session.username, before: b0, after: b0 - amt, late: t > x.bon.due, catatan: note };
      if (active) r.shiftId = active.id;
      applied.push({ x, old: { bayar: x.bayar, lunas: x.lunas, lunasInfo: x.lunasInfo } });
      x.bon.payments.push(r); x.bayar = SRB.bonPaid(x); x.lunas = r.after === 0;
      if (x.lunas) x.lunasInfo = { t, by: session.username };
      return r;
    };
    const receipt = apply(tx, plan[0].amount, catatan);
    const alokasi = plan.slice(1).map(pl => ({ no: pl.x.no, amount: pl.amount, receipt: apply(pl.x, pl.amount, 'Kelebihan bayar dari nota ' + tx.no + (catatan ? ' · ' + catatan : '')) }));
    if (alokasi.length) { receipt.diterima = amount; receipt.alihKe = alokasi.map(a => a.no); }
    try { SRB.db.save(); } catch (e) { applied.reverse().forEach(a => { a.x.bon.payments.pop(); Object.assign(a.x, a.old); }); throw new Error('Pembayaran gagal disimpan; belum tercatat. Coba lagi.'); }
    return { tx, receipt, alokasi: alokasi.map(a => ({ no: a.no, amount: a.amount })) };
  };
  /* Nota BON belum lunas milik pelanggan yang sama dengan nota ini, urut dari yang terlama. */
  SRB.bonOpenFor = tx => {
    const c = SRB.custOf(tx), same = x => c ? (x.pelangganId === c.id || (x.pelangganId === undefined && SRB.custKey(x.pelanggan) === SRB.custKey(c.nama))) : SRB.custKey(x.pelanggan) === SRB.custKey(tx.pelanggan);
    return SRB.db.get().tx.filter(x => x.metode === 'BON' && !x.batal && x.bon && SRB.bonBalance(x) > 0 && same(x)).sort((a, b) => a.t - b.t || (a.no < b.no ? -1 : 1));
  };

  /* ---------- Tutup kasir (shift) ----------
     Uang tunai yang seharusnya ada di laci = uang awal laci + penjualan tunai kasir ini sejak tutup kasir terakhir. */
  SRB.shiftWindow = kasir => {
    const db = SRB.db.get(), last = db.shift.slice().sort((a, b) => a.to - b.to).pop(), active = db.openShifts.find(x => !x.closedAt);
    return { from: active ? active.from : last ? last.to : SRB.startOfDay(Date.now()), to: Date.now() + 1, last: !!last, shiftId: active ? active.id : null };
  };
  SRB.inShift = (record, range) => {
    if (record.t >= range.to) return false;
    if (record.shiftId) return record.shiftId === range.shiftId;
    return range.last ? record.t > range.from : record.t >= range.from;
  };
  // Payment events are derived from immutable receipt information, not from the invoice creation date.
  SRB.paymentReceipts = (from, to) => SRB.db.get().tx.filter(x => x.metode !== 'BON' && !x.batal && x.lunas !== false).map(x => {
    const info = x.lunasInfo || {};
    return { id: x.no + '-PAY', no: x.no, t: info.t === undefined ? x.t : info.t, by: info.by || x.kasir, shiftId: info.shiftId || (x.metode === 'T' && info.t === undefined ? x.shiftId : undefined), amount: x.total, metode: x.metode, ref: x.ref || '' };
  }).filter(p => (from === undefined || p.t >= from) && (to === undefined || p.t < to));
  SRB.shiftState = kasir => {
    const db = SRB.db.get(), range = SRB.shiftWindow(kasir), r = { from: range.from, tunai: 0, transfer: 0, qris: 0, pending: 0, n: 0 };
    r.pending = db.tx.filter(x => x.metode !== 'BON' && x.lunas === false && !x.batal && SRB.inShift(x, range)).length;
    const bon = db.tx.filter(x => x.metode === 'BON' && !x.batal).flatMap(x => x.bon.payments);
    SRB.paymentReceipts().concat(bon).filter(p => SRB.inShift(p, range)).forEach(p => { r.n++; r[p.metode === 'T' ? 'tunai' : p.metode === 'B' ? 'transfer' : 'qris'] += p.amount; });
    return r;
  };
  SRB.closeShift = o => {
    const db = SRB.db.get(), s = SRB.session() || {}, st = SRB.shiftState(s.username), awal = SRB.moneyValue(o.awal), hitung = SRB.moneyValue(o.hitung);
    if (!s.username) throw new Error('Belum login');
    if (!Number.isSafeInteger(awal) || !(awal >= 0)) throw new Error('Uang awal laci tidak valid');
    if (!Number.isSafeInteger(hitung) || !(hitung >= 0) || o.hitung === '' || o.hitung == null) throw new Error('Isi jumlah uang tunai hasil hitung fisik');
    const harus = awal + st.tunai, selisih = Math.round(hitung - harus), catatan = String(o.catatan || '').trim();
    if (selisih !== 0 && catatan.length < 3) throw new Error('Ada selisih ' + SRB.rp(selisih) + '. Catatan penyebab wajib diisi');
    const active = db.openShifts.find(a => !a.closedAt);
    const rec = { id: 'S' + Date.now().toString(36) + Math.random().toString(36).slice(2,7), kasir: s.username, from: st.from, to: Date.now(), awal, tunai: st.tunai, transfer: st.transfer, qris: st.qris, pending: st.pending, n: st.n, hitung, selisih, catatan };
    if (active) rec.shiftId = active.id;
    db.shift.push(rec); SRB.db.save(); return rec;
  };

  /* Batal / retur nota (khusus owner): stok dikembalikan, nota ditandai BATAL.
     Nota tetap disimpan (jejak audit & nomor nota tidak dipakai ulang) tetapi tidak dihitung di laporan. */
  SRB.voidTx = (no, alasan) => {
    if (!SRB.canGudang()) throw new Error('Nota dibatalkan oleh Kepala Toko');
    const db = SRB.db.get(), tx = db.tx.find(x => x.no === no);
    if (!tx) throw new Error('Nota tidak ditemukan');
    if (tx.batal) throw new Error('Nota ini sudah dibatalkan');
    if (tx.metode === 'BON' && tx.bon.payments.length) throw new Error('BON yang sudah menerima pembayaran tidak bisa dibatalkan. Selesaikan pengembalian dana melalui prosedur toko terlebih dahulu.');
    alasan = (alasan || '').trim();
    if (!alasan) throw new Error('Alasan pembatalan wajib diisi');
    tx.items.forEach(l => { const p = SRB.P(l[0]); if (p) { const base = SRB.lineBase(l), qty = SRB.round2(p.stok + base); p.harga_beli = Math.round((p.stok * p.harga_beli + base * (l[3] / SRB.lineIsi(l))) / qty); p.stok = qty; SRB.moveWarna(p, l[9], base); } });
    const s = SRB.session() || {};
    tx.batal = { t: Date.now(), by: s.username || '', alasan };
    SRB.db.save();
    return tx;
  };

  /* ---------- Stok masuk manual: SELL IN ---------- */
  const applyIn = (p, qty, hb, warna) => {
    p.stok = SRB.round2(p.stok + qty);
    SRB.moveWarna(p, warna, qty, true);
    if (hb != null && hb !== '') {
      p.harga_beli_terakhir = hb;
      p.harga_beli = Math.round(((p.stok - qty) * p.harga_beli + qty * hb) / p.stok);
    }
  };
  /* Barang Masuk yang masih menunggu (pending) di-approve owner: baru saat itu stok bertambah. */
  SRB.approveStockIn = id => {
    if (!SRB.canGudang()) throw new Error('Barang masuk diperiksa oleh Kepala Toko');
    const db = SRB.db.get(), m = db.masuk.find(x => x.id === id);
    if (!m) throw new Error('Catatan Barang Masuk tidak ditemukan');
    if (m.batal) throw new Error('Barang Masuk ini sudah dibatalkan');
    if (!m.pending) throw new Error('Barang Masuk ini sudah di-approve');
    const p = SRB.P(m.pid); if (!p) throw new Error('Barang tidak ditemukan');
    applyIn(p, m.qty, m.hb, m.warna);
    const s = SRB.session() || {};
    delete m.pending; m.ok = { t: Date.now(), by: s.username || '' };
    SRB.db.save();
    return m;
  };
  SRB.addStockIn = o => {
    const db = SRB.db.get(), p = SRB.P(o.pid);
    if (!p) throw new Error('Pilih barang terlebih dahulu');
    if (!Number.isFinite(o.qty) || !(o.qty > 0)) throw new Error('Jumlah masuk harus lebih dari 0');
    if (Math.abs(o.qty * 100 - Math.round(o.qty * 100)) > 0.00001) throw new Error('Jumlah masuk maksimal dua angka desimal');
    if (!SRB.isDecimalUnit(p) && !Number.isInteger(o.qty)) throw new Error('Jumlah masuk harus bilangan bulat (satuan ' + p.satuan + ')');
    o.qty = SRB.round2(o.qty);
    const warna = String(o.warna || '').trim();
    if (SRB.hasWarna(p) && !p.warna.includes(warna)) throw new Error('Pilih warna untuk "' + p.nama + '"');
    if (!SRB.hasWarna(p) && warna) throw new Error('Barang "' + p.nama + '" tidak punya pilihan warna');
    if (o.qty > 1e6) throw new Error('Jumlah masuk tidak wajar (maks 1.000.000)');
    if (o.hb != null && o.hb !== '' && (!Number.isFinite(o.hb) || !(o.hb >= 0) || o.hb > 1e9)) throw new Error('Harga beli tidak wajar (0 – 1.000.000.000)');
    if (o.t !== undefined && (!Number.isSafeInteger(o.t) || o.t < 0)) throw new Error('Tanggal masuk tidak valid');
    if (o.t && SRB.startOfDay(o.t) > SRB.startOfDay(Date.now())) throw new Error('Tanggal masuk tidak boleh di masa depan');
    if (o.t && o.t < SRB.addDays(Date.now(), -366)) throw new Error('Tanggal masuk lebih dari 1 tahun lalu; gunakan Koreksi stok');
    const s = SRB.session() || {};
    // Kepala Toko mencatat Barang Masuk -> menunggu approve owner (stok bertambah setelah di-approve).
    if (!SRB.canGudang()) throw new Error('Barang masuk dicatat oleh Kepala Toko');
    if (!o.tunggu) applyIn(p, o.qty, o.hb, warna);
    const sup = (o.supplier || '').trim();
    if (sup && !db.suppliers.includes(sup)) db.suppliers.push(sup);
    const m = { id: 'M' + Date.now().toString(36) + Math.random().toString(36).slice(2,7), t: o.t || Date.now(), pid: p.id, qty: o.qty, hb: o.hb != null && o.hb !== '' ? o.hb : p.harga_beli, supplier: sup, sj: (o.sj || '').trim(), cat: (o.cat || '').trim(), by: s.username || '' };
    if (warna) m.warna = warna;
    if (o.tunggu) m.pending = true;
    db.masuk.push(m); db.masuk.sort((a, b) => a.t - b.t);
    if (o.tagih && SRB.canGudang() && SRB.tagihMasuk) SRB.tagihMasuk(m, o.tagihHari);
    SRB.db.save();
    return m;
  };
  /* Batalkan catatan stok masuk (khusus owner): stok dikurangi sebanyak yang dimasukkan, catatan tetap tersimpan (jejak audit).
     Ditolak bila stok sekarang kurang dari jumlah tsb (artinya sebagian sudah terjual) -> pakai Koreksi stok. */
  SRB.voidStockIn = (id, alasan) => {
    if (!SRB.canGudang()) throw new Error('Stok masuk dibatalkan oleh Kepala Toko');
    const db = SRB.db.get(), m = db.masuk.find(x => x.id === id);
    if (!m) throw new Error('Catatan stok masuk tidak ditemukan');
    if (m.batal) throw new Error('Stok masuk ini sudah dibatalkan');
    alasan = (alasan || '').trim();
    if (!alasan) throw new Error('Alasan pembatalan wajib diisi');
    const p = SRB.P(m.pid);
    if (!p) throw new Error('Barang tidak ditemukan');
    if (m.pending) { const s0 = SRB.session() || {}; m.batal = { t: Date.now(), by: s0.username || '', alasan }; SRB.db.save(); return m; }
    if (p.stok < m.qty) throw new Error('Stok sekarang (' + SRB.num(p.stok) + ' ' + p.satuan + ') lebih sedikit dari jumlah yang dibatalkan (' + SRB.num(m.qty) + '); sebagian sudah terjual. Gunakan Koreksi stok.');
    if (m.warna && SRB.hasWarna(p) && SRB.stokW(p, m.warna) < m.qty) throw new Error('Stok warna ' + m.warna + ' sekarang (' + SRB.num(SRB.stokW(p, m.warna)) + ' ' + p.satuan + ') lebih sedikit dari jumlah yang dibatalkan; sebagian sudah terjual. Gunakan Koreksi stok.');
    p.stok = SRB.round2(p.stok - m.qty);
    SRB.moveWarna(p, m.warna, -m.qty);
    const s = SRB.session() || {};
    m.batal = { t: Date.now(), by: s.username || '', alasan };
    SRB.db.save();
    return m;
  };
  /* Unduh cadangan JSON dan catat waktunya (untuk pengingat di Ringkasan & Pengaturan). */
  SRB.backupNow = () => {
    SRB.settings().lastBackup = Date.now(); SRB.db.save();
    const a = d.createElement('a'); a.href = URL.createObjectURL(new Blob([SRB.db.exportJSON()], { type: 'application/json' }));
    a.download = 'cadangan-tb-srb-' + SRB.dayKey(Date.now()) + '.json'; d.body.appendChild(a); a.click(); a.remove();
  };
  SRB.adjustStock = o => {
    if (!SRB.canGudang()) throw new Error('Koreksi stok dicatat oleh Kepala Toko');
    const db = SRB.db.get(), p = SRB.P(o.pid), s = SRB.session() || {};
    if (!p) throw new Error('Pilih barang terlebih dahulu');
    if (!Number.isFinite(o.delta) || !o.delta) throw new Error('Selisih tidak boleh 0');
    if (Math.abs(o.delta * 100 - Math.round(o.delta * 100)) > 0.00001) throw new Error('Selisih maksimal dua angka desimal');
    if (!SRB.isDecimalUnit(p) && !Number.isInteger(o.delta)) throw new Error('Selisih harus bilangan bulat (satuan ' + p.satuan + ')');
    if (p.stok + o.delta < 0) throw new Error('Stok tidak boleh minus');
    const warna = String(o.warna || '').trim();
    if (SRB.hasWarna(p) && !p.warna.includes(warna)) throw new Error('Pilih warna untuk "' + p.nama + '"');
    if (!SRB.hasWarna(p) && warna) throw new Error('Barang "' + p.nama + '" tidak punya pilihan warna');
    if (warna && SRB.stokW(p, warna) + o.delta < -1e-9) throw new Error('Stok warna ' + warna + ' tidak boleh minus (sisa ' + SRB.num(SRB.stokW(p, warna)) + ' ' + p.satuan + ')');
    if ((o.alasan || '').trim().length < 3) throw new Error('Alasan koreksi wajib diisi (min. 3 huruf)');
    p.stok = SRB.round2(p.stok + o.delta);
    if (warna) SRB.moveWarna(p, warna, o.delta, true);
    const kor = { id: 'K' + Date.now().toString(36) + Math.random().toString(36).slice(2,7), t: Date.now(), pid: p.id, delta: o.delta, alasan: (o.alasan || '').trim(), by: s.username || '' };
    if (warna) kor.warna = warna;
    db.koreksi.push(kor);
    SRB.db.save();
  };
  /* Stok opname (biasanya sebulan sekali): owner mengisi hasil hitung fisik; selisih dengan stok sistem dibukukan sebagai koreksi stok. */
  SRB.stokOpname = o => {
    if (!SRB.canGudang()) throw new Error('Stok opname dicatat oleh Kepala Toko');
    const db = SRB.db.get(), s = SRB.session() || {}, t = Date.now(), items = Array.isArray(o && o.items) ? o.items : [], catatan = String((o && o.catatan) || '').trim().slice(0, 300);
    if (!items.length) throw new Error('Isi minimal satu hasil hitung fisik');
    if (items.length > 5000) throw new Error('Daftar opname terlalu panjang');
    const seen = new Set(), rows = [];
    for (const it of items) {
      const p = SRB.P(it && it.pid); if (!p) throw new Error('Barang opname tidak ditemukan');
      const warna = String(it.warna || '').trim();
      if (SRB.hasWarna(p) && !p.warna.includes(warna)) throw new Error('Pilih warna untuk "' + p.nama + '" pada opname');
      if (!SRB.hasWarna(p) && warna) throw new Error('Barang "' + p.nama + '" tidak punya pilihan warna');
      const seenKey = p.id + '|' + warna;
      if (seen.has(seenKey)) throw new Error('Barang ganda dalam opname: ' + p.nama + (warna ? ' (' + warna + ')' : '')); seen.add(seenKey);
      const fisik = Number(it.fisik);
      if (!Number.isFinite(fisik) || fisik < 0 || fisik > 1e6) throw new Error('Hasil hitung "' + p.nama + '" tidak valid');
      if (Math.abs(fisik * 100 - Math.round(fisik * 100)) > 0.00001) throw new Error('Hasil hitung maksimal dua angka desimal');
      if (!SRB.isDecimalUnit(p) && !Number.isInteger(fisik)) throw new Error('Hasil hitung "' + p.nama + '" harus bilangan bulat (satuan ' + p.satuan + ')');
      const sistem = warna ? SRB.stokW(p, warna) : p.stok, row = { pid: p.id, nama: p.nama, satuan: p.satuan, sistem, fisik: SRB.round2(fisik), selisih: SRB.round2(fisik - sistem), nilai: Math.round((fisik - sistem) * (p.harga_beli || 0)) };
      if (warna) row.warna = warna;
      rows.push(row);
    }
    const id = 'OP' + t.toString(36) + Math.random().toString(36).slice(2, 6), label = 'Stok opname ' + SRB.fmtDate(t) + (catatan ? ' · ' + catatan : '');
    const before = [...new Set(rows.map(r => r.pid))].map(pid => { const p = SRB.P(pid); return [p, p.stok, p.stokWarna ? JSON.parse(JSON.stringify(p.stokWarna)) : undefined]; }), nKoreksi = db.koreksi.length;
    rows.forEach(r => { if (!r.selisih) return; const p = SRB.P(r.pid); p.stok = SRB.round2(p.stok + r.selisih); if (r.warna) SRB.moveWarna(p, r.warna, r.selisih, true); const k = { id: 'K' + t.toString(36) + Math.random().toString(36).slice(2, 7), t, pid: p.id, delta: r.selisih, alasan: label, by: s.username || '', opname: id }; if (r.warna) k.warna = r.warna; db.koreksi.push(k); });
    const rec = { id, t, by: s.username || '', catatan, items: rows, selisihBarang: rows.filter(r => r.selisih).length, nilai: rows.reduce((a, r) => a + r.nilai, 0) };
    if (!Array.isArray(db.opname)) db.opname = [];
    db.opname.push(rec);
    try { SRB.db.save(); } catch (e) { before.forEach(([p, v, w]) => { p.stok = v; if (w) p.stokWarna = w; }); db.koreksi.length = nKoreksi; db.opname.pop(); throw e; }
    return rec;
  };
  /* Buku mutasi gabungan (masuk, keluar, koreksi) urut waktu, lengkap dengan stok sesudah. */
  SRB.ledger = () => {
    const db = SRB.db.get(), ev = [];
    db.masuk.forEach(m => {
      if (m.pending) return;
      ev.push({ t: m.t, jenis: 'masuk', id: m.id, batal: !!m.batal, pid: m.pid, qty: m.qty, ref: m.sj || '-', ket: m.supplier + (m.cat ? ' · ' + m.cat : '') + (m.batal ? ' · (dibatalkan)' : ''), by: m.by });
      if (m.batal) ev.push({ t: m.batal.t, jenis: 'batal', pid: m.pid, qty: -m.qty, ref: 'Batal masuk', ket: m.batal.alasan, by: m.batal.by });
    });
    db.koreksi.forEach(k => ev.push({ t: k.t, jenis: 'koreksi', pid: k.pid, qty: k.delta, ref: 'Koreksi', ket: k.alasan, by: k.by }));
    db.tx.forEach(x => x.items.forEach(l => {
      const unitNote = SRB.lineIsi(l) !== 1 ? ' · ' + SRB.num(l[1]) + ' ' + l[5] : '';
      ev.push({ t: x.t, jenis: 'keluar', pid: l[0], qty: -SRB.lineBase(l), ref: x.no, ket: x.pelanggan + unitNote + (x.batal ? ' · Nota kemudian dibatalkan' : ''), by: x.kasir });
      if (x.batal) ev.push({ t: x.batal.t, jenis: 'batal_nota', pid: l[0], qty: SRB.lineBase(l), ref: x.no, ket: 'Pembalik nota: ' + x.batal.alasan, by: x.batal.by });
    }));
    ev.sort((a, b) => a.t - b.t);
    const sum = new Map(); ev.forEach(e => sum.set(e.pid, (sum.get(e.pid) || 0) + e.qty));
    const cur = new Map(); db.products.forEach(p => cur.set(p.id, p.stok - (sum.get(p.id) || 0)));
    ev.forEach(e => { cur.set(e.pid, cur.get(e.pid) + e.qty); e.after = cur.get(e.pid); });
    return ev;
  };

  /* ---------- Laporan ---------- */
  SRB.txBetween = (from, to) => SRB.db.get().tx.filter(x => SRB.counted(x) && x.t >= from && x.t < to);
  SRB.txBarang = x => x.total - x.ongkir;                       // penjualan barang (tanpa ongkir)
  SRB.txHpp = x => x.items.reduce((a, l) => a + l[1] * l[3], 0);
  // Cumulative integer allocation: every rupiah of invoice discount is allocated once.
  SRB.lineAmounts = x => {
    const gross = x.items.map(l => Math.round(l[1] * l[2])), sub = gross.reduce((a, n) => a + n, 0);
    if (!sub) return gross.map(() => 0);
    const total = BigInt(sub), net = BigInt(sub - (x.diskon || 0)); let cumulative = 0n, previous = 0n;
    return gross.map(n => { cumulative += BigInt(n); const rounded = (cumulative * net + total / 2n) / total, amount = Number(rounded - previous); previous = rounded; return amount; });
  };
  SRB.sumTx = list => list.reduce((a, x) => { a.n++; a.omzet += SRB.txBarang(x); a.laba += SRB.txBarang(x) - SRB.txHpp(x); a.baris += x.items.length; return a; }, { n: 0, omzet: 0, laba: 0, baris: 0 });
  /* Periode: 'harian' | 'mingguan' | 'bulanan' | 'tahunan'. Mengembalikan array bucket terurut. */
  SRB.series = (periode, jumlah) => {
    const now = Date.now(), buckets = [];
    /* label = teks lengkap di sumbu, short = versi pendek bila batang sempit, line2 = baris kedua (tanggal/bulan/tahun).
       href = halaman Riwayat Nota yang sudah tersaring ke rentang tanggal batang itu. */
    const mk = (start, end, label, sub, short, line2) => buckets.push({ start, end, label, sub, short: short || label, line2: line2 || '', href: 'riwayat.html?dari=' + SRB.inputDate(start) + '&sampai=' + SRB.inputDate(SRB.addDays(end, -1)), n: 0, omzet: 0, laba: 0, baris: 0 });
    if (periode === 'harian') for (let i = jumlah - 1; i >= 0; i--) { const s = SRB.startOfDay(SRB.addDays(now, -i)), x = new Date(s); mk(s, SRB.addDays(s, 1), HARI[x.getDay()], HARI[x.getDay()] + ', ' + SRB.fmtDate(s), HARI[x.getDay()].slice(0, 3), x.getDate() + ' ' + BLN[x.getMonth()]); }
    if (periode === 'mingguan') for (let i = jumlah - 1; i >= 0; i--) { const s = SRB.addDays(SRB.startOfWeek(now), -7 * i), e = SRB.addDays(s, 7), x = new Date(s), k = Math.ceil(x.getDate() / 7); mk(s, e, 'Minggu ' + k, 'Minggu ke-' + k + ' ' + BLN_PANJANG[x.getMonth()] + ' ' + x.getFullYear() + ' (' + SRB.fmtDate(s) + ' – ' + SRB.fmtDate(SRB.addDays(e, -1)) + ')', 'Mg ' + k, BLN[x.getMonth()] + " '" + String(x.getFullYear()).slice(2)); }
    if (periode === 'bulanan') for (let i = jumlah - 1; i >= 0; i--) { const s = SRB.addMonths(SRB.startOfMonth(now), -i), x = new Date(s); mk(s, SRB.addMonths(s, 1), BLN_PANJANG[x.getMonth()], BLN_PANJANG[x.getMonth()] + ' ' + x.getFullYear(), BLN[x.getMonth()], String(x.getFullYear())); }
    if (periode === 'tahunan') { const first = new Date(SRB.db.get().tx[0] ? SRB.db.get().tx[0].t : now).getFullYear(), last = new Date(now).getFullYear(); for (let y = first; y <= last; y++) mk(new Date(y, 0, 1).getTime(), new Date(y + 1, 0, 1).getTime(), String(y), 'Tahun ' + y); }
    const tx = SRB.db.get().tx.filter(SRB.counted).slice().sort((a, b) => a.t - b.t); let bi = 0;
    for (const x of tx) { while (bi < buckets.length && x.t >= buckets[bi].end) bi++; if (bi >= buckets.length) break; const b = buckets[bi]; if (x.t >= b.start) { b.n++; b.omzet += SRB.txBarang(x); b.laba += SRB.txBarang(x) - SRB.txHpp(x); b.baris += x.items.length; } }
    return buckets;
  };
  /* Peringkat kategori: frekuensi = jumlah nota yang memuat kategori tsb. */
  /* Ikon kategori: gambar garis polos tanpa teks, satu bentuk per jenis barang */
  const CAT_SVG = {
    cat: '<path d="M5 9h14l-1.5 10a2 2 0 0 1-2 1.7h-7a2 2 0 0 1-2-1.7z"/><path d="M5 9a7 3 0 0 1 14 0"/><path d="M9 6.5V4h6v2.5"/>',
    thinner: '<path d="M9 3h6v3l2 3v11a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V9l2-3z"/><path d="M7 13h10"/>',
    kuas: '<path d="M14 3l7 7-3 1-5-5z"/><path d="M12 7L4 15c-1 1-1 3-2 4 2 0 4 0 5-1l8-8"/>',
    granit: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M12 4v16M4 12h16"/>',
    keramik: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 4l16 16"/>',
    roofing: '<path d="M2 12l10-8 10 8"/><path d="M5 11v9h14v-9"/><path d="M9 20v-5h6v5"/>',
    kabel: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 4v5M20 12h-5"/>',
    lampu: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
    stepnosing: '<path d="M3 20h5v-5h5v-5h5V5h3"/><path d="M3 20h18"/>',
    lem: '<path d="M7 9h10l-1 11H8z"/><path d="M10 9V6l2-3 2 3v3"/>',
    amplas: '<rect x="5" y="4" width="14" height="16" rx="1.5"/><path d="M9 9h.01M13 8h.01M15 12h.01M9 14h.01M12 16h.01M16 16h.01"/>',
    steker: '<path d="M9 3v5M15 3v5"/><path d="M6 8h12v4a6 6 0 0 1-12 0z"/><path d="M12 18v3"/>',
    kloset: '<path d="M7 3h10v6H7z"/><path d="M5 11h14a0 0 0 0 1 0 0c0 4-2 7-5 8v2h-4v-2c-3-1-5-4-5-8z"/>',
    semen: '<path d="M6 4h12l2 4v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8z"/><path d="M4 8h16M9 12h6"/>',
    pipa: '<path d="M3 9h10a3 3 0 0 1 3 3v3"/><path d="M3 15h7"/><path d="M14 18h4M13 15h6v3h-6z"/>'
  };
  const catKey = k => { const s = String(k || '').toLowerCase(); return Object.keys(CAT_SVG).find(x => s.startsWith(x) || (x === 'steker' && s.includes('steker')) || (x === 'semen' && s.includes('besi')) || (x === 'pipa' && s.includes('kran'))); };
  SRB.catIcon = k => { const key = catKey(k); return '<span class="cat-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (CAT_SVG[key] || '<rect x="5" y="5" width="14" height="14" rx="2"/>') + '</svg></span>'; };
  SRB.categoryStats = (from, to) => {
    const st = new Map(SRB.KATEGORI.map(k => [k, { kategori: k, nota: 0, baris: 0, omzet: 0 }]));
    SRB.txBetween(from, to).forEach(x => { const seen = new Set(), amounts = SRB.lineAmounts(x); x.items.forEach((l, i) => { const p = SRB.P(l[0]), category = l[7] || (p && p.kategori) || 'Lainnya'; if (!st.has(category)) st.set(category, { kategori: category, nota: 0, baris: 0, omzet: 0 }); const s = st.get(category); s.baris++; s.omzet += amounts[i]; seen.add(category); }); seen.forEach(k => st.get(k).nota++); });
    return [...st.values()].sort((a, b) => b.nota - a.nota || b.omzet - a.omzet);
  };
  SRB.productStats = (from, to) => {
    const st = new Map(SRB.db.get().products.map(p => [p.id, { p, nota: 0, qty: 0, omzet: 0 }]));
    SRB.txBetween(from, to).forEach(x => { const amounts = SRB.lineAmounts(x); x.items.forEach((l, i) => { const s = st.get(l[0]); if (s) { s.nota++; s.qty = SRB.round2(s.qty + SRB.lineBase(l)); s.omzet += amounts[i]; } }); });
    return [...st.values()].filter(s => s.p.aktif !== false || s.nota > 0).sort((a, b) => b.nota - a.nota || b.omzet - a.omzet);
  };
  SRB.pendingPayments = () => SRB.db.get().tx.filter(x => !x.batal && x.metode !== 'BON' && x.lunas === false);
  SRB.lowStock = () => SRB.db.get().products.filter(p => p.aktif !== false && p.stok <= p.min).sort((a, b) => (a.stok / (a.min || 1)) - (b.stok / (b.min || 1)));
  SRB.csv = (rows, name) => {
    const body = rows.map(r => r.map(v => '"' + (typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? "'" : '') + String(v == null ? '' : v).replace(/"/g, '""') + '"').join(';')).join('\r\n');
    const a = d.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + body], { type: 'text/csv;charset=utf-8' })); a.download = name; d.body.appendChild(a); a.click(); a.remove();
  };

  /* ---------- Ikon (SVG inline, tanpa internet) ---------- */
  const IC = {
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
    box: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
    cart: '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',
    swap: '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    chart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    minus: '<line x1="5" y1="12" x2="19" y2="12"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    printer: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    trend: '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>',
    menu: '<line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>',
    pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
    bell: '<path d="M12 3a6.6 6.6 0 0 0-6.6 6.6v3.6l-1.5 2.9a1 1 0 0 0 .9 1.5h14.4a1 1 0 0 0 .9-1.5l-1.5-2.9V9.6A6.6 6.6 0 0 0 12 3z"/><path d="M9.4 20.4a4.4 4.4 0 0 0 5.2 0"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
    power: '<path d="M12 2v10M18.4 5.6a9 9 0 1 1-12.8 0"/>',
    'kpi-rp': '<rect x="2.5" y="6.5" width="19" height="11"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9.5v5M18 9.5v5"/>',
    'kpi-kal': '<rect x="3.5" y="5.5" width="17" height="15"/><path d="M3.5 10h17M8 3v4M16 3v4M7.5 14h3M13.5 14h3"/>',
    'kpi-box': '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>',
    'kpi-low': '<path d="M4 4h16v6H4zM6 10v10h12V10"/><path d="M12 13v5M9.5 15.5 12 18l2.5-2.5"/>',
    'people': '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.4c1.9.8 3 2.6 3 5.6"/>',
    'bon-note': '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h3"/><circle cx="15.5" cy="13" r="0"/>',
    wallet: '<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
    clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
    send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>'
  };
  SRB.icon = (n, s) => '<svg class="ic" width="' + (s || 18) + '" height="' + (s || 18) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[n] || '') + '</svg>';

  /* ---------- Komponen UI kecil ---------- */
  let toastTimer = null;
  SRB.toast = (msg, type) => {
    clearTimeout(toastTimer);
    let box = d.getElementById('toasts'); if (!box) { box = d.createElement('div'); box.id = 'toasts'; d.body.appendChild(box); }
    // One notice at a time: repeated actions never grow into a stack.
    let el = box.firstElementChild;
    if (!el) { el = d.createElement('div'); box.appendChild(el); }
    el.className = 'toast ' + (type || 'ok');
    el.setAttribute('role', type === 'err' ? 'alert' : 'status');
    el.textContent = msg;
    toastTimer = setTimeout(() => { el.remove(); }, type === 'err' ? 4500 : 1800);
  };

  /* Foto profil bulat: disimpan di akun (users[].foto, JPEG persegi 256 px) */
  SRB.me = () => { const x = SRB.session(); return x ? SRB.db.get().users.find(u => u.username === x.username) : null; };
  SRB.avatarInner = u => u.foto ? '<img src="' + SRB.esc(u.foto) + '" alt="">' : SRB.esc((u.nama || u.username || '?').trim().charAt(0).toUpperCase());
  SRB.refreshAvatar = () => { const el = d.getElementById('who-av'), u = SRB.me(); if (el && u) { el.innerHTML = SRB.avatarInner(u); el.title = u.nama; } };
  SRB.setFoto = url => { const u = SRB.me(); if (!u) return; if (url) u.foto = url; else delete u.foto; SRB.db.save(); SRB.refreshAvatar(); };
  SRB.avatarFromFile = file => new Promise((res, rej) => {
    const fr = new FileReader(); fr.onerror = rej;
    fr.onload = () => { const im = new Image(); im.onerror = rej; im.onload = () => { const n = 256, k = Math.min(im.width, im.height), c = d.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, n, n); x.drawImage(im, (im.width - k) / 2, (im.height - k) / 2, k, k, 0, 0, n, n); res(c.toDataURL('image/jpeg', .88)); }; im.src = fr.result; };
    fr.readAsDataURL(file);
  });
  /* Animasi: true bila perangkat meminta gerakan dikurangi (pengaturan aksesibilitas) */
  SRB.reduceMotion = () => !!(w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches);
  /* Angka berjalan naik/turun ke nilai baru. fmt = fungsi pemformat teks. Pertama kali dari 0, berikutnya dari nilai sebelumnya. */
  SRB.countUp = (el, to, fmt, ms) => {
    fmt = fmt || String; const from = el._cv || 0; el._cv = to; cancelAnimationFrame(el._raf);
    if (SRB.reduceMotion() || from === to) { el.textContent = fmt(to); return; }
    const t0 = performance.now(), dur = ms || 700;
    const step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(Math.round(from + (to - from) * e)); if (k < 1) el._raf = requestAnimationFrame(step); };
    el._raf = requestAnimationFrame(step);
  };
  /* Memutar ulang animasi 'pop' singkat pada sebuah elemen */
  SRB.pop = el => { if (!el) return; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); };
  SRB.scrollRegions = root => root.querySelectorAll('.tbl-wrap').forEach(el => { el.tabIndex = 0; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Tabel data, geser ke samping untuk melihat kolom lainnya'); });
  SRB.modal = opt => {
    const ov = d.createElement('div'); ov.className = 'overlay';
    ov.innerHTML = '<div class="modal ' + (opt.wide ? 'wide' : '') + (opt.compact ? ' compact' : '') + '" role="dialog" aria-modal="true"><div class="modal-h"><h3>' + SRB.esc(opt.title || '') + '</h3><button class="icon-btn" data-x aria-label="Tutup">' + SRB.icon('x') + '</button></div><div class="modal-b"></div><div class="modal-f"></div></div>';
    const b = ov.querySelector('.modal-b'), f = ov.querySelector('.modal-f');
    if (typeof opt.body === 'string') b.innerHTML = opt.body; else if (opt.body) b.appendChild(opt.body);
    let closed = false;
    const h = { el: ov, body: b, close() { if (closed) return; closed = true; d.removeEventListener('keydown', esc); if (SRB.reduceMotion()) ov.remove(); else { ov.classList.add('closing'); setTimeout(() => ov.remove(), 220); } if (opt.onClose) opt.onClose(); } };
    (opt.actions || []).forEach(a => { const btn = d.createElement('button'); btn.type = 'button'; btn.className = 'btn ' + (a.cls || ''); btn.innerHTML = a.label; btn.addEventListener('click', () => { if (a.onClick) { if (a.onClick(h) === false) return; } if (a.close !== false) h.close(); }); f.appendChild(btn); });
    if (!opt.actions || !opt.actions.length) f.remove();
    const esc = e => { if (e.key === 'Escape') h.close(); };
    ov.addEventListener('mousedown', e => { if (e.target === ov) h.close(); });
    ov.querySelector('[data-x]').addEventListener('click', h.close);
    SRB.scrollRegions(ov);
    d.addEventListener('keydown', esc); d.body.appendChild(ov);
    return h;
  };
  SRB.confirm = (msg, okLabel) => new Promise(res => { let done = false; SRB.modal({ title: 'Konfirmasi', compact: true, body: '<p>' + SRB.esc(msg) + '</p>', onClose() { if (!done) res(false); }, actions: [{ label: 'Batal', cls: 'ghost', onClick() { done = true; res(false); } }, { label: okLabel || 'Lanjutkan', cls: 'primary', onClick() { done = true; res(true); } }] }); });
  /* Diagram batang SVG sederhana (tanpa library). data = [{label, value, sub}] */
  SRB.barChart = (el, data, opt) => {
    opt = opt || {}; const cw = (() => { try { const cs = getComputedStyle(el); return el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); } catch (e) { return 0; } })(), W = opt.w || (cw >= 300 ? Math.round(cw) : 720), two = data.some(x => x.line2), H = opt.h || 240, L = 56, B = two ? 42 : 30, T = 12, R = 8, fmt = opt.fmt || (v => SRB.rp(v));
    const max = Math.max(1, ...data.map(x => x.value)), step = niceStep(max / 4), top = Math.ceil(max / step) * step || 1;
    const bw = (W - L - R) / Math.max(1, data.length), g = Math.min(14, bw * 0.25);
    /* Nama lengkap (Senin, Januari) bila muat; kalau batang sempit pakai singkatan (Sen, Jan). */
    const longest = Math.max(...data.map(x => String(x.label).length)), useShort = longest * 6.2 > bw - 4;
    const every = Math.max(1, Math.ceil(data.length / Math.max(3, Math.min(31, Math.floor((W - L - R) / Math.max(40, useShort ? 0 : longest * 6.5, ...data.map(x => String(x.line2 || '').length * 7.4 + 10)))))));
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="chart' + (opt.animate === false ? '' : ' anim') + '" role="img" preserveAspectRatio="xMidYMid meet">';
    for (let v = 0; v <= top + 0.0001; v += step) { const y = T + (H - T - B) * (1 - v / top); s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" class="grid"/><text x="' + (L - 6) + '" y="' + (y + 3) + '" text-anchor="end" class="axis">' + short(v) + '</text>'; }
    data.forEach((x, i) => {
      const h = (H - T - B) * (x.value / top), bx = L + i * bw + g / 2, by = H - B - h, cx = bx + Math.max(2, bw - g) / 2;
      const col = '<rect class="hit" x="' + (L + i * bw) + '" y="' + T + '" width="' + bw + '" height="' + (H - T - B) + '"/><rect style="--i:' + i + '" x="' + bx + '" y="' + by + '" width="' + Math.max(2, bw - g) + '" height="' + Math.max(0, h) + '" rx="3" class="bar' + (opt.last && i === data.length - 1 ? ' cur' : '') + '"/>';
      s += x.href ? '<a class="col link" href="' + SRB.esc(x.href) + '" data-hc="bar" data-i="' + i + '" aria-label="' + SRB.esc((x.sub || x.label) + ': ' + fmt(x.value) + '. Buka riwayat nota') + '">' + col + '</a>' : '<g class="col" data-hc="bar" data-i="' + i + '">' + col + '</g>';
      if (i % every === 0 || i === data.length - 1 && data.length <= 14) {
        s += '<text x="' + cx + '" y="' + (H - B + 15) + '" text-anchor="middle" class="axis' + (opt.last && i === data.length - 1 ? ' cur' : '') + '">' + SRB.esc(useShort ? (x.short || x.label) : x.label) + '</text>';
        if (x.line2) s += '<text x="' + cx + '" y="' + (H - B + 29) + '" text-anchor="middle" class="axis sub">' + SRB.esc(x.line2) + '</text>';
      }
    });
    const recent = data.slice(-7);
    const mobile = recent.map(x => { const t = '<span>' + SRB.esc(x.label + (x.line2 ? ' ' + x.line2 : '')) + '</span><meter min="0" max="' + max + '" value="' + x.value + '" aria-label="Penjualan ' + SRB.esc(x.label) + '"></meter><b>' + SRB.esc(fmt(x.value)) + '</b>'; return '<li>' + (x.href ? '<a href="' + SRB.esc(x.href) + '">' + t + '</a>' : t) + '</li>'; }).join('');
    el.innerHTML = s + '</svg><ul class="audit-chart" aria-label="Tujuh periode terakhir">' + mobile + '</ul>';
    el._chart = { data, fmt };
    function niceStep(r) { const p = Math.pow(10, Math.floor(Math.log10(r || 1))), f = r / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }
    function short(v) { return v >= 1e9 ? (v / 1e9) + ' M' : v >= 1e6 ? (v / 1e6) + ' jt' : v >= 1e3 ? (v / 1e3) + ' rb' : String(v); }
  };
  SRB.stockBadge = p => {
    const sat = ' ' + (p.satuan || ''), mn = SRB.num(p.min) + sat;
    if (p.stok <= 0) return '<span class="badge red" data-tip="' + SRB.esc('Stok habis · minimum ' + mn + ' · segera restok') + '">Habis</span>';
    if (p.stok <= p.min) return '<span class="badge amber" data-tip="' + SRB.esc('Sisa ' + SRB.num(p.stok) + sat + ' · minimum ' + mn + (p.stok < p.min ? ' · kurang ' + SRB.num(p.min - p.stok) + sat : ' · tepat di batas minimum')) + '">Menipis</span>';
    return '<span class="badge green" data-tip="' + SRB.esc('Sisa ' + SRB.num(p.stok) + sat + ' · minimum ' + mn + ' · ' + SRB.num(p.stok - p.min) + sat + ' di atas minimum') + '">Aman</span>';
  };
  SRB.productSpec = p => [p.merk && p.merk !== '-' ? p.merk : '', p.jenis, p.ukuran, p.motif].filter(Boolean).join(' · ');
  SRB.dusInfo = p => p.isi_dus ? '1 ' + p.satuan + ' isi ' + p.isi_dus + ' pcs' + (p.luas_dus ? ' (' + SRB.num(p.luas_dus) + ' m²)' : '') : '';

  /* ---------- Pencarian multi-kata ----------
     "cat putih", "tembok cat", "avian cat": tiap kata harus ada, urutan bebas, di nama/kode/merk/jenis/ukuran/motif/kategori. */
  SRB.tokens = q => String(q == null ? '' : q).toLowerCase().split(/[\s,;]+/).filter(Boolean);
  SRB.matchAll = (hay, toks) => { hay = String(hay).toLowerCase(); return toks.every(t => hay.includes(t)); };
  SRB.productHay = p => [p.nama, p.sku, SRB.skuCompact(p.sku), p.merk, p.jenis, p.ukuran, p.motif, p.kategori].join(' ');
  SRB.matchProduct = (p, toks) => !toks.length || SRB.matchAll(SRB.productHay(p), toks);

  /* ---------- Validasi & kelola barang ---------- */
  const nk = s => String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ' ').trim();
  SRB.productKey = p => [p.nama, p.merk === '-' ? '' : p.merk, p.jenis, p.ukuran, p.motif].map(nk).join('|');
  /* ---------- Kode barang (SKU) ----------
     Format: PREFIX + huruf awal nama produk + '-' + ukuran. Contoh: Cat No Drop 5 kg -> CTN-5, 25 kg -> CTN-25.
     Huruf awal mula-mula 1 huruf (N). Bila produk lain di prefix yang sama juga berawalan N, dipakai huruf awal
     semua kata (Propan EcoShield -> PES). Masih kembar -> diberi angka urut (BT2). Merk ditaruh paling depan. */
  SRB.SKU_PREFIX = { 'cat': 'CT', 'thinner': 'TNR', 'kuas': 'KS', 'granit': 'GRT', 'keramik': 'KRM', 'roofing': 'RFG', 'atap': 'ATP', 'kabel': 'KBL', 'lampu': 'LMP', 'stepnosing': 'STP', 'lem': 'LEM', 'amplas': 'AMP', 'kloset': 'KLS',
    'saklar': 'SKL', 'stop kontak': 'SKT', 'steker': 'STK', 'semen': 'SMN', 'besi': 'BSI', 'paku': 'PK', 'pipa': 'PPA', 'kran': 'KRN', 'keran': 'KRN', 'triplek': 'TPL', 'gypsum': 'GPS', 'baut': 'BT', 'sekrup': 'SKR', 'pasir': 'PSR', 'bata': 'BTA', 'genteng': 'GTG', 'seng': 'SNG', 'fitting': 'FTG', 'mcb': 'MCB', 'isolasi': 'ISL', 'dempul': 'DPL', 'plamir': 'PLM', 'meteran': 'MTR', 'gergaji': 'GGJ', 'palu': 'PLU', 'kawat': 'KWT', 'selang': 'SLG' };
  const skuWords = t => String(t || '').replace(/\([^)]*\)/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/(\d)\/(\d)/g, '$1§$2').split(/[\s/·&+]+/).map(w => w.replace(/§/g, '/')).map(w => w.replace(/[^0-9A-Za-z.,½x/]/g, '')).filter(Boolean);
  const UNIT = /^(kg|gr|g|gram|ons|liter|ltr|l|ml|m|meter|cm|mm|mm²|watt|w|inci|inch|lembar|pcs|roll|isi|per|no\.?|kaleng|pail|sak)$/i;
  SRB.skuPrefix = p => {
    const k = String(p.kategori || '').toLowerCase(), j = String(p.jenis || '').toLowerCase(), n = String(p.nama || '').toLowerCase();
    const keys = Object.keys(SRB.SKU_PREFIX).sort((a, b) => b.length - a.length);
    // Kategori gabungan (Semen & Besi, Pipa & Kran, Steker & Saklar): pilih menurut jenis/nama barangnya
    const hit = s => keys.find(x => s.startsWith(x) || s.split(/[^a-z]+/).includes(x));
    const key = (/[&,]| dan /.test(k) ? hit(j) || hit(n) || hit(k) : hit(k) || hit(j)) || '';
    if (key) return { pre: SRB.SKU_PREFIX[key], drop: [key].concat(k.split(/[^a-z]+/)) };
    const w = k.replace(/[^a-z]/g, '').toUpperCase() || 'BRG';
    return { pre: (w[0] + w.slice(1).replace(/[AIUEO]/g, '')).slice(0, 3).padEnd(3, w[1] || 'X'), drop: k.split(/[^a-z]+/) };
  };
  SRB.skuSize = p => {
    let u = String(p.ukuran || '').split(/\s\/\s|[·(]/)[0].replace(/½/g, '.5').replace(/¼/g, '.25').replace(/¾/g, '.75').replace(/(\d),(\d)/g, '$1.$2').replace(/no\.?/i, '');
    if (!u.trim()) { const m = /(\d+(?:[.,]\d+)?)\s*(kg|gr|liter|ltr|ml|watt|m|lubang|inci)\b/i.exec(p.nama || ''); u = m ? m[1].replace(',', '.') : ''; }
    const m = u.match(/\d+(?:\.\d+)?(?:\s*[x/]\s*\d+(?:\.\d+)?)?/i); return m ? m[0].replace(/\s+/g, '').toUpperCase() : '';
  };
  const skuGroup = p => {
    const { drop } = SRB.skuPrefix(p), size = SRB.skuSize(p), merk = p.merk && p.merk !== '-' ? skuWords(p.merk) : [];
    const lw = merk.map(x => x.toLowerCase()), sizeTok = String(p.ukuran || '').split(/[\s·/]+/)[0].toLowerCase();
    const num = l => /^\d+([.,]\d+)?½?$/.test(l), sz = size.toLowerCase(), szTok = sizeTok.replace(/[^0-9a-z.,½x/]/g, '');
    const rest = skuWords(p.nama).filter((w, i, a) => { const l = w.toLowerCase(), nx = String(a[i + 1] || ''); if (drop.includes(l) || lw.includes(l) || UNIT.test(l)) return false;
      // angka ukuran (5 kg, 120 cm, 1/2") tidak masuk huruf kode; angka tipe (NYM 2x1,5, CW421) tetap
      if (l === szTok || l.replace(',', '.').replace('½', '.5') === sz || num(l) && UNIT.test(nx) || /^\d+$/.test(l) && /^\d+$/.test(nx)) return false; return true; });
    return merk.concat(rest.filter((w, i, a) => a.findIndex(x => x.toLowerCase() === w.toLowerCase()) === i));
  };
  const initials = ws => ws.map(w => /\d/.test(w) ? w.replace(/,/g, '.').toUpperCase() : w[0].toUpperCase()).join('');
  /* Hitung kode untuk banyak barang sekaligus. keep: barang yang kodenya tidak diubah (dipakai saat tambah barang baru). */
  SRB.makeSkus = (list, keep) => {
    keep = keep || []; const used = new Set(keep.map(q => String(q.sku || '').toUpperCase()));
    const groups = new Map();
    list.forEach(p => { const { pre } = SRB.skuPrefix(p), ws = skuGroup(p), key = pre + '|' + ws.map(w => w.toLowerCase()).join(' '); if (!groups.has(key)) groups.set(key, { pre, ws, items: [] }); groups.get(key).items.push(p); });
    // Kode huruf dipakai ulang bila nama produk barang lama sama persis (mis. ukuran baru dari produk yang sudah ada)
    const known = new Map(); keep.forEach(q => { const { pre } = SRB.skuPrefix(q), key = pre + '|' + skuGroup(q).map(w => w.toLowerCase()).join(' '), m = /^([A-Z]+[A-Z0-9.]*?)(?:-|$)/.exec(String(q.sku || '')); if (m && m[1].startsWith(pre) && !known.has(key)) known.set(key, m[1]); });
    const taken = new Map(); known.forEach((c, k) => taken.set(c, k));
    const byPre = new Map(); groups.forEach((g, key) => { if (!byPre.has(g.pre)) byPre.set(g.pre, []); byPre.get(g.pre).push([key, g]); });
    byPre.forEach(arr => {
      const first = new Map(); arr.forEach(([, g]) => { const c = initials(g.ws.slice(0, 1)); first.set(c, (first.get(c) || 0) + 1); });
      arr.forEach(([key, g]) => {
        if (known.has(key)) { g.code = known.get(key); return; }
        const one = g.pre + initials(g.ws.slice(0, 1)), all = g.pre + initials(g.ws);
        const free = c => !taken.has(c) || taken.get(c) === key, cut = (w, k) => /\d/.test(w) ? w.toUpperCase() : w.slice(0, k).toUpperCase();
        /* Urutan coba: 1 huruf (CTN) -> huruf awal semua kata (CTPES) -> kata terakhir 2/3 huruf -> kata pertama 2 huruf -> angka urut */
        const tries = first.get(initials(g.ws.slice(0, 1))) > 1 ? [] : [one];
        tries.push(all); if (g.ws.length) { const L = g.ws.length - 1; [2, 3].forEach(k => tries.push(g.pre + initials(g.ws.slice(0, L)) + cut(g.ws[L], k))); tries.push(g.pre + cut(g.ws[0], 2) + initials(g.ws.slice(1))); }
        let c = tries.find(free), n = 2;
        if (!c) { const base = all; c = base + n; while (!free(c)) c = base + ++n; }
        taken.set(c, key); g.code = c;
      });
    });
    const out = new Map();
    groups.forEach(g => g.items.forEach(p => {
      const size = SRB.skuSize(p); let sku = g.code + (size ? '-' + size : ''), n = 2; const base = sku;
      while (used.has(sku.toUpperCase())) sku = base + (size ? '.' : '-') + n++;   // ukuran sama (mis. beda warna) -> CTN-5.2
      used.add(sku.toUpperCase()); out.set(p, sku);
    }));
    return out;
  };
  SRB.skuCompact = s => String(s || '').toLowerCase().replace(/[\s\-_]/g, '');
  /* Mengembalikan teks kesalahan pertama, atau null bila data barang layak. o = {id: barang yang sedang diubah, dup: false untuk lewati cek kembar} */
  SRB.validateProduct = (x, o) => {
    o = o || {};
    const isN = v => typeof v === 'number' && Number.isFinite(v);
    if (!String(x.nama || '').trim()) return 'Nama barang wajib diisi';
    if (String(x.nama).length > 150) return 'Nama barang terlalu panjang (maks 150 huruf)';
    if (!isN(x.harga_jual) || x.harga_jual <= 0) return 'Harga jual harus lebih dari 0';
    if (!isN(x.harga_beli) || x.harga_beli < 0) return 'Harga beli tidak boleh minus';
    if (x.harga_jual > 1e9 || x.harga_beli > 1e9) return 'Harga tidak wajar (maks Rp 1.000.000.000)';
    const dec = SRB.isDecimalUnit(x), unit = x.satuan || 'pcs';
    for (const [k, lbl] of [['stok', 'Stok'], ['min', 'Stok minimum']]) {
      if (x[k] === undefined) continue;
      if (!isN(x[k]) || x[k] < 0) return lbl + ' tidak boleh minus';
      if (x[k] > 1e6) return lbl + ' tidak wajar (maks 1.000.000)';
      if (!dec && !Number.isInteger(x[k])) return lbl + ' harus bilangan bulat (satuan ' + unit + ')';
    }
    for (const [k, lbl] of [['isi_dus', 'Isi per dus'], ['luas_dus', 'Luas per dus'], ['harga_min', 'Harga minimum']]) if (x[k] !== undefined && (!isN(x[k]) || x[k] < 0)) return lbl + ' tidak boleh minus';
    if (x.harga_min > 0 && x.harga_jual > 0 && x.harga_min > x.harga_jual) return 'Harga minimum tidak boleh melebihi harga jual';
    if (x.jual !== undefined) {
      if (!Array.isArray(x.jual) || x.jual.length > 6) return 'Satuan jual lain maksimal 6';
      const names = new Set([nk(unit)]);
      for (const u of x.jual) {
        if (!u || typeof u.satuan !== 'string' || !u.satuan.trim() || u.satuan.length > 20) return 'Nama satuan jual wajib diisi (maks 20 huruf)';
        if (names.has(nk(u.satuan))) return 'Satuan jual "' + u.satuan + '" ganda'; names.add(nk(u.satuan));
        if (!isN(u.isi) || u.isi <= 0 || u.isi > 1e5 || Math.abs(u.isi * 100 - Math.round(u.isi * 100)) > 1e-6) return 'Isi satuan "' + u.satuan + '" harus lebih dari 0 (' + unit + ')';
        if (!Number.isSafeInteger(u.harga) || u.harga <= 0 || u.harga > 1e9) return 'Harga per ' + u.satuan + ' harus rupiah bulat lebih dari 0';
      }
    }
    if (x.warna !== undefined && (!Array.isArray(x.warna) || x.warna.length > 80 || x.warna.some(w => typeof w !== 'string' || !w.trim() || w.length > 40) || new Set(x.warna.map(nk)).size !== x.warna.length)) return 'Daftar warna tidak valid (maks 80 warna, tanpa nama ganda)';
    if (x.stokWarna !== undefined) {
      if (!SRB.hasWarna(x)) return 'Stok per warna hanya untuk barang yang punya pilihan warna';
      if (!x.stokWarna || typeof x.stokWarna !== 'object' || Array.isArray(x.stokWarna)) return 'Stok per warna tidak valid';
      let sum = 0;
      for (const w of Object.keys(x.stokWarna)) { const v = x.stokWarna[w]; if (!x.warna.includes(w) || !isN(v) || v < 0) return 'Stok warna "' + w + '" tidak valid'; sum += v; }
      if (Math.abs(SRB.round2(sum) - SRB.round2(x.stok)) > 0.001) return 'Jumlah stok semua warna (' + SRB.num(SRB.round2(sum)) + ') harus sama dengan stok barang (' + SRB.num(SRB.round2(x.stok)) + ')';
    }
    const sku = nk(x.sku);
    if (sku && SRB.db.get().products.some(q => q.id !== o.id && nk(q.sku) === sku)) return 'Kode ' + x.sku + ' sudah dipakai barang lain';
    if (o.dup !== false) { const key = SRB.productKey(x), dup = SRB.db.get().products.find(q => q.id !== o.id && SRB.productKey(q) === key); if (dup) return 'Barang yang sama (nama, merk, jenis, ukuran, motif) sudah ada: ' + dup.sku; }
    return null;
  };
  /* Tambah banyak barang sekaligus (dipakai tombol Tambah Barang & Import Excel). Gagal simpan -> semua dibatalkan. */
  SRB.addProducts = list => {
    if (!SRB.canGudang()) throw new Error('Barang baru ditambahkan oleh Kepala Toko');
    const db = SRB.db.get(), added = [], skus = new Set(db.products.map(q => q.sku)), ids = new Set(db.products.map(q => q.id));
    let idn = db.products.length + 1;
    const auto = SRB.makeSkus(list.filter(x => !String(x.sku || '').trim()), db.products.concat(list.filter(x => String(x.sku || '').trim())));
    list.forEach(x => {
      const kat = x.kategori || 'Lainnya';
      let sku = String(x.sku || '').trim();
      if (!sku) sku = auto.get(x);
      while (ids.has('P' + String(idn).padStart(3, '0'))) idn++;
      const id = 'P' + String(idn).padStart(3, '0'); ids.add(id); skus.add(sku);
      added.push(Object.assign({ stok: 0, aktif: true, foto: '' }, x, { id, sku, kategori: kat })); SRB.syncStokWarna(added[added.length - 1]);
    });
    db.products.push(...added);
    try { SRB.db.save(); }
    catch (e) { db.products.splice(db.products.length - added.length, added.length); PMAP = null; throw new Error('Barang gagal disimpan (penyimpanan penuh?). Tidak ada yang ditambahkan.'); }
    return added;
  };
  SRB.productHistory = id => { const db = SRB.db.get(); return { nota: db.tx.filter(x => x.items.some(l => l[0] === id)).length, masuk: db.masuk.filter(m => m.pid === id).length, koreksi: db.koreksi.filter(k => k.pid === id).length }; };
  /* Hapus barang: hanya bila belum pernah muncul di nota / stok masuk / koreksi (supaya riwayat lama tetap utuh). Selain itu: nonaktifkan. */
  SRB.deleteProduct = id => {
    if (!SRB.canGudang()) throw new Error('Barang dihapus oleh Kepala Toko');
    const db = SRB.db.get(), i = db.products.findIndex(q => q.id === id);
    if (i < 0) throw new Error('Barang tidak ditemukan');
    const h = SRB.productHistory(id);
    if (h.nota + h.masuk + h.koreksi) throw new Error('Barang ini sudah punya riwayat (' + h.nota + ' nota, ' + h.masuk + ' stok masuk, ' + h.koreksi + ' koreksi), jadi tidak dihapus agar nota lama tetap utuh. Matikan centang "Barang aktif" untuk menyembunyikannya, atau pakai Pengaturan → Mulai dari nol.');
    const [p] = db.products.splice(i, 1);
    try { SRB.db.save(); } catch (e) { db.products.splice(i, 0, p); PMAP = null; throw new Error('Gagal menyimpan, barang tidak jadi dihapus'); }
    return p;
  };

  /* ---------- Baca CSV / angka gaya Indonesia (untuk Impor Barang) ---------- */
  SRB.parseCSV = txt => {
    txt = String(txt == null ? '' : txt).replace(/^\ufeff/, '');
    const first = txt.split(/\r?\n/, 1)[0], delim = [';', ',', '\t'].map(c => [c, first.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < txt.length; i++) {
      const c = txt[i];
      if (q) { if (c === '"') { if (txt[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"' && cur === '') q = true;
      else if (c === delim) { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; row.push(cur); cur = ''; rows.push(row); row = []; }
      else cur += c;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(r => r.some(x => String(x).trim() !== ''));
  };
  /* "15.000" "Rp 15.000" "15000" "1.500,50" "2,5" -> angka; teks lain -> NaN */
  SRB.parseNum = s => {
    s = String(s == null ? '' : s).replace(/rp|\s/gi, ''); let neg = false;
    if (s[0] === '-') { neg = true; s = s.slice(1); }
    let v;
    if (/^\d+$/.test(s)) v = +s;
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) v = +s.replace(/\./g, '');
    else if (/^\d+\.\d+$/.test(s)) v = +s;
    else if (/^\d{1,3}(\.\d{3})+,\d+$/.test(s)) v = +s.replace(/\./g, '').replace(',', '.');
    else if (/^\d+,\d+$/.test(s)) v = +s.replace(',', '.');
    else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) v = +s.replace(/,/g, '');
    else return NaN;
    return neg ? -v : v;
  };

  /* ---------- Kartu hover: tooltip & pratinjau (hanya perangkat dengan mouse) ----------
     Elemen apa pun bisa diberi  data-tip="teks"  (tooltip gelap)  atau  data-hc="jenis"  (kartu isi;
     isinya dibuat oleh fungsi yang didaftarkan lewat SRB.hc.register). Foto kecil (img.thumb) otomatis bisa diperbesar. */
  const HC = { prov: {}, opt: {} };
  SRB.hc = { register(type, fn, opt) { HC.prov[type] = fn; HC.opt[type] = opt || {}; }, hide() { hcHideNow(); } };
  let hcEl = null, hcCur = null, hcShow = 0, hcHide = 0;
  const hcOK = () => !!(w.matchMedia && w.matchMedia('(hover:hover) and (pointer:fine)').matches);
  function hcFind(el) {
    if (!el || !el.closest) return null;
    const t = el.closest('[data-hc],[data-tip],img.thumb,img[data-product-photo]'); if (!t || (hcEl && hcEl.contains(t))) return null;
    return { el: t, type: t.dataset.hc || (t.dataset.tip != null ? 'tip' : 'thumb') };
  }
  function hcDisplay(f) {
    if (!hcOK() && f.type !== 'tip') { hcHideNow(); return; }
    const fn = HC.prov[f.type], o = HC.opt[f.type] || {}; if (!fn || !d.contains(f.el)) return;
    const html = fn(f.el); if (!html) return;
    if (!hcEl) {
      hcEl = d.createElement('div'); hcEl.id = 'hc'; d.body.appendChild(hcEl);
      hcEl.addEventListener('click', async e => { if (e.target.closest('[data-hc-act="logout"]') && await SRB.confirm('Keluar dari TB SRB?', 'Keluar')) SRB.logout(); });
    }
    const wasOn = hcEl.classList.contains('on');
    hcEl.innerHTML = html; hcEl.className = 'hc hc-' + f.type + (o.interactive ? ' inter' : '') + (wasOn ? ' on' : '');
    hcEl.style.left = '0px'; hcEl.style.top = '0px';
    const a = (o.anchor ? o.anchor(f.el) : null) || f.el, r = a.getBoundingClientRect(), cw = hcEl.offsetWidth, ch = hcEl.offsetHeight, vw = d.documentElement.clientWidth, vh = w.innerHeight, gap = 8;
    let top = o.place === 'top' ? r.top - ch - gap : r.bottom + gap;
    if (o.place === 'top' ? top < 8 : top + ch > vh - 8) { const alt = o.place === 'top' ? r.bottom + gap : r.top - ch - gap; if (alt >= 8 && alt + ch <= vh - 8) top = alt; }
    top = Math.max(8, Math.min(top, vh - ch - 8));
    const left = Math.max(8, Math.min(r.left + r.width / 2 - cw / 2, vw - cw - 8));
    hcEl.style.left = left + 'px'; hcEl.style.top = top + 'px';
    hcCur = f.el; requestAnimationFrame(() => hcEl && hcEl.classList.add('on'));
  }
  function hcHideNow() { clearTimeout(hcShow); clearTimeout(hcHide); hcCur = null; if (hcEl) hcEl.classList.remove('on'); }
  d.addEventListener('mouseover', e => {
    if (!hcOK()) return;
    if (hcEl && hcEl.contains(e.target)) { clearTimeout(hcHide); return; }
    const f = hcFind(e.target);
    if (!f) { clearTimeout(hcShow); if (hcCur) { clearTimeout(hcHide); hcHide = setTimeout(hcHideNow, 140); } return; }
    clearTimeout(hcHide);
    if (f.el === hcCur) { clearTimeout(hcShow); return; }
    clearTimeout(hcShow);
    const dl = (HC.opt[f.type] || {}).delay;
    hcShow = setTimeout(() => hcDisplay(f), hcCur ? 60 : (dl == null ? 150 : dl));
  });
  d.addEventListener('mousedown', e => { if (!(hcEl && hcEl.contains(e.target))) hcHideNow(); }, true);
  d.addEventListener('keydown', e => { if (e.key === 'Escape') hcHideNow(); });
  d.addEventListener('focusin', e => { const f = hcFind(e.target); if (f && (f.type === 'tip' || f.type === 'thumb')) { clearTimeout(hcShow); hcDisplay(f); } });
  d.addEventListener('click', e => {
    if (hcOK()) return;
    const tip = e.target.closest('[data-tip]');
    if (tip) hcDisplay({ el: tip, type: 'tip' });
  });
  d.addEventListener('focusout', e => { if (hcCur && hcCur === e.target) hcHideNow(); });
  w.addEventListener('scroll', hcHideNow, true);
  w.addEventListener('resize', hcHideNow);
  w.addEventListener('srb:update', hcHideNow);
  d.documentElement.addEventListener('mouseleave', () => { if (hcCur) { clearTimeout(hcHide); hcHide = setTimeout(hcHideNow, 140); } });

  SRB.hc.register('tip', el => '<div>' + SRB.esc(el.dataset.tip) + '</div>', { delay: 200 });
  SRB.hc.register('thumb', el => {
    const c = el.closest('.pcell'), nm = c && c.querySelector('b'), sm = c && c.querySelector('small');
    return '<img class="hc-img" src="' + SRB.esc(el.getAttribute('src')) + '" alt="">' + (nm ? '<div class="hc-t" style="margin-top:8px">' + SRB.esc(nm.textContent) + '</div>' : '') + (sm ? '<div class="hc-s">' + SRB.esc(sm.textContent) + '</div>' : '');
  }, { delay: 250 });
  SRB.hc.register('bar', el => {
    const svg = el.closest('svg'), ch = svg && svg.parentNode && svg.parentNode._chart; if (!ch) return '';
    const i = +el.dataset.i, x = ch.data[i], pv = i > 0 ? ch.data[i - 1] : null; if (!x) return '';
    let h = '<div class="hc-s">' + SRB.esc(x.sub || x.label) + '</div><div class="hc-big num">' + SRB.esc(ch.fmt(x.value)) + '</div>';
    if (pv && pv.value > 0) { const dp = (x.value - pv.value) / pv.value * 100; h += '<div class="hc-cmp">' + (dp >= 0 ? '+' : '−') + Math.abs(dp).toFixed(1).replace('.', ',') + '% dibanding ' + SRB.esc(pv.label) + '</div>'; }
    if (x.n != null) h += '<div class="hc-sep"></div><div class="hc-r"><span>Jumlah nota</span><b class="num">' + SRB.num(x.n) + '</b></div><div class="hc-r"><span>Rata-rata per nota</span><b class="num">' + SRB.rp(x.n ? x.value / x.n : 0) + '</b></div>';
    if (x.laba != null) h += '<div class="hc-r"><span>Untung kotor</span><b class="num">' + SRB.rp(x.laba) + '</b></div>';
    if (x.href) h += '<div class="hc-sep"></div><div class="hc-s">Klik batang untuk melihat nota periode ini</div>';
    return h;
  }, { delay: 80, place: 'top', anchor: el => el.querySelector('.bar') });
  SRB.hc.register('nota', el => {
    const tx = SRB.db.get().tx.find(x => x.no === el.dataset.no); if (!tx) return '';
    const rows = tx.items.slice(0, 6).map(l => { const p = SRB.P(l[0]); return '<div class="hc-r"><span class="hc-n">' + SRB.esc(l[4] || (p ? p.nama : l[0])) + ' <small>× ' + SRB.num(l[1]) + ' ' + SRB.esc(l[5] || (p ? p.satuan : '')) + '</small></span><b class="num">' + SRB.rp(l[1] * l[2]) + '</b></div>'; }).join('');
    const sisa = tx.items.length - 6;
    return '<div class="hc-t">' + SRB.esc(tx.no) + '</div><div class="hc-s">' + SRB.fmtDT(tx.t) + ' · ' + SRB.esc(tx.pelanggan) + ' · kasir ' + SRB.esc(tx.kasir) + (tx.batal ? ' · <b style="color:#b3261e">BATAL</b>' : '') + '</div><div class="hc-sep"></div>' + rows +
      (sisa > 0 ? '<div class="hc-s">+' + sisa + ' barang lainnya</div>' : '') + '<div class="hc-sep"></div>' +
      (tx.diskon > 0 ? '<div class="hc-r"><span>Diskon</span><b class="num">−' + SRB.rp(tx.diskon) + '</b></div>' : '') + (tx.ongkir > 0 ? '<div class="hc-r"><span>Ongkir</span><b class="num">' + SRB.rp(tx.ongkir) + '</b></div>' : '') +
      '<div class="hc-r"><span><b>Total</b> · ' + SRB.esc(({ T: 'Tunai', B: 'Transfer Bank', Q: 'QRIS' })[tx.metode] || tx.metode) + '</span><b class="num" style="font-size:15px">' + SRB.rp(tx.total) + '</b></div>';
  }, { delay: 250 });

  /* ---------- Kerangka halaman (sidebar + topbar) ---------- */
  const NAV = [
    { k: 'index', href: 'index.html', ic: 'grid', t: 'Dashboard', roles: ['owner'] },
    // Mode kasir khusus akun kasir: owner tidak membuka kasir / jualan; kasir hanya melihat fitur kasir.
    { k: 'kasir', href: 'kasir.html', ic: 'cart', t: 'Kasir', roles: ['kasir'] },
    { k: 'tutup', href: 'tutup.html', ic: 'lock', t: 'Buka / Tutup Kasir', roles: ['kasir'] },
    { k: 'pelanggan', href: 'pelanggan.html', ic: 'people', t: 'Pelanggan', roles: ['kepala'] },
    { k: 'bon', href: 'bon.html', ic: 'bon-note', t: 'BON Pelanggan', roles: ['kepala'] },
    { k: 'operasional', href: 'operasional.html', ic: 'wallet', t: 'Uang Toko & Retur', roles: ['kepala'] },
    // Kepala Toko: semua teknis toko. Owner: memantau (dashboard, laporan, riwayat, daftar barang) dan mengatur akun.
    { k: 'stok', href: 'stok.html', ic: 'box', t: 'Barang & Stok', roles: ['kepala'] },
    { k: 'produk', href: 'produk.html', ic: 'box', t: 'Daftar Barang', roles: ['owner'] },
    { k: 'izin', href: 'izin.html', ic: 'check', t: 'Persetujuan Harga', roles: ['kepala', 'owner'] },
    { k: 'riwayat', href: 'riwayat.html', ic: 'file', t: 'Riwayat Nota', roles: ['owner', 'kepala'] },
    { k: 'laporan', href: 'laporan.html', ic: 'chart', t: 'Laporan', roles: ['owner'] },
    { k: 'pengaturan', href: 'pengaturan.html', ic: 'sliders', t: 'Pengaturan', roles: ['owner'] }
  ];
  SRB.ok = false;
  // Ganti <span data-ic="nama"> di HTML menjadi ikon SVG.
  SRB.icons = root => root.querySelectorAll('[data-ic]').forEach(e => { e.innerHTML = SRB.icon(e.dataset.ic, +e.dataset.s || 18); });
  SRB.boot = () => {
    const body = d.body, page = body.dataset.page, roles = (body.dataset.roles || 'owner,kepala,kasir').split(',');
    const s = SRB.session();
    if (!s) { location.replace('login.html'); return false; }
    if (!roles.includes(s.role)) { location.replace(SRB.homeOf(s.role)); return false; }
    const st = SRB.settings(), pc = d.getElementById('page-content');
    const shell = d.createElement('div'); shell.className = 'shell';
    shell.innerHTML =
      '<aside class="sidebar" id="sidebar"><div class="brand"><div class="logo" id="sb-pin" role="button" tabindex="0" aria-pressed="false" aria-label="Sematkan bilah sisi" title="Sematkan bilah sisi"><img src="assets/logo/logo-srb.png" alt="Logo TB SRB"></div><div class="brand-t"><strong>' + SRB.esc(/^\s*tb\s*srb\s*$/i.test(st.toko.nama || '') || !st.toko.nama ? 'TB Sumber Rezeki Berkah' : st.toko.nama) + '</strong><span>' + SRB.esc(st.toko.subjudul || 'Material Bangunan dan Kelistrikan') + '</span></div></div>' +
      '<div class="loc"><label>Lokasi Gudang</label><div>' + SRB.icon('pin', 16) + '<span><small class="warehouse-city" title="' + SRB.esc(st.toko.alamat || '') + '">' + SRB.esc(st.toko.alamat || 'Alamat gudang belum diisi') + '</small></span></div></div>' +
      '<nav>' + NAV.filter(n => n.roles.includes(s.role)).map(n => '<a href="' + n.href + '" class="' + (n.k === page || (n.k === 'stok' && ['produk', 'foto-produk'].includes(page)) ? 'active' : '') + '" aria-label="' + n.t + '">' + SRB.icon(n.ic, 19) + '<span>' + n.t + '</span></a>').join('') + '</nav>' +
      '<div class="side-foot"><span class="dot"></span> Data tersimpan otomatis<small>Login: ' + SRB.esc(s.nama) + '</small><div class="side-theme"><span>Tampilan</span>' + (w.srbThemeSwitch ? w.srbThemeSwitch() : '') + '</div></div></aside>' +
      '<div class="main"><header class="topbar"><button class="icon-btn only-mobile" id="menu-btn" aria-label="Menu">' + SRB.icon('menu', 22) + '</button><h1>' + SRB.esc(body.dataset.title || '') + '</h1><div class="grow"></div>' +
      '<span class="clock" id="clock"></span><div class="bell-wrap"><button type="button" class="bell" id="bell" aria-label="Notifikasi toko" aria-expanded="false" aria-controls="bell-pop">' + SRB.icon('bell', 20) + '<b id="bell-n" hidden>0</b></button><div class="bell-pop" id="bell-pop" hidden><div class="bell-card"></div></div></div>' +
      '<div class="who" data-hc="user"><strong>' + SRB.esc(s.nama) + '</strong><span>' + SRB.esc(SRB.roleLabel(s.role).toUpperCase()) + '</span></div><span class="avatar" id="who-av"></span><button class="btn ghost sm" id="logout-btn" aria-label="Keluar" title="Keluar">' + SRB.icon('logout', 16) + '<span class="logout-label">Keluar</span></button></header><main class="content" id="content"></main></div>';
    body.insertBefore(shell, pc); shell.querySelector('#content').appendChild(pc);
    if (SRB.mountMobileNav) SRB.mountMobileNav(NAV, s.role, page);
    if (SRB.db.get().demo) {
      const own = s.role === 'owner', tag = own ? 'a' : 'span';
      shell.querySelector('.topbar h1').insertAdjacentHTML('afterend', '<' + tag + ' class="demo-badge"' + (own ? ' href="pengaturan.html#zona"' : '') + ' title="Barang dan nota di aplikasi ini adalah data contoh (fiktif)"><span class="dl">DATA CONTOH</span><span class="ds">DEMO</span></' + tag + '>');
    }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });   // minta browser tidak menghapus data otomatis
    // Lokasi gudang di bilah sisi: satu baris; bila lebih panjang dari ruangnya, teks berjalan terus (loop).
    const wh = d.querySelector('.warehouse-city');
    if (wh) {
      const txt = wh.textContent;
      const fit = () => {
        wh.classList.remove('marquee'); wh.textContent = txt;
        const box = wh.parentElement;
        if (!box.clientWidth || wh.scrollWidth - box.clientWidth <= 4) return;
        wh.innerHTML = '<span class="wh-i">' + SRB.esc(txt) + '</span><span class="wh-i" aria-hidden="true">' + SRB.esc(txt) + '</span>';
        const one = wh.firstElementChild.getBoundingClientRect().width;
        wh.style.setProperty('--wh-t', Math.max(8, Math.round(one / 38)) + 's'); wh.classList.add('marquee');
      };
      fit(); setTimeout(fit, 600); w.addEventListener('resize', fit); if (w.ResizeObserver) new ResizeObserver(fit).observe(wh.parentElement);
    }
    d.getElementById('logout-btn').addEventListener('click', async () => { if (await SRB.confirm('Keluar dari TB SRB?', 'Keluar')) SRB.logout(); });
    SRB.refreshAvatar();
    d.getElementById('menu-btn').addEventListener('click', () => d.getElementById('sidebar').classList.toggle('open'));
    /* Bilah sisi ringkas (desktop): ringkas berupa ikon, melebar saat disentuh kursor,
       menutup saat kursor keluar; tombol sematkan membuatnya tetap terbuka (diingat antarhalaman). */
    (() => {
      const root = d.documentElement, bar = d.getElementById('sidebar'), pinBtn = d.getElementById('sb-pin'), KEY = 'srb-sidebar-pinned';
      let timer = 0;
      const pinned = () => root.classList.contains('sb-pinned');
      const setPinned = on => {
        root.classList.toggle('sb-pinned', on); root.classList.toggle('sb-rail', !on);
        const label = on ? 'Lepas sematan bilah sisi' : 'Sematkan bilah sisi';
        pinBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); pinBtn.setAttribute('aria-label', label); pinBtn.title = label;
        try { w.localStorage.setItem(KEY, on ? '1' : '0'); } catch (_) { }
        if (on) bar.classList.remove('peek');
      };
      const peek = on => { clearTimeout(timer); if (pinned()) return; timer = setTimeout(() => bar.classList.toggle('peek', on), on ? 90 : 220); };
      let saved = null; try { saved = w.localStorage.getItem(KEY); } catch (_) { }
      setPinned(saved === '1');
      bar.addEventListener('mouseenter', () => peek(true));
      bar.addEventListener('mouseleave', () => peek(false));
      bar.addEventListener('focusin', () => peek(true));
      bar.addEventListener('focusout', e => { if (!bar.contains(e.relatedTarget)) peek(false); });
      const desktop = w.matchMedia('(min-width: 861px)');
      const toggle = e => { if (!desktop.matches) return; e.preventDefault(); e.stopPropagation(); setPinned(!pinned()); if (!pinned() && bar.matches(':hover')) bar.classList.add('peek'); };
      pinBtn.addEventListener('click', toggle);
      pinBtn.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') toggle(e); });
      requestAnimationFrame(() => { if (!pinned() && bar.matches(':hover')) bar.classList.add('peek'); });
      // Perangkat sentuh (tablet, laptop layar sentuh): tidak ada hover, jadi ketuk untuk membuka/menutup.
      const touch = w.matchMedia('(hover: none), (pointer: coarse)');
      let lastTouch = 0;
      bar.addEventListener('touchstart', () => { lastTouch = Date.now(); }, { passive: true });
      bar.addEventListener('click', e => {
        if (!desktop.matches || pinned()) return;
        const isTouch = touch.matches || Date.now() - lastTouch < 800;
        if (!isTouch) return;
        if (!bar.classList.contains('peek')) { e.preventDefault(); e.stopPropagation(); clearTimeout(timer); bar.classList.add('peek'); }
      }, true);
      d.addEventListener('click', e => { if (bar.classList.contains('peek') && !bar.contains(e.target) && (touch.matches || Date.now() - lastTouch < 800)) bar.classList.remove('peek'); });
      bar.addEventListener('mouseleave', () => { if (Date.now() - lastTouch < 800) clearTimeout(timer); });
    })();
    const tick = () => { const n = new Date(); d.getElementById('clock').textContent = HARI[n.getDay()] + ', ' + SRB.fmtDate(n) + ' · ' + SRB.fmtTime(n) + ':' + p2(n.getSeconds()); };
    const bellButton = d.getElementById('bell');
    const bellPanel = d.getElementById('bell-pop');
    function setNotifications(open) {
      bellPanel.hidden = !open;
      bellButton.setAttribute('aria-expanded', String(open));
    }
    // Arahkan kursor ke lonceng: lonceng bergoyang dan isi notifikasi tampil sekilas; kursor keluar, hilang lagi.
    const bellWrap = bellButton.closest('.bell-wrap');
    let peekTimer = 0;
    if (bellWrap && w.matchMedia && w.matchMedia('(hover:hover)').matches) {
      bellWrap.addEventListener('pointerenter', e => {
        if (e.pointerType === 'touch') return;
        clearTimeout(peekTimer);
        if (bellPanel.hidden) { bellWrap.classList.add('peek'); setNotifications(true); }
      });
      bellWrap.addEventListener('pointerleave', () => {
        if (!bellWrap.classList.contains('peek')) return;
        clearTimeout(peekTimer);
        peekTimer = setTimeout(() => { bellWrap.classList.remove('peek'); setNotifications(false); }, 140);
      });
    }
    bellButton.addEventListener('click', () => {
      if (bellWrap && bellWrap.classList.contains('peek')) { bellWrap.classList.remove('peek'); return; } // klik saat tampil sekilas: biarkan terbuka
      setNotifications(bellPanel.hidden);
    });
    d.addEventListener('click', e => {
      if (!e.target.closest('.bell-wrap')) setNotifications(false);
    });
    d.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !bellPanel.hidden) {
        setNotifications(false);
        bellButton.focus();
      }
    });
    /* Lonceng "Perlu diperiksa" sesuai tugas tiap peran. Setiap baris adalah tautan ke halaman yang menanganinya. */
    const bell = () => {
      const role = (SRB.session() || {}).role, db = SRB.db.get();
      const masukTunggu = (db.masuk || []).filter(m => m.pending && !m.batal).length;
      const rows = role === 'owner' ? [[SRB.pendingPayments().length, 'nota menunggu pembayaran', 'riwayat.html?status=pending'], [SRB.lowStock().length, 'barang habis atau menipis', 'produk.html?f=perlu']]
        : role === 'kepala' ? [[SRB.izinPending ? SRB.izinPending().length : 0, 'permintaan harga dari kasir', 'izin.html'], [SRB.pendingPayments().length, 'nota menunggu pembayaran', 'riwayat.html?status=pending'], [masukTunggu, 'barang masuk menunggu approve', 'stok.html#in'], [SRB.lowStock().length, 'barang habis atau menipis', 'produk.html?f=perlu']]
        : [[SRB.pendingPayments().length, 'nota menunggu pembayaran', '#nota-tunggu']];   // kasir tidak membuka Riwayat Nota, jadi notanya tampil di kartu
      const total = rows.reduce((t, r) => t + r[0], 0), count = d.getElementById('bell-n');
      count.hidden = !total; count.textContent = total;
      const row = (n, text, href) => {
        const inner = '<span class="bp-c' + (n ? '' : ' zero') + '">' + n + '</span><span class="bp-t">' + text + '</span>' + (href ? '<span class="bp-go" aria-hidden="true">' + SRB.icon('chevron-right', 16) + '</span>' : '');
        if (href === '#nota-tunggu') return n ? '<a class="bp-f" href="#" role="button" data-nota-tunggu aria-haspopup="dialog">' + inner + '</a>' : '<span class="bp-f">' + inner.replace(/<span class="bp-go".*$/, '') + '</span>';
        return href ? '<a class="bp-f" href="' + href + '">' + inner + '</a>' : '<span class="bp-f">' + inner + '</span>';
      };
      bellPanel.querySelector('.bell-card').innerHTML =
        '<div class="bp-h"><b>Perlu diperiksa</b><span class="bp-sum">' + (total ? total + ' hal' : 'Aman') + '</span></div>' + rows.map(r => row(r[0], r[1], r[2])).join('') + (SRB.notifBaris ? SRB.notifBaris() : '');
    };
    SRB.bell = bell;
    /* Terima uang tunai untuk nota yang dibayar nanti: isi uang diterima, kembalian dihitung, nota menjadi lunas. */
    SRB.terimaTunai = tx => {
      const body = d.createElement('div');
      body.innerHTML = '<div class="pay-amt"><small>Yang harus dibayar (tunai)</small><b>' + SRB.rp(tx.total) + '</b><span>' + SRB.esc(tx.pelanggan || 'Umum') + ' · Nota ' + SRB.esc(tx.no) + ' · ' + SRB.fmtDT(tx.t) + '</span></div>' +
        '<label class="f">Uang diterima (Rp)<input id="tn-uang" type="number" min="0" step="500" placeholder="0"></label><div class="tn-baris"><button type="button" class="btn sm" id="tn-pas" data-no-icon data-no-save-fx>Uang pas</button><span>Kembalian <b class="num" id="tn-kembali">Rp 0</b></span></div>';
      const el = body.querySelector('#tn-uang'), hitung = () => { const n = SRB.moneyValue(el.value), k = body.querySelector('#tn-kembali'); k.textContent = n && n < tx.total ? 'kurang ' + SRB.rp(tx.total - n) : SRB.rp(Math.max(0, (n || 0) - tx.total)); };
      SRB.moneyField(el); el.addEventListener('input', hitung);
      body.querySelector('#tn-pas').onclick = () => { el.value = SRB.moneyText(tx.total); SRB.formatMoneyInput(el); hitung(); };
      SRB.modal({ title: 'Terima pembayaran', body, actions: [{ label: 'Belum bayar', cls: 'ghost' }, { label: SRB.icon('check', 16) + ' Simpan Pembayaran', cls: 'primary', onClick() {
        const n = SRB.moneyValue(el.value);
        if (!(n >= tx.total)) { body.querySelector('#tn-kembali').textContent = n ? 'kurang ' + SRB.rp(tx.total - n) : 'isi uang diterima'; el.focus(); return false; }
        try { SRB.confirmPayment(tx.no, '', undefined, n); SRB.toast('Nota ' + tx.no + ' lunas' + (n > tx.total ? ' · Kembalian ' + SRB.rp(n - tx.total) : ''), 'ok'); } catch (err) { SRB.toast(err.message, 'err'); el.focus(); return false; }
      } }] });
      setTimeout(() => el.focus(), 60);
    };
    /* Kasir: nota yang menunggu. Tunai diterima di sini; transfer dan QRIS tetap dicek Kepala Toko. */
    const notaTunggu = () => {
      const list = SRB.pendingPayments().slice().reverse();
      const jendela = SRB.modal({ title: 'Menunggu pembayaran', body: '<p class="nt-ket">Ketuk nota untuk melihat isinya. Transfer dan QRIS dicek oleh Kepala Toko.</p><div class="nt-list">' + list.map(x =>
        '<details class="nt"><summary><span class="nt-kiri"><b>' + SRB.esc(x.pelanggan || 'Umum') + '</b><small>' + SRB.esc(x.no) + '</small><small>' + SRB.fmtDT(x.t) + '</small></span><span class="nt-kanan"><b class="num">' + SRB.rp(x.total) + '</b><small>' + SRB.metodeLabel(x.metode) + '</small></span></summary><div class="nt-isi">' +
        x.items.map(l => { const p = SRB.P(l[0]); return '<div><span>' + SRB.esc(l[4] || (p ? p.nama : l[0])) + '<small>' + SRB.num(l[1]) + ' ' + SRB.esc(l[5] || (p ? p.satuan : '')) + ' × ' + SRB.rp(l[2]) + '</small></span><b class="num">' + SRB.rp(l[1] * l[2]) + '</b></div>'; }).join('') +
        '<div class="nt-kasir"><span>Kasir</span><span>' + SRB.esc(x.kasir) + '</span></div>' + (x.metode === 'T' ? '<button type="button" class="btn primary nt-terima" data-terima="' + SRB.esc(x.no) + '" data-no-icon data-no-save-fx>Terima uang tunai</button>' : '') + '</div></details>').join('') + '</div>' });
      jendela.el.addEventListener('click', e => { const b = e.target.closest('[data-terima]'); if (!b) return; const tx = SRB.db.get().tx.find(x => x.no === b.dataset.terima); jendela.close(); if (tx) SRB.terimaTunai(tx); });
    };
    bellPanel.addEventListener('click', e => {
      if (e.target.closest('[data-nota-tunggu]')) { e.preventDefault(); bellWrap.classList.remove('peek'); setNotifications(false); notaTunggu(); return; }
      const a = e.target.closest('a.bp-f'); if (!a) return;
      setNotifications(false);
      if (a.hash && a.pathname === location.pathname && a.search === location.search) { e.preventDefault(); history.replaceState(null, '', a.href); location.reload(); }   // sudah di halamannya: muat ulang supaya bagiannya terbuka
    });
    tick(); bell(); setInterval(tick, 1000); w.addEventListener('srb:update', bell);
    SRB.hc.register('user', () => {
      const me = SRB.session(); if (!me) return '';
      const mins = Math.max(0, Math.round((Date.now() - (me.t || Date.now())) / 60000)), dur = mins >= 60 ? Math.floor(mins / 60) + ' jam ' + (mins % 60) + ' menit' : mins + ' menit';
      const menus = NAV.filter(n => n.roles.includes(me.role)).map(n => n.t);
      return '<div class="hc-u"><div class="hc-av">' + SRB.esc((me.nama || '?').trim().charAt(0).toUpperCase()) + '</div><div><div class="hc-t">' + SRB.esc(me.nama) + '</div><span class="badge ' + (me.role === 'owner' ? 'blue' : me.role === 'kepala' ? 'green' : 'gray') + '">' + SRB.esc(SRB.roleLabel(me.role)) + '</span></div></div>' +
        '<div class="hc-r"><span>Username</span><b>' + SRB.esc(me.username) + '</b></div>' + (me.t ? '<div class="hc-r"><span>Login sejak</span><b>' + SRB.fmtTime(me.t) + ' · ' + dur + '</b></div>' : '') +
        '<div class="hc-h">Akses menu</div><div class="hc-s">' + (me.role === 'owner' ? 'Semua menu (' + menus.length + ' halaman)' : SRB.esc(menus.join(' · '))) + '</div>' +
        '<button type="button" class="btn sm danger" data-hc-act="logout" style="width:100%;margin-top:10px">' + SRB.icon('logout', 15) + ' Keluar</button>';
    }, { interactive: true, delay: 120 });
    // Klik foto profil di topbar: kartu profil singkat (identitas, status, tautan cepat, keluar).
    (() => {
      const av = d.getElementById('who-av'); if (!av) return;
      av.setAttribute('role', 'button'); av.tabIndex = 0; av.setAttribute('aria-haspopup', 'true'); av.setAttribute('aria-expanded', 'false'); av.title = 'Profil saya'; av.style.cursor = 'pointer';
      let pop = null;
      const close = () => { if (pop) { pop.remove(); pop = null; } av.setAttribute('aria-expanded', 'false'); };
      const open = () => {
        const me = SRB.session(), u = SRB.me(); if (!me) return;
        const isOwner = me.role === 'owner', shift = SRB.activeShift ? SRB.activeShift(me.username) : null;
        const row = (k, v) => '<div class="pp-r"><span>' + k + '</span><b>' + v + '</b></div>';
        pop = d.createElement('div'); pop.className = 'prof-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Profil saya');
        pop.innerHTML =
          '<div class="pp-h"><span class="pp-av">' + (u ? SRB.avatarInner(u) : SRB.esc((me.nama || '?').charAt(0).toUpperCase())) + '</span>' +
          '<div class="pp-id"><b>' + SRB.esc(me.nama) + '</b><span class="badge ' + (isOwner ? 'blue' : me.role === 'kepala' ? 'green' : 'gray') + '">' + SRB.esc(SRB.roleLabel(me.role)) + '</span><small>@' + SRB.esc(me.username) + '</small></div></div>' +
          '<div class="pp-rows">' + row('Toko', SRB.esc(SRB.settings().toko.nama)) + (me.t ? row('Login sejak', SRB.fmtTime(me.t)) : '') + (me.role === 'kasir' ? row('Status kasir', shift ? 'Buka sejak ' + SRB.fmtTime(shift.openedAt) : 'Belum dibuka') : '') + '</div>' +
          '<div class="pp-links">' + (isOwner ? '<a href="pengaturan.html#profil">' + SRB.icon('user', 16) + ' Profil dan foto</a>' : '') + '<a href="akun.html">' + SRB.icon('lock', 16) + ' Ubah password</a></div>' +
          '<button type="button" class="btn sm danger pp-out">' + SRB.icon('logout', 15) + ' Keluar</button>';
        d.body.appendChild(pop);
        const r = av.getBoundingClientRect();
        pop.style.top = Math.round(r.bottom + 10) + 'px'; pop.style.right = Math.max(8, Math.round(d.documentElement.clientWidth - r.right)) + 'px';
        av.setAttribute('aria-expanded', 'true');
        pop.querySelector('.pp-out').addEventListener('click', async () => { if (await SRB.confirm('Keluar dari TB SRB?', 'Keluar')) SRB.logout(); });
      };
      const toggle = () => { if (pop) close(); else open(); };
      av.addEventListener('click', e => { e.stopPropagation(); toggle(); });
      av.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
      d.addEventListener('click', e => { if (pop && !e.target.closest('.prof-pop') && e.target !== av) close(); });
      d.addEventListener('keydown', e => { if (e.key === 'Escape' && pop) { close(); av.focus(); } });
      w.addEventListener('resize', close);
    })();
    SRB.icons(d);
    SRB.scrollRegions(d);
    SRB.motion();
    SRB.ok = true; return true;
  };

  /* ---------- Transisi & gerakan halus (v9) ---------- */
  SRB.motion = () => {
    const html = d.documentElement, body = d.body, sb = d.getElementById('sidebar');
    const vt = !w.SRB_SERVER_MODE && !!w.CSSViewTransitionRule && /^https?:$/.test(location.protocol); // View Transition hanya jalan lewat http(s), TIDAK lewat file://
    if (vt) html.classList.add('vt');

    // 1) Tampilkan halaman hanya setelah kerangka + isi selesai dibangun -> tidak ada kedipan sidebar / layout loncat
    const reveal = () => { const siap = () => body.classList.add('srb-ready'); requestAnimationFrame(siap); setTimeout(siap, 250); }; // timer: tab yang dibuka di latar belakang tidak menjalankan requestAnimationFrame
    if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', reveal, { once: true }); else reveal();
    w.addEventListener('pageshow', e => { if (e.persisted) { body.classList.remove('leaving'); body.classList.add('srb-ready'); } });

    // 2) Klik menu: sorotan langsung pindah (terasa responsif); di browser tanpa View Transition, isi halaman memudar dulu
    d.addEventListener('click', e => {
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank' || a.hasAttribute('download')) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || !/\.html$/.test(u.pathname) || (u.pathname === location.pathname && u.search === location.search)) return;
      if (a.closest('#sidebar nav')) {
        body.classList.add('navigating');
        sb.querySelectorAll('nav a').forEach(x => x.classList.toggle('active', x === a));
        sb.classList.remove('open'); body.classList.remove('nav-open');
      }
      if (!vt && !SRB.reduceMotion()) { e.preventDefault(); body.classList.add('leaving'); setTimeout(() => { location.href = a.href; }, 180); }
    });

    // 3) Drawer sidebar di HP: ada latar gelap, tutup saat ketuk di luar
    const mb = d.getElementById('menu-btn');
    if (mb) mb.addEventListener('click', () => body.classList.toggle('nav-open', sb.classList.contains('open')));
    d.addEventListener('click', e => { if (sb.classList.contains('open') && !e.target.closest('#sidebar') && !e.target.closest('#menu-btn')) { sb.classList.remove('open'); body.classList.remove('nav-open'); } });

    // 4) Tab dengan indikator yang bergeser (Laporan, Stok)
    d.querySelectorAll('.tabs').forEach(t => {
      const ind = d.createElement('span'); ind.className = 'tab-ind'; t.prepend(ind);
      const place = anim => {
        const on = t.querySelector('button.on'); if (!on || !on.offsetWidth) return;
        if (!anim) ind.style.transition = 'none';
        ind.style.width = on.offsetWidth + 'px'; ind.style.height = on.offsetHeight + 'px';
        ind.style.transform = 'translate(' + on.offsetLeft + 'px,' + on.offsetTop + 'px)';
        if (!anim) { void ind.offsetWidth; ind.style.transition = ''; }
        if (!t.classList.contains('has-ind')) t.classList.add('has-ind');
      };
      place(false);
      new MutationObserver(() => place(true)).observe(t, { attributes: true, attributeFilter: ['class'], subtree: true });
      if (w.ResizeObserver) new ResizeObserver(() => place(false)).observe(t);
    });
  };
  // Boot dijalankan setelah seed.js dimuat (lihat bagian bawah tiap halaman: core.js, seed.js, img.js, lalu skrip halaman).
  // PWA: situs bisa dipasang & tetap terbuka tanpa internet (hanya lewat http/https, tidak lewat file://)
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) w.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  SRB.start = () => { if (d.body.dataset.page && d.body.dataset.page !== 'login') return SRB.boot(); return true; };
})(window, document);
