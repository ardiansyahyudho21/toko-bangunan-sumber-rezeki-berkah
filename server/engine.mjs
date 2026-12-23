// TB SRB business engine.
import {jakartaDate} from './clock.mjs';
export function createEngine(initial, actor) {
const Date=jakartaDate();
const values = {'tbsrb.db.v1':JSON.stringify(initial),'tbsrb.session.v1':JSON.stringify(actor)};
const localStorage = {getItem:k=>values[k]??null,setItem:(k,v)=>values[k]=String(v),removeItem:k=>delete values[k]};
const document={addEventListener(){},documentElement:{addEventListener(){}},contains(){return true;}};
const navigator={},location={},Event=class{constructor(type){this.type=type}};
const window={document,navigator,location,addEventListener(){},dispatchEvent(){},matchMedia:()=>({matches:false})};
/*
 * TB SRB - core.js
 * Isi: format angka/tanggal, penyimpanan data (localStorage), login,
 * logika stok (sell in / sell out), laporan, dan kerangka tampilan.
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
      if (nsn.length < 9 || nsn.length > 12) return fail('Nomor HP harus 10–13 digit termasuk 0 di depan (format 08…).');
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
  const emptyDB = () => ({ v: 4, demo: false, products: [], suppliers: [], tx: [], masuk: [], koreksi: [], shift: [], users: [], settings: SRB.defaultSettings() });
  /* Tulis ke localStorage. Bila penuh: buang salinan otomatis (bukan data utama) lalu coba sekali lagi. */
  const put = txt => {
    try { localStorage.setItem(DB_KEY, txt); return; } catch (e) { }
    try { localStorage.removeItem(SNAP_KEY); localStorage.removeItem(SNAP_T); } catch (e) { }
    try { localStorage.setItem(DB_KEY, txt); return; } catch (e) { }
    if (!CORRUPT) { try { localStorage.removeItem(BAD_KEY); } catch (e) { } }
    localStorage.setItem(DB_KEY, txt);
  };
  const dl = (txt, name) => { const a = d.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = name; d.body.appendChild(a); a.click(); a.remove(); };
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
      if (mode === 'kosong' && okCur) {
        nd = JSON.parse(JSON.stringify(cur)); nd.tx = []; nd.masuk = []; nd.koreksi = []; nd.shift = []; nd.cash = []; nd.returns = []; nd.openShifts = []; nd.audit = []; nd.products.forEach(p => { p.stok = 0; });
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
      ov.setAttribute('style', 'position:fixed;inset:0;z-index:99999;background:#0f172a;display:flex;align-items:center;justify-content:center;padding:20px;font-family:system-ui,Segoe UI,Arial,sans-serif');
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
    if (!unique(o.users, 'username', true) || !o.users.every(u => text(u.nama) && text(u.hash) && ['owner','kasir'].includes(u.role) && (u.aktif === undefined || typeof u.aktif === 'boolean'))) return 'akun pengguna tidak valid / username ganda';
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
        if (!p || ids.has(l[0]) || !quantity(l[1], l[5] || p.satuan, true) || !price(l[2]) || l[2] <= 0 || !price(l[3]) || [4,5,6,7].some(i => l[i] !== undefined && !text(l[i]))) return 'rincian / jumlah barang nota tidak valid';
        ids.add(l[0]); subtotal += Math.round(l[1] * l[2]);
      }
      const diskon = x.diskon === undefined ? 0 : x.diskon, ongkir = x.ongkir === undefined ? 0 : x.ongkir;
      if (!money(subtotal) || !money(diskon) || diskon > subtotal || !money(ongkir) || x.total !== subtotal - diskon + ongkir) return 'total nota tidak sesuai rincian, diskon, dan ongkir';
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
      if (paid > x.total || x.bayar !== paid || x.lunas !== (paid === x.total) || (b.payments.length === 4 && paid !== x.total)) return 'saldo BON tidak sesuai riwayat pembayaran';
    }
    return null;
  };
  /* v4: kategori juga disimpan pada indeks 7. Kategori lama memakai katalog saat migrasi; riwayat yang tidak pernah direkam tidak dapat ditebak. */
  SRB.migrate = o => {
    if (!Array.isArray(o.shift)) o.shift = [];
    for (const k of ['cash', 'returns', 'openShifts', 'audit']) if (!Array.isArray(o[k])) o[k] = [];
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
  SRB.maxDiskon = sub => SRB.isOwner() ? sub : Math.floor(sub * SRB.MAX_DISKON_KASIR / 500) * 500;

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
    if (!['owner', 'kasir'].includes(o.role)) throw new Error('Peran tidak valid');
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

  /* ---------- Transaksi: SELL OUT otomatis ---------- */
  SRB.nextNota = t => {
    const x = new Date(t);
    const prefix = 'SRB-' + String(x.getFullYear()).slice(2) + p2(x.getMonth() + 1) + p2(x.getDate()) + '-';
    const n = SRB.db.get().tx.reduce((max, tx) => tx.no.startsWith(prefix) ? Math.max(max, Number(tx.no.slice(prefix.length)) || 0) : max, 0) + 1;
    return prefix + String(n).padStart(4, '0');
  };
  /* o = {items:[{pid,qty}], pelanggan, diskon, ongkir, alamat, metode:'T'|'B'|'Q', bayar, ref} */
  SRB.checkout = o => {
    const db = SRB.db.get(), lines = [];
    if (!SRB.session()) throw new Error('Login dahulu untuk menyimpan transaksi');
    if (!Array.isArray(o.items)) throw new Error('Daftar barang tidak valid');
    const ids = new Set(); for (const it of o.items) { if (ids.has(it.pid)) throw new Error('Barang ganda dalam transaksi'); ids.add(it.pid); }
    if (!o.items.length) throw new Error('Keranjang masih kosong');
    for (const it of o.items) {
      const p = SRB.P(it.pid);
      if (!p || p.aktif === false) throw new Error('Barang tidak ditemukan atau tidak aktif');
      if (!Number.isFinite(it.qty) || !(it.qty > 0)) throw new Error('Jumlah "' + p.nama + '" tidak valid');
      if (Math.abs(it.qty * 100 - Math.round(it.qty * 100)) > 0.00001) throw new Error('Jumlah maksimal dua angka desimal');
      if (!SRB.isDecimalUnit(p) && !Number.isInteger(it.qty)) throw new Error('Jumlah "' + p.nama + '" harus bilangan bulat (satuan ' + p.satuan + ')');
      if (it.qty > p.stok) throw new Error('Stok "' + p.nama + '" tidak cukup (sisa ' + p.stok + ' ' + p.satuan + ')');
      lines.push([p.id, SRB.round2(it.qty), p.harga_jual, p.harga_beli, p.nama, p.satuan, p.sku, p.kategori || 'Lainnya']);
    }
    const sub = lines.reduce((a, l) => a + Math.round(l[1] * l[2]), 0);
    const diskon = Math.max(0, Math.min(o.diskon || 0, SRB.maxDiskon(sub))), ongkir = Math.max(0, o.ongkir || 0);
    const total = sub - diskon + ongkir;
    if (![sub,diskon,ongkir,total].every(Number.isSafeInteger) || total <= 0) throw new Error('Total transaksi harus berupa rupiah bulat dan lebih dari 0');
    const nanti = o.metode === 'T' && o.nanti === true;   // tunai dibayar nanti: nota menunggu, belum ada uang masuk laci
    if (o.metode === 'T' && !nanti && (!Number.isSafeInteger(o.bayar) || !(o.bayar >= total))) throw new Error('Uang diterima harus rupiah bulat dan tidak kurang dari total');
    if (!['T','B','Q','BON'].includes(o.metode)) throw new Error('Metode pembayaran tidak valid');
    const isBon = o.metode === 'BON';
    if (isBon && !SRB.session()) throw new Error('Login dahulu untuk membuat BON');
    if (isBon && (!String(o.pelanggan || '').trim() || String(o.pelanggan).trim().toLowerCase() === 'umum')) throw new Error('Nama pelanggan BON wajib diisi');
    if (isBon) { const phone = SRB.phoneCheck(o.telepon, { required: true, mobileOnly: true }); if (!phone.valid) throw new Error(phone.error); }
    const nonTunai = o.metode === 'B' || o.metode === 'Q', lunas = !isBon && (nonTunai ? !!o.konfirmasi : !nanti);
    if (nonTunai && lunas && String(o.ref || '').trim().length < 4) throw new Error('Referensi pembayaran wajib diisi (min. 4 karakter) bila dana sudah masuk');
    const s = SRB.session() || {}, t = Date.now();
    const tx = { no: SRB.nextNota(t), t, kasir: s.username || 'kasir', pelanggan: (o.pelanggan || '').trim() || 'Umum', metode: o.metode, bayar: o.metode === 'T' ? (nanti ? 0 : o.bayar) : (lunas ? total : 0), lunas, ref: (o.ref || '').trim(), diskon, ongkir, alamat: ongkir > 0 ? (o.alamat || '') : '', total, items: lines };
    const active = db.openShifts.find(a => a.username === s.username && !a.closedAt);
    if (active) tx.shiftId = active.id;
    if (isBon) {
      const awal = Number(o.bayar || 0);
      if (!Number.isSafeInteger(total) || total <= 0 || !Number.isSafeInteger(awal) || awal < 0 || awal >= total) throw new Error('Pembayaran awal BON harus kurang dari total dan berupa rupiah bulat');
      const m = o.bonMetode || 'T'; SRB.validateBonMethod(m, o.ref, awal);
      tx.bon = { telepon: SRB.phoneCheck(o.telepon, { required: true, mobileOnly: true }).national, due: SRB.bonDue(t), payments: [], copies: JSON.parse(JSON.stringify(SRB.bonCopies())) };
      tx.bayar = awal;
      if (awal) tx.bon.payments.push(Object.assign({ id: tx.no + '-C01', t, amount: awal, metode: m, ref: String(o.ref || '').trim(), by: tx.kasir, before: total, after: total - awal }, active ? { shiftId: active.id } : {}));
    }
    lines.forEach(l => { const p = SRB.P(l[0]); p.stok = SRB.round2(p.stok - l[1]); }); // stok langsung berkurang
    if (!isBon && lunas) tx.lunasInfo = Object.assign({t,by:s.username}, active ? { shiftId: active.id } : {});
    db.tx.push(tx);
    try { SRB.db.save(); }
    catch (e) { // gagal menyimpan (mis. penyimpanan penuh): batalkan semua perubahan di memori
      db.tx.pop(); lines.forEach(l => { const p = db.products.find(x => x.id === l[0]); p.stok = SRB.round2(p.stok + l[1]); });
      throw new Error('Transaksi dibatalkan: data gagal disimpan (penyimpanan penuh?). Stok tidak berubah.');
    }
    return tx;
  };

  /* Nota Transfer/QRIS yang belum dikonfirmasi berstatus lunas=false: stok sudah berkurang, tetapi belum dihitung di omzet/laporan. */
  SRB.counted = x => !x.batal && (x.metode === 'BON' || x.lunas !== false);
  SRB.confirmPayment = (no, ref, bukti, uang) => {
    if (bukti != null && bukti !== '' && (typeof bukti !== 'string' || bukti.length > 220000 || !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(bukti))) throw new Error('Foto bukti terlalu besar atau bukan gambar');
    const tx = SRB.db.get().tx.find(x => x.no === no);
    if (!tx) throw new Error('Nota tidak ditemukan');
    if (tx.batal) throw new Error('Nota sudah dibatalkan');
    if (tx.metode === 'BON') throw new Error('Gunakan menu BON untuk mencatat cicilan');
    if (tx.lunas !== false) throw new Error('Nota ini sudah lunas');
    const s = SRB.session() || {}, tunai = tx.metode === 'T', active = SRB.db.get().openShifts.find(a => a.username === s.username && !a.closedAt);
    if (tunai) {   // tunai yang dibayar nanti masuk ke laci kasir yang sedang buka
      if (!Number.isSafeInteger(uang) || uang < tx.total) throw new Error('Uang diterima harus rupiah bulat dan tidak kurang dari total');
      if (!active) throw new Error('Buka kasir dahulu, uang tunai masuk ke laci kasir');
    } else if (String(ref || '').trim().length < 4) throw new Error('Referensi pembayaran wajib diisi (min. 4 karakter)');
    tx.lunas = true; tx.bayar = tunai ? uang : tx.total; if (!tunai) tx.ref = String(ref).trim(); tx.lunasInfo = { t: Date.now(), by: s.username || '' }; if (bukti) tx.bukti = bukti;
    if (active) tx.lunasInfo.shiftId = active.id;
    SRB.db.save(); return tx;
  };

  /* ---------- BON: empat penerimaan pembayaran per nota, satu bulan kalender ---------- */
  SRB.bonDue = t => { const x = new Date(t), day = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + 1); const last = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate(); x.setDate(Math.min(day, last)); x.setHours(23,59,59,999); return +x; };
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
    if (!session || !['owner','kasir'].includes(session.role)) throw new Error('Login sebagai owner atau kasir dahulu');
    // Muat data tersimpan terbaru sebelum menerima pembayaran dari tab lain.
    SRB.db.reload();
    const db = SRB.db.get(), tx = db.tx.find(x => x.no === no);
    if (!tx || tx.metode !== 'BON' || !tx.bon) throw new Error('Nota BON tidak ditemukan');
    if (tx.batal) throw new Error('Nota sudah dibatalkan');
    const before = SRB.bonBalance(tx), amount = Number(o.amount), n = tx.bon.payments.length;
    if (!before) throw new Error('BON sudah lunas');
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > before) throw new Error('Nominal harus rupiah bulat, lebih dari nol dan tidak melebihi sisa BON');
    if (n >= 4) throw new Error('Maksimal 4 kali pembayaran per nota');
    if (n === 3 && amount !== before) throw new Error('Pembayaran ke-4 wajib melunasi sisa BON');
    SRB.validateBonMethod(o.metode, o.ref, amount);
    const t = Date.now(), late = t > tx.bon.due;
    if (late && !String(o.catatan || '').trim()) throw new Error('Lewat jatuh tempo: isi catatan keterlambatan');
    const receipt = { id: tx.no + '-C' + String(n + 1).padStart(2,'0'), t, amount, metode: o.metode, ref: String(o.ref || '').trim(), by: session.username, before, after: before - amount, late, catatan: String(o.catatan || '').trim() };
    const active = db.openShifts.find(a => a.username === session.username && !a.closedAt);
    if (active) receipt.shiftId = active.id;
    const old = { bayar: tx.bayar, lunas: tx.lunas, lunasInfo: tx.lunasInfo };
    tx.bon.payments.push(receipt); tx.bayar = SRB.bonPaid(tx); tx.lunas = receipt.after === 0;
    if (tx.lunas) tx.lunasInfo = { t, by: session.username };
    try { SRB.db.save(); } catch (e) { tx.bon.payments.pop(); Object.assign(tx, old); throw new Error('Pembayaran gagal disimpan; belum tercatat. Coba lagi.'); }
    return { tx, receipt };
  };

  /* ---------- Tutup kasir (shift) ----------
     Uang tunai yang seharusnya ada di laci = kas awal + penjualan tunai kasir ini sejak tutup kasir terakhir. */
  SRB.shiftWindow = kasir => {
    const db = SRB.db.get(), last = db.shift.filter(x => x.kasir === kasir).pop(), active = db.openShifts.find(x => x.username === kasir && !x.closedAt);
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
    r.pending = db.tx.filter(x => x.metode !== 'BON' && x.kasir === kasir && x.lunas === false && !x.batal && SRB.inShift(x, range)).length;
    const bon = db.tx.filter(x => x.metode === 'BON' && !x.batal).flatMap(x => x.bon.payments);
    SRB.paymentReceipts().concat(bon).filter(p => p.by === kasir && SRB.inShift(p, range)).forEach(p => { r.n++; r[p.metode === 'T' ? 'tunai' : p.metode === 'B' ? 'transfer' : 'qris'] += p.amount; });
    return r;
  };
  SRB.closeShift = o => {
    const db = SRB.db.get(), s = SRB.session() || {}, st = SRB.shiftState(s.username), awal = SRB.moneyValue(o.awal), hitung = SRB.moneyValue(o.hitung);
    if (!s.username) throw new Error('Belum login');
    if (!Number.isSafeInteger(awal) || !(awal >= 0)) throw new Error('Kas awal tidak valid');
    if (!Number.isSafeInteger(hitung) || !(hitung >= 0) || o.hitung === '' || o.hitung == null) throw new Error('Isi jumlah uang tunai hasil hitung fisik');
    const harus = awal + st.tunai, selisih = Math.round(hitung - harus), catatan = String(o.catatan || '').trim();
    if (selisih !== 0 && catatan.length < 3) throw new Error('Ada selisih ' + SRB.rp(selisih) + '. Catatan penyebab wajib diisi');
    const active = db.openShifts.find(a => a.username === s.username && !a.closedAt);
    const rec = { id: 'S' + Date.now().toString(36) + Math.random().toString(36).slice(2,7), kasir: s.username, from: st.from, to: Date.now(), awal, tunai: st.tunai, transfer: st.transfer, qris: st.qris, pending: st.pending, n: st.n, hitung, selisih, catatan };
    if (active) rec.shiftId = active.id;
    db.shift.push(rec); SRB.db.save(); return rec;
  };

  /* Batal / retur nota (khusus owner): stok dikembalikan, nota ditandai BATAL.
     Nota tetap disimpan (jejak audit & nomor nota tidak dipakai ulang) tetapi tidak dihitung di laporan. */
  SRB.voidTx = (no, alasan) => {
    if (!SRB.isOwner()) throw new Error('Hanya owner yang boleh membatalkan nota');
    const db = SRB.db.get(), tx = db.tx.find(x => x.no === no);
    if (!tx) throw new Error('Nota tidak ditemukan');
    if (tx.batal) throw new Error('Nota ini sudah dibatalkan');
    if (tx.metode === 'BON' && tx.bon.payments.length) throw new Error('BON yang sudah menerima pembayaran tidak bisa dibatalkan. Selesaikan pengembalian dana melalui prosedur toko terlebih dahulu.');
    alasan = (alasan || '').trim();
    if (!alasan) throw new Error('Alasan pembatalan wajib diisi');
    tx.items.forEach(l => { const p = SRB.P(l[0]); if (p) { const qty = SRB.round2(p.stok + l[1]); p.harga_beli = Math.round((p.stok * p.harga_beli + l[1] * l[3]) / qty); p.stok = qty; } });
    const s = SRB.session() || {};
    tx.batal = { t: Date.now(), by: s.username || '', alasan };
    SRB.db.save();
    return tx;
  };

  /* ---------- Stok masuk manual: SELL IN ---------- */
  const applyIn = (p, qty, hb) => {
    p.stok = SRB.round2(p.stok + qty);
    if (hb != null && hb !== '') {
      p.harga_beli_terakhir = hb;
      p.harga_beli = Math.round(((p.stok - qty) * p.harga_beli + qty * hb) / p.stok);
    }
  };
  /* Sell In yang masih menunggu (pending) di-approve owner: baru saat itu stok bertambah. */
  SRB.approveStockIn = id => {
    if (!SRB.isOwner()) throw new Error('Hanya owner yang boleh meng-approve Sell In');
    const db = SRB.db.get(), m = db.masuk.find(x => x.id === id);
    if (!m) throw new Error('Catatan Sell In tidak ditemukan');
    if (m.batal) throw new Error('Sell In ini sudah dibatalkan');
    if (!m.pending) throw new Error('Sell In ini sudah di-approve');
    const p = SRB.P(m.pid); if (!p) throw new Error('Barang tidak ditemukan');
    applyIn(p, m.qty, m.hb);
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
    if (o.qty > 1e6) throw new Error('Jumlah masuk tidak wajar (maks 1.000.000)');
    if (o.hb != null && o.hb !== '' && (!Number.isFinite(o.hb) || !(o.hb >= 0) || o.hb > 1e9)) throw new Error('Harga beli tidak wajar (0 – 1.000.000.000)');
    if (o.t !== undefined && (!Number.isSafeInteger(o.t) || o.t < 0)) throw new Error('Tanggal masuk tidak valid');
    if (o.t && SRB.startOfDay(o.t) > SRB.startOfDay(Date.now())) throw new Error('Tanggal masuk tidak boleh di masa depan');
    if (o.t && o.t < SRB.addDays(Date.now(), -366)) throw new Error('Tanggal masuk lebih dari 1 tahun lalu; gunakan Koreksi stok');
    const s = SRB.session() || {};
    // Kasir hanya mengajukan Sell In: selalu menunggu approve owner, harga beli memakai harga pokok yang tersimpan.
    if (!SRB.isOwner()) { o.tunggu = true; o.hb = null; }
    if (!o.tunggu) applyIn(p, o.qty, o.hb);
    const sup = (o.supplier || '').trim();
    if (sup && !db.suppliers.includes(sup)) db.suppliers.push(sup);
    const m = { id: 'M' + Date.now().toString(36) + Math.random().toString(36).slice(2,7), t: o.t || Date.now(), pid: p.id, qty: o.qty, hb: o.hb != null && o.hb !== '' ? o.hb : p.harga_beli, supplier: sup, sj: (o.sj || '').trim(), cat: (o.cat || '').trim(), by: s.username || '' };
    if (o.tunggu) m.pending = true;
    db.masuk.push(m); db.masuk.sort((a, b) => a.t - b.t);
    SRB.db.save();
    return m;
  };
  /* Batalkan catatan stok masuk (khusus owner): stok dikurangi sebanyak yang dimasukkan, catatan tetap tersimpan (jejak audit).
     Ditolak bila stok sekarang kurang dari jumlah tsb (artinya sebagian sudah terjual) -> pakai Koreksi stok. */
  SRB.voidStockIn = (id, alasan) => {
    if (!SRB.isOwner()) throw new Error('Hanya owner yang boleh membatalkan stok masuk');
    const db = SRB.db.get(), m = db.masuk.find(x => x.id === id);
    if (!m) throw new Error('Catatan stok masuk tidak ditemukan');
    if (m.batal) throw new Error('Stok masuk ini sudah dibatalkan');
    alasan = (alasan || '').trim();
    if (!alasan) throw new Error('Alasan pembatalan wajib diisi');
    const p = SRB.P(m.pid);
    if (!p) throw new Error('Barang tidak ditemukan');
    if (m.pending) { const s0 = SRB.session() || {}; m.batal = { t: Date.now(), by: s0.username || '', alasan }; SRB.db.save(); return m; }
    if (p.stok < m.qty) throw new Error('Stok sekarang (' + SRB.num(p.stok) + ' ' + p.satuan + ') lebih sedikit dari jumlah yang dibatalkan (' + SRB.num(m.qty) + '); sebagian sudah terjual. Gunakan Koreksi stok.');
    p.stok = SRB.round2(p.stok - m.qty);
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
    const db = SRB.db.get(), p = SRB.P(o.pid), s = SRB.session() || {};
    if (!p) throw new Error('Pilih barang terlebih dahulu');
    if (!Number.isFinite(o.delta) || !o.delta) throw new Error('Selisih tidak boleh 0');
    if (Math.abs(o.delta * 100 - Math.round(o.delta * 100)) > 0.00001) throw new Error('Selisih maksimal dua angka desimal');
    if (!SRB.isDecimalUnit(p) && !Number.isInteger(o.delta)) throw new Error('Selisih harus bilangan bulat (satuan ' + p.satuan + ')');
    if (p.stok + o.delta < 0) throw new Error('Stok tidak boleh minus');
    if ((o.alasan || '').trim().length < 3) throw new Error('Alasan koreksi wajib diisi (min. 3 huruf)');
    p.stok = SRB.round2(p.stok + o.delta);
    db.koreksi.push({ id: 'K' + Date.now().toString(36) + Math.random().toString(36).slice(2,7), t: Date.now(), pid: p.id, delta: o.delta, alasan: (o.alasan || '').trim(), by: s.username || '' });
    SRB.db.save();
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
      ev.push({ t: x.t, jenis: 'keluar', pid: l[0], qty: -l[1], ref: x.no, ket: x.pelanggan + (x.batal ? ' · Nota kemudian dibatalkan' : ''), by: x.kasir });
      if (x.batal) ev.push({ t: x.batal.t, jenis: 'batal_nota', pid: l[0], qty: l[1], ref: x.no, ket: 'Pembalik nota: ' + x.batal.alasan, by: x.batal.by });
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
    const mk = (start, end, label, sub) => buckets.push({ start, end, label, sub, n: 0, omzet: 0, laba: 0, baris: 0 });
    if (periode === 'harian') for (let i = jumlah - 1; i >= 0; i--) { const s = SRB.startOfDay(SRB.addDays(now, -i)), x = new Date(s); mk(s, SRB.addDays(s, 1), x.getDate() + ' ' + BLN[x.getMonth()], HARI[x.getDay()] + ', ' + SRB.fmtDate(s)); }
    if (periode === 'mingguan') for (let i = jumlah - 1; i >= 0; i--) { const s = SRB.addDays(SRB.startOfWeek(now), -7 * i), e = SRB.addDays(s, 7); mk(s, e, new Date(s).getDate() + ' ' + BLN[new Date(s).getMonth()], 'Minggu ' + SRB.fmtDate(s) + ' – ' + SRB.fmtDate(SRB.addDays(e, -1))); }
    if (periode === 'bulanan') for (let i = jumlah - 1; i >= 0; i--) { const s = SRB.addMonths(SRB.startOfMonth(now), -i), x = new Date(s); mk(s, SRB.addMonths(s, 1), BLN[x.getMonth()] + " '" + String(x.getFullYear()).slice(2), BLN_PANJANG[x.getMonth()] + ' ' + x.getFullYear()); }
    if (periode === 'tahunan') { const first = new Date(SRB.db.get().tx[0] ? SRB.db.get().tx[0].t : now).getFullYear(), last = new Date(now).getFullYear(); for (let y = first; y <= last; y++) mk(new Date(y, 0, 1).getTime(), new Date(y + 1, 0, 1).getTime(), String(y), 'Tahun ' + y); }
    const tx = SRB.db.get().tx.filter(SRB.counted).slice().sort((a, b) => a.t - b.t); let bi = 0;
    for (const x of tx) { while (bi < buckets.length && x.t >= buckets[bi].end) bi++; if (bi >= buckets.length) break; const b = buckets[bi]; if (x.t >= b.start) { b.n++; b.omzet += SRB.txBarang(x); b.laba += SRB.txBarang(x) - SRB.txHpp(x); b.baris += x.items.length; } }
    return buckets;
  };
  /* Peringkat kategori: frekuensi = jumlah nota yang memuat kategori tsb. */
  SRB.categoryStats = (from, to) => {
    const st = new Map(SRB.KATEGORI.map(k => [k, { kategori: k, nota: 0, baris: 0, omzet: 0 }]));
    SRB.txBetween(from, to).forEach(x => { const seen = new Set(), amounts = SRB.lineAmounts(x); x.items.forEach((l, i) => { const p = SRB.P(l[0]), category = l[7] || (p && p.kategori) || 'Lainnya'; if (!st.has(category)) st.set(category, { kategori: category, nota: 0, baris: 0, omzet: 0 }); const s = st.get(category); s.baris++; s.omzet += amounts[i]; seen.add(category); }); seen.forEach(k => st.get(k).nota++); });
    return [...st.values()].sort((a, b) => b.nota - a.nota || b.omzet - a.omzet);
  };
  SRB.productStats = (from, to) => {
    const st = new Map(SRB.db.get().products.map(p => [p.id, { p, nota: 0, qty: 0, omzet: 0 }]));
    SRB.txBetween(from, to).forEach(x => { const amounts = SRB.lineAmounts(x); x.items.forEach((l, i) => { const s = st.get(l[0]); if (s) { s.nota++; s.qty = SRB.round2(s.qty + l[1]); s.omzet += amounts[i]; } }); });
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
    bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
    power: '<path d="M12 2v10M18.4 5.6a9 9 0 1 1-12.8 0"/>',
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
    ov.innerHTML = '<div class="modal ' + (opt.wide ? 'wide' : '') + '" role="dialog" aria-modal="true"><div class="modal-h"><h3>' + SRB.esc(opt.title || '') + '</h3><button class="icon-btn" data-x aria-label="Tutup">' + SRB.icon('x') + '</button></div><div class="modal-b"></div><div class="modal-f"></div></div>';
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
  SRB.confirm = (msg, okLabel) => new Promise(res => { let done = false; SRB.modal({ title: 'Konfirmasi', body: '<p>' + SRB.esc(msg) + '</p>', onClose() { if (!done) res(false); }, actions: [{ label: 'Batal', cls: 'ghost', onClick() { done = true; res(false); } }, { label: okLabel || 'Lanjutkan', cls: 'primary', onClick() { done = true; res(true); } }] }); });
  /* Diagram batang SVG sederhana (tanpa library). data = [{label, value, sub}] */
  SRB.barChart = (el, data, opt) => {
    opt = opt || {}; const W = 720, H = opt.h || 240, L = 56, B = 30, T = 12, R = 8, fmt = opt.fmt || (v => SRB.rp(v));
    const max = Math.max(1, ...data.map(x => x.value)), step = niceStep(max / 4), top = Math.ceil(max / step) * step || 1;
    const bw = (W - L - R) / Math.max(1, data.length), g = Math.min(14, bw * 0.25);
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="chart' + (opt.animate === false ? '' : ' anim') + '" role="img" preserveAspectRatio="xMidYMid meet">';
    for (let v = 0; v <= top + 0.0001; v += step) { const y = T + (H - T - B) * (1 - v / top); s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" class="grid"/><text x="' + (L - 6) + '" y="' + (y + 3) + '" text-anchor="end" class="axis">' + short(v) + '</text>'; }
    const every = Math.ceil(data.length / 14);
    data.forEach((x, i) => { const h = (H - T - B) * (x.value / top), bx = L + i * bw + g / 2, by = H - B - h; s += '<g class="col" data-hc="bar" data-i="' + i + '"><rect class="hit" x="' + (L + i * bw) + '" y="' + T + '" width="' + bw + '" height="' + (H - T - B) + '"/><rect style="--i:' + i + '" x="' + bx + '" y="' + by + '" width="' + Math.max(2, bw - g) + '" height="' + Math.max(0, h) + '" rx="3" class="bar' + (opt.last && i === data.length - 1 ? ' cur' : '') + '"/></g>'; if (i % every === 0) s += '<text x="' + (bx + (bw - g) / 2) + '" y="' + (H - 10) + '" text-anchor="middle" class="axis">' + SRB.esc(x.label) + '</text>'; });
    const recent = data.slice(-7);
    const mobile = recent.map(x => '<li><span>' + SRB.esc(x.label) + '</span><meter min="0" max="' + max + '" value="' + x.value + '" aria-label="Penjualan ' + SRB.esc(x.label) + '"></meter><b>' + SRB.esc(fmt(x.value)) + '</b></li>').join('');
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
  SRB.productHay = p => [p.nama, p.sku, p.merk, p.jenis, p.ukuran, p.motif, p.kategori].join(' ');
  SRB.matchProduct = (p, toks) => !toks.length || SRB.matchAll(SRB.productHay(p), toks);

  /* ---------- Validasi & kelola barang ---------- */
  const nk = s => String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ' ').trim();
  SRB.productKey = p => [p.nama, p.merk === '-' ? '' : p.merk, p.jenis, p.ukuran, p.motif].map(nk).join('|');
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
    for (const [k, lbl] of [['isi_dus', 'Isi per dus'], ['luas_dus', 'Luas per dus']]) if (x[k] !== undefined && (!isN(x[k]) || x[k] < 0)) return lbl + ' tidak boleh minus';
    const sku = nk(x.sku);
    if (sku && SRB.db.get().products.some(q => q.id !== o.id && nk(q.sku) === sku)) return 'Kode ' + x.sku + ' sudah dipakai barang lain';
    if (o.dup !== false) { const key = SRB.productKey(x), dup = SRB.db.get().products.find(q => q.id !== o.id && SRB.productKey(q) === key); if (dup) return 'Barang yang sama (nama, merk, jenis, ukuran, motif) sudah ada: ' + dup.sku; }
    return null;
  };
  /* Tambah banyak barang sekaligus (dipakai tombol Tambah Barang & Import Excel). Gagal simpan -> semua dibatalkan. */
  SRB.addProducts = list => {
    if (!SRB.isOwner()) throw new Error('Hanya owner yang boleh menambah barang');
    const db = SRB.db.get(), added = [], skus = new Set(db.products.map(q => q.sku)), ids = new Set(db.products.map(q => q.id)), cnt = new Map();
    let idn = db.products.length + 1;
    list.forEach(x => {
      const kat = x.kategori || 'Lainnya', pre = (kat.replace(/[^A-Za-z]/g, '').slice(0, 3) || 'BRG').toUpperCase();
      let sku = String(x.sku || '').trim();
      if (!sku) { let c = cnt.has(pre) ? cnt.get(pre) : db.products.filter(q => q.kategori === kat).length + 1; while (skus.has(pre + '-' + String(c).padStart(3, '0'))) c++; sku = pre + '-' + String(c).padStart(3, '0'); cnt.set(pre, c + 1); }
      while (ids.has('P' + String(idn).padStart(3, '0'))) idn++;
      const id = 'P' + String(idn).padStart(3, '0'); ids.add(id); skus.add(sku);
      added.push(Object.assign({ stok: 0, aktif: true, foto: '' }, x, { id, sku, kategori: kat }));
    });
    db.products.push(...added);
    try { SRB.db.save(); }
    catch (e) { db.products.splice(db.products.length - added.length, added.length); PMAP = null; throw new Error('Barang gagal disimpan (penyimpanan penuh?). Tidak ada yang ditambahkan.'); }
    return added;
  };
  SRB.productHistory = id => { const db = SRB.db.get(); return { nota: db.tx.filter(x => x.items.some(l => l[0] === id)).length, masuk: db.masuk.filter(m => m.pid === id).length, koreksi: db.koreksi.filter(k => k.pid === id).length }; };
  /* Hapus barang: hanya bila belum pernah muncul di nota / stok masuk / koreksi (supaya riwayat lama tetap utuh). Selain itu: nonaktifkan. */
  SRB.deleteProduct = id => {
    if (!SRB.isOwner()) throw new Error('Hanya owner yang boleh menghapus barang');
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
    if (pv && pv.value > 0) { const dp = (x.value - pv.value) / pv.value * 100; h += '<div class="' + (dp >= 0 ? 'up' : 'down') + '">' + (dp >= 0 ? '▲ ' : '▼ ') + Math.abs(dp).toFixed(1).replace('.', ',') + '% <span class="mut" style="font-weight:400">dibanding ' + SRB.esc(pv.label) + '</span></div>'; }
    if (x.n != null) h += '<div class="hc-sep"></div><div class="hc-r"><span>Jumlah nota</span><b class="num">' + SRB.num(x.n) + '</b></div><div class="hc-r"><span>Rata-rata per nota</span><b class="num">' + SRB.rp(x.n ? x.value / x.n : 0) + '</b></div>';
    if (x.laba != null) h += '<div class="hc-r"><span>Laba kotor</span><b class="num">' + SRB.rp(x.laba) + '</b></div>';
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
    { k: 'kasir', href: 'kasir.html', ic: 'cart', t: 'Kasir', roles: ['owner', 'kasir'] },
    { k: 'tutup', href: 'tutup.html', ic: 'lock', t: 'Buka / Tutup Kasir', roles: ['owner', 'kasir'] },
    { k: 'bon', href: 'bon.html', ic: 'user', t: 'BON / Piutang', roles: ['owner', 'kasir'] },
    { k: 'operasional', href: 'operasional.html', ic: 'wallet', t: 'Uang Toko & Retur', roles: ['owner', 'kasir'] },
    { k: 'riwayat', href: 'riwayat.html', ic: 'file', t: 'Riwayat Nota', roles: ['owner', 'kasir'] },
    { k: 'produk', href: 'produk.html', ic: 'box', t: 'Katalog Barang', roles: ['kasir'] },
    { k: 'stok', href: 'stok.html', ic: 'box', t: 'Barang & Stok', roles: ['owner', 'kasir'] },
    { k: 'laporan', href: 'laporan.html', ic: 'chart', t: 'Laporan Penjualan', roles: ['owner'] },
    { k: 'pengaturan', href: 'pengaturan.html', ic: 'sliders', t: 'Pengaturan', roles: ['owner'] }
  ];
  SRB.ok = false;
  // Ganti <span data-ic="nama"> di HTML menjadi ikon SVG.
  SRB.icons = root => root.querySelectorAll('[data-ic]').forEach(e => { e.innerHTML = SRB.icon(e.dataset.ic, +e.dataset.s || 18); });
  SRB.boot = () => {
    const body = d.body, page = body.dataset.page, roles = (body.dataset.roles || 'owner,kasir').split(',');
    const s = SRB.session();
    if (!s) { location.replace('login.html'); return false; }
    if (!roles.includes(s.role)) { location.replace(s.role === 'owner' ? 'index.html' : 'kasir.html'); return false; }
    const st = SRB.settings(), pc = d.getElementById('page-content');
    const shell = d.createElement('div'); shell.className = 'shell';
    shell.innerHTML =
      '<aside class="sidebar" id="sidebar"><div class="brand"><div class="logo" id="sb-pin" role="button" tabindex="0" aria-pressed="false" aria-label="Sematkan bilah sisi" title="Sematkan bilah sisi"><img src="assets/logo-srb.png" alt="Logo TB SRB"></div><div class="brand-t"><strong>' + SRB.esc(st.toko.nama) + '</strong><span>' + SRB.esc(st.toko.subjudul) + '</span></div></div>' +
      '<div class="loc"><label>Lokasi Gudang</label><div>' + SRB.icon('pin', 16) + '<span><small class="warehouse-city" title="' + SRB.esc(st.toko.alamat || '') + '">' + SRB.esc(st.toko.alamat || 'Alamat gudang belum diisi') + '</small></span></div></div>' +
      '<nav>' + NAV.filter(n => n.roles.includes(s.role)).map(n => '<a href="' + n.href + '" class="' + (n.k === page || (n.k === 'stok' && ['produk', 'foto-produk'].includes(page)) ? 'active' : '') + '" aria-label="' + n.t + '">' + SRB.icon(n.ic, 19) + '<span>' + n.t + '</span></a>').join('') + '</nav>' +
      '<div class="side-foot"><span class="dot"></span> Data tersimpan otomatis<small>Login: ' + SRB.esc(s.nama) + '</small></div></aside>' +
      '<div class="main"><header class="topbar"><button class="icon-btn only-mobile" id="menu-btn" aria-label="Menu">' + SRB.icon('menu', 22) + '</button><h1>' + SRB.esc(body.dataset.title || '') + '</h1><div class="grow"></div>' +
      '<span class="clock" id="clock"></span><div class="bell-wrap"><button type="button" class="bell" id="bell" aria-label="Notifikasi toko" aria-expanded="false" aria-controls="bell-pop">' + SRB.icon('bell', 20) + '<b id="bell-n" hidden>0</b></button><div class="bell-pop" id="bell-pop" hidden><div class="bell-card"></div></div></div>' +
      '<div class="who" data-hc="user"><strong>' + SRB.esc(s.nama) + '</strong><span>' + (s.role === 'owner' ? 'OWNER' : 'KASIR') + '</span></div><span class="avatar" id="who-av"></span><button class="btn ghost sm" id="logout-btn" aria-label="Keluar" title="Keluar">' + SRB.icon('logout', 16) + '<span class="logout-label">Keluar</span></button></header><main class="content" id="content"></main></div>';
    body.insertBefore(shell, pc); shell.querySelector('#content').appendChild(pc);
    if (SRB.mountMobileNav) SRB.mountMobileNav(NAV, s.role, page);
    if (SRB.db.get().demo) {
      const own = s.role === 'owner', tag = own ? 'a' : 'span';
      shell.querySelector('.topbar h1').insertAdjacentHTML('afterend', '<' + tag + ' class="demo-badge"' + (own ? ' href="pengaturan.html#zona"' : '') + ' title="Barang dan nota di aplikasi ini adalah data contoh (fiktif)"><span class="dl">DATA CONTOH</span><span class="ds">DEMO</span></' + tag + '>');
    }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });   // minta browser tidak menghapus data otomatis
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
    bellButton.addEventListener('click', () => setNotifications(bellPanel.hidden));
    d.addEventListener('click', e => {
      if (!e.target.closest('.bell-wrap')) setNotifications(false);
    });
    d.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !bellPanel.hidden) {
        setNotifications(false);
        bellButton.focus();
      }
    });
    const bell = () => {
      const low = SRB.lowStock().length;
      const pending = SRB.pendingPayments().length;
      const count = d.getElementById('bell-n');
      count.hidden = !(low + pending);
      count.textContent = low + pending;
      bellPanel.querySelector('.bell-card').innerHTML =
        '<div class="bp-h"><b>Perlu diperiksa</b></div>' +
        '<a class="bp-f" href="riwayat.html?status=pending">' + pending + ' pembayaran belum dikonfirmasi</a>' +
        '<a class="bp-f" href="stok.html">' + low + ' barang habis atau menipis</a>';
    };
    tick(); bell(); setInterval(tick, 1000); w.addEventListener('srb:update', bell);
    SRB.hc.register('user', () => {
      const me = SRB.session(); if (!me) return '';
      const mins = Math.max(0, Math.round((Date.now() - (me.t || Date.now())) / 60000)), dur = mins >= 60 ? Math.floor(mins / 60) + ' jam ' + (mins % 60) + ' menit' : mins + ' menit';
      const menus = NAV.filter(n => n.roles.includes(me.role)).map(n => n.t);
      return '<div class="hc-u"><div class="hc-av">' + SRB.esc((me.nama || '?').trim().charAt(0).toUpperCase()) + '</div><div><div class="hc-t">' + SRB.esc(me.nama) + '</div><span class="badge ' + (me.role === 'owner' ? 'blue' : 'gray') + '">' + (me.role === 'owner' ? 'Owner' : 'Kasir') + '</span></div></div>' +
        '<div class="hc-r"><span>Username</span><b>' + SRB.esc(me.username) + '</b></div>' + (me.t ? '<div class="hc-r"><span>Login sejak</span><b>' + SRB.fmtTime(me.t) + ' · ' + dur + '</b></div>' : '') +
        '<div class="hc-h">Akses menu</div><div class="hc-s">' + (me.role === 'owner' ? 'Semua menu (' + menus.length + ' halaman)' : SRB.esc(menus.join(' · '))) + '</div>' +
        '<button type="button" class="btn sm danger" data-hc-act="logout" style="width:100%;margin-top:10px">' + SRB.icon('logout', 15) + ' Keluar</button>';
    }, { interactive: true, delay: 120 });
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
    const reveal = () => requestAnimationFrame(() => body.classList.add('srb-ready'));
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

/*
 * TB SRB - seed.js
 * Membuat DATA FIKTIF (sementara) saat website pertama kali dibuka:
 *  - katalog barang (cat, thinner, kuas, granit, keramik, roofing, kabel, ...)
 *  - riwayat penjualan ±21 bulan terakhir (supaya laporan harian s/d tahunan terisi)
 *  - riwayat stok masuk (sell in) & koreksi
 * Data dibuat dengan pola acak yang tetap (seed), harga mengikuti kisaran pasar.
 * Untuk memakai data asli: ganti lewat menu Katalog Barang / Stok Masuk,
 * atau pakai "Reset ke data contoh" / "Hapus riwayat" / "Mulai dari nol" di Pengaturan.
 */
(function (w) {
  'use strict';
  const SRB = w.SRB;

  // Generator angka acak yang hasilnya selalu sama (mulberry32)
  function rng(seed) { let s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const rd = (x, step) => Math.round(x / step) * step;

  /* Aturan per kategori: bobot keseringan dibeli (cw), jumlah beli per nota (qty), ukuran lot restock (lot), prefix SKU, lokasi rak, supplier */
  const KAT = {
    'Cat':             { cw: 11, qty: [1, 3],  lot: [12, 30],  pre: 'CAT', rak: 'Blok A - Rak Cat',        sup: 'CV Mitra Warna Cirebon' },
    'Thinner':         { cw: 6,  qty: [1, 3],  lot: [12, 30],  pre: 'THN', rak: 'Blok A - Rak Thinner',    sup: 'CV Mitra Warna Cirebon' },
    'Kuas':            { cw: 7,  qty: [1, 4],  lot: [20, 60],  pre: 'KUS', rak: 'Blok A - Rak Kuas',       sup: 'CV Mitra Warna Cirebon' },
    'Granit':          { cw: 3,  qty: [2, 18], lot: [20, 60],  pre: 'GRN', rak: 'Blok B - Rak Granit',     sup: 'PT Surya Keramik Nusantara' },
    'Keramik':         { cw: 5,  qty: [3, 24], lot: [30, 100], pre: 'KRM', rak: 'Blok B - Rak Keramik',    sup: 'PT Surya Keramik Nusantara' },
    'Roofing':         { cw: 3,  qty: [4, 30], lot: [60, 200], pre: 'RFG', rak: 'Blok C - Roofing',        sup: 'PT Baja Makmur Cirebon' },
    'Kabel':           { cw: 8,  qty: [1, 3],  lot: [8, 20],   pre: 'KBL', rak: 'Blok D - Rak Kabel',      sup: 'PT Elektrindo Jaya Abadi' },
    'Lampu':           { cw: 9,  qty: [1, 6],  lot: [40, 120], pre: 'LMP', rak: 'Blok D - Rak Lampu',      sup: 'PT Elektrindo Jaya Abadi' },
    'Stepnosing':      { cw: 1.5, qty: [1, 6], lot: [12, 36],  pre: 'STP', rak: 'Blok B - Rak Stepnosing', sup: 'PT Surya Keramik Nusantara' },
    'Lem':             { cw: 6,  qty: [1, 3],  lot: [12, 36],  pre: 'LEM', rak: 'Blok A - Rak Lem',        sup: 'CV Mitra Warna Cirebon' },
    'Amplas':          { cw: 8,  qty: [3, 15], lot: [100, 300], pre: 'AMP', rak: 'Blok A - Rak Amplas',    sup: 'CV Mitra Warna Cirebon' },
    'Steker & Saklar': { cw: 9,  qty: [1, 6],  lot: [30, 80],  pre: 'STK', rak: 'Blok D - Rak Saklar',     sup: 'PT Elektrindo Jaya Abadi' },
    'Kloset':          { cw: 1.2, qty: [1, 1], lot: [3, 8],    pre: 'KLO', rak: 'Blok E - Sanitair',       sup: 'CV Sanitari Prima' },
    'Semen & Besi':    { cw: 10, qty: [2, 20], lot: [100, 300], pre: 'SMN', rak: 'Blok F - Material',      sup: 'PT Baja Makmur Cirebon' },
    'Pipa & Kran':     { cw: 6,  qty: [1, 8],  lot: [20, 60],  pre: 'PIP', rak: 'Blok E - Pipa & Kran',    sup: 'CV Sanitari Prima' }
  };

  function buildCatalog() {
    const P = [], cnt = {};
    // o: {jenis, ukuran, motif, satuan, jual, margin, isi, luas, ket, w (bobot), qty, lot}
    const add = (kategori, nama, merk, o) => {
      const k = KAT[kategori]; cnt[kategori] = (cnt[kategori] || 0) + 1;
      const jual = rd(o.jual, o.jual < 20000 ? 500 : 1000), margin = o.margin || 0.18;
      const lot = o.lot || k.lot, hb = rd(jual / (1 + margin), jual < 20000 ? 250 : 500);
      P.push({ id: 'P' + String(P.length + 1).padStart(3, '0'), sku: k.pre + '-' + String(cnt[kategori]).padStart(3, '0'), nama, kategori, merk: merk || '-', jenis: o.jenis || '', ukuran: o.ukuran || '', motif: o.motif || '', satuan: o.satuan, isi_dus: o.isi || 0, luas_dus: o.luas || 0, ket: o.ket || '', harga_beli: hb, harga_jual: jual, stok: 0, min: 0, rak: k.rak, foto: '', aktif: true, _w: o.w || 1, _qty: o.qty || k.qty, _lot: lot });
    };

    /* ---- CAT: jenis -> merk -> ukuran ---- */
    const merkCat = [['Avian', 1.0, 1.0], ['Nippon Paint', 1.12, 0.85], ['Propan', 0.92, 0.7], ['Warna Agung', 0.72, 0.9]];
    const jenisCat = [
      { j: 'Interior', nm: 'Cat Tembok Interior', w: 1, sz: [['5 kg', 150000, 'kaleng'], ['25 kg', 680000, 'pail']], ket: 'Cat tembok dalam ruangan, warna putih. Bisa dicampur warna (tinting) sesuai kebutuhan.' },
      { j: 'Exterior', nm: 'Cat Tembok Exterior', w: 0.7, sz: [['5 kg', 235000, 'kaleng'], ['25 kg', 1040000, 'pail']], ket: 'Cat tembok luar ruangan, tahan cuaca dan jamur. Warna putih.' },
      { j: 'Waterproof', nm: 'Cat Waterproof', w: 0.45, sz: [['4 kg', 210000, 'kaleng'], ['20 kg', 930000, 'pail']], ket: 'Pelapis anti bocor untuk dak beton, kamar mandi, dan dinding rembes.' },
      { j: 'Solvent Base', nm: 'Cat Solvent Base (Cat Minyak)', w: 0.5, sz: [['1 kg', 62000, 'kaleng'], ['4 kg', 225000, 'kaleng']], ket: 'Cat berbasis minyak untuk kayu dan besi, hasil mengkilap (glossy).' }
    ];
    jenisCat.forEach(j => merkCat.forEach(([m, mult, mw]) => j.sz.forEach(([uk, hrg, sat], i) => add('Cat', j.nm + ' ' + m + ' ' + uk, m, { jenis: j.j, ukuran: uk, motif: 'Putih', satuan: sat, jual: hrg * mult, w: j.w * mw * (i ? 0.35 : 1), ket: j.ket, lot: i ? [5, 12] : [12, 30] }))));

    /* ---- THINNER: jenis (PU, HG, A) -> liter ---- */
    [['A', 'Thinner A (Biasa)', 22000, 100000, 'Pengencer cat minyak/besi dan pembersih kuas, penggunaan umum.', 1],
     ['PU', 'Thinner PU', 38000, 175000, 'Pengencer untuk cat PU, pernis, dan pelitur kayu.', 0.6],
     ['HG', 'Thinner HG', 45000, 205000, 'Pengencer untuk cat duco/HG, kualitas lebih jernih dan cepat kering.', 0.5]]
      .forEach(([j, nm, h1, h5, ket, w]) => [['1 Liter', h1, 'botol', 1], ['5 Liter', h5, 'jerigen', 0.3]].forEach(([uk, h, sat, sw]) => add('Thinner', nm + ' ' + uk, '-', { jenis: j, ukuran: uk, satuan: sat, jual: h, w: w * sw, ket })));

    /* ---- KUAS: roll / biasa -> merk -> inci ---- */
    [['Kenmaster', 1.0, 1], ['Eagle', 0.8, 0.7]].forEach(([m, mult, mw]) => {
      [['1"', 4000, 0.8], ['1½"', 6000, 0.9], ['2"', 9000, 1], ['3"', 14000, 0.8], ['4"', 19000, 0.5]].forEach(([uk, h, sw]) => add('Kuas', 'Kuas Cat Biasa ' + m + ' ' + uk, m, { jenis: 'Biasa', ukuran: uk, satuan: 'pcs', jual: h * mult, w: mw * sw, ket: 'Kuas cat bulu halus, gagang kayu.' }));
      [['4"', 14000, 1], ['7"', 24000, 0.8], ['9"', 32000, 0.6]].forEach(([uk, h, sw]) => add('Kuas', 'Kuas Roll Cat ' + m + ' ' + uk, m, { jenis: 'Roll', ukuran: uk, satuan: 'pcs', jual: h * mult, w: mw * sw, ket: 'Roll cat tembok lengkap dengan gagang.' }));
    });

    /* ---- GRANIT: ukuran -> merk + motif (isi per dus) ---- */
    const GR = [['Roman', '60x60', 'Carrara White', 205000, 1], ['Roman', '60x60', 'Dark Grey', 195000, 0.8], ['Roman', '60x60', 'Cream Sand', 190000, 0.7], ['Indogress', '60x60', 'Marmer Statuario', 215000, 0.9], ['Indogress', '60x60', 'Motif Kayu Walnut', 225000, 0.5], ['Indogress', '60x60', 'Abu Polos Doff', 185000, 0.8], ['Arwana', '80x80', 'Statuario Gold', 410000, 0.5], ['Arwana', '80x80', 'Carrara Grey', 395000, 0.5], ['Arwana', '80x80', 'Cream Marfil', 380000, 0.4], ['Roman', '80x80', 'Black Galaxy', 430000, 0.3]];
    GR.forEach(([m, uk, mo, h, w]) => { const isi = uk === '60x60' ? 4 : 3, luas = uk === '60x60' ? 1.44 : 1.92; add('Granit', 'Granit ' + uk + ' ' + m + ' ' + mo, m, { jenis: 'Granit Tile', ukuran: uk + ' cm', motif: mo, satuan: 'dus', isi, luas, jual: h, w, margin: 0.16, ket: 'Granit polished/doff. 1 dus isi ' + isi + ' lembar (±' + String(luas).replace('.', ',') + ' m²).' }); });

    /* ---- KERAMIK ---- */
    const KR = [['Mulia', '40x40', 'Abu Batu Alam', 62000, 1, 6, 0.96, 'Lantai'], ['Mulia', '40x40', 'Cream Polos', 58000, 0.9, 6, 0.96, 'Lantai'], ['Platinum', '40x40', 'Motif Kayu Coklat', 72000, 0.7, 6, 0.96, 'Lantai'], ['Platinum', '40x40', 'Abu Granit Doff', 68000, 0.8, 6, 0.96, 'Lantai'], ['Arwana', '30x30', 'Kamar Mandi Anti Slip Krem', 54000, 0.8, 11, 0.99, 'Kamar Mandi'], ['Arwana', '30x30', 'Kamar Mandi Anti Slip Abu', 54000, 0.7, 11, 0.99, 'Kamar Mandi'], ['Roman', '25x40', 'Dinding Putih Glossy', 78000, 0.9, 10, 1, 'Dinding'], ['Roman', '25x40', 'Dinding Motif Bata Ekspos', 84000, 0.5, 10, 1, 'Dinding'], ['Mulia', '20x25', 'Dinding Dapur Putih', 52000, 0.5, 20, 1, 'Dinding'], ['Platinum', '50x50', 'Putih Polos Mengkilap', 98000, 0.6, 4, 1, 'Lantai']];
    KR.forEach(([m, uk, mo, h, w, isi, luas, jn]) => add('Keramik', 'Keramik ' + jn + ' ' + uk + ' ' + m + ' ' + mo, m, { jenis: jn, ukuran: uk + ' cm', motif: mo, satuan: 'dus', isi, luas, jual: h, w, margin: 0.17, ket: 'Keramik ' + jn.toLowerCase() + '. 1 dus isi ' + isi + ' lembar (±' + String(luas).replace('.', ',') + ' m²).' }));

    /* ---- ROOFING (atap spandek): merk -> ukuran ---- */
    [['Multi Roof', 50000, 1], ['Sakura Roof', 55000, 0.8], ['Kencana Roof', 46000, 0.6]].forEach(([m, pm, mw]) => [2, 3, 4, 6].forEach(pj => { if (pj === 6 && m === 'Kencana Roof') return; add('Roofing', 'Atap Spandek Zincalume 0,30 mm ' + m + ' ' + pj + ' m', m, { jenis: 'Spandek 0,30 mm', ukuran: pj + ' m', satuan: 'lembar', jual: pm * pj, w: mw * (pj === 3 ? 1 : pj === 4 ? 0.8 : pj === 2 ? 0.5 : 0.3), margin: 0.14, ket: 'Atap spandek zincalume tebal 0,30 mm, panjang ' + pj + ' meter, lebar efektif ±76 cm.' }); }));

    /* ---- KABEL: merk -> meter ---- */
    [['Eterna', 1.0, 1], ['Supreme', 0.97, 0.8], ['Kabelindo', 0.9, 0.55]].forEach(([m, mult, mw]) => {
      [['NYM 2x1,5 mm²', '50 m', 360000, 1], ['NYM 2x1,5 mm²', '100 m', 700000, 0.4], ['NYM 2x2,5 mm²', '50 m', 560000, 0.8], ['NYA 1,5 mm² (Tunggal)', '100 m', 330000, 0.7], ['NYA 2,5 mm² (Tunggal)', '100 m', 520000, 0.5]]
        .forEach(([jn, mt, h, sw]) => add('Kabel', 'Kabel ' + jn.split(' ')[0] + ' ' + jn.split(' ')[1] + ' ' + m + ' ' + mt, m, { jenis: jn, ukuran: mt + ' / roll', satuan: 'roll', jual: h * mult, w: mw * sw, margin: 0.12, qty: [1, 2], ket: 'Kabel listrik ' + jn + ', panjang ' + mt + ' per roll. Standar SNI.' }));
    });
    [['NYM 2x1,5 mm²', 8000, 1], ['NYM 2x2,5 mm²', 12500, 0.8], ['NYA 1,5 mm² (Tunggal)', 3600, 0.7]].forEach(([jn, h, sw]) => add('Kabel', 'Kabel ' + jn.split(' ')[0] + ' ' + jn.split(' ')[1] + ' Eterna (Eceran per Meter)', 'Eterna', { jenis: jn, ukuran: '1 m (eceran)', satuan: 'meter', jual: h, w: sw * 1.4, margin: 0.2, qty: [5, 40], lot: [150, 400], ket: 'Dijual eceran per meter, dipotong dari roll.' }));

    /* ---- LAMPU: merk -> watt ---- */
    [['Philips', [[5, 32000], [9, 45000], [13, 70000], [18, 98000]], 1], ['Hannochs', [[5, 21000], [9, 30000], [12, 44000], [15, 56000]], 0.9], ['Panasonic', [[5, 28000], [9, 40000], [13, 62000]], 0.6]]
      .forEach(([m, ws, mw]) => ws.forEach(([wt, h], i) => add('Lampu', 'Lampu LED Bulb ' + m + ' ' + wt + ' Watt', m, { jenis: 'LED Bulb (Putih)', ukuran: wt + ' Watt', satuan: 'pcs', jual: h, w: mw * (wt === 9 || wt === 12 ? 1 : wt === 5 ? 0.9 : 0.5), margin: 0.22, ket: 'Lampu LED hemat energi, cahaya putih 6500K, dudukan E27.' })));
    add('Lampu', 'Lampu LED Tube T8 Philips 18 Watt 120 cm', 'Philips', { jenis: 'LED Tube T8', ukuran: '18 Watt', satuan: 'pcs', jual: 52000, w: 0.6, margin: 0.2, ket: 'Lampu neon LED panjang 120 cm untuk fitting TL T8.' });
    add('Lampu', 'Lampu Downlight LED Hannochs 7 Watt', 'Hannochs', { jenis: 'Downlight LED', ukuran: '7 Watt', satuan: 'pcs', jual: 48000, w: 0.4, margin: 0.22, ket: 'Downlight tanam plafon, cahaya putih.' });

    /* ---- STEPNOSING: ukuran -> motif (isi per dus) ---- */
    [['30x60', 6, 'Dark Grey', 245000, 1], ['30x60', 6, 'Cream Sand', 240000, 0.8], ['30x60', 6, 'Carrara White', 255000, 0.7], ['30x60', 6, 'Motif Kayu Walnut', 265000, 0.4], ['30x120', 3, 'Dark Grey', 270000, 0.5], ['30x120', 3, 'Carrara White', 285000, 0.4], ['30x120', 3, 'Cream Sand', 265000, 0.3]]
      .forEach(([uk, isi, mo, h, w]) => add('Stepnosing', 'Stepnosing Granit ' + uk + ' ' + mo, 'Roman', { jenis: 'Stepnosing', ukuran: uk + ' cm', motif: mo, satuan: 'dus', isi, jual: h, w, margin: 0.17, ket: 'Stepnosing (list ujung anak tangga) bermotif ' + mo + '. 1 dus isi ' + isi + ' pcs.' }));

    /* ---- LEM KOREA & lem lain ---- */
    [['300 gr', 24000, 1], ['650 gr', 45000, 0.9], ['1 kg', 65000, 0.6]].forEach(([uk, h, w]) => add('Lem', 'Lem Korea Kaleng ' + uk, 'Lem Korea', { jenis: 'Lem Korea (Contact Cement)', ukuran: uk, satuan: 'kaleng', jual: h, w, margin: 0.22, ket: 'Lem serbaguna untuk kayu, karet, kulit, dan HPL. Direkatkan setelah setengah kering.' }));
    [['Lem Kayu Fox 300 gr', '300 gr', 'Fox', 'Lem Kayu (Putih)', 19000, 0.8, 'tube'], ['Lem Kayu Fox 1 kg', '1 kg', 'Fox', 'Lem Kayu (Putih)', 52000, 0.5, 'botol']].forEach(([nm, uk, m, jn, h, w, sat]) => add('Lem', nm, m, { jenis: jn, ukuran: uk, satuan: sat, jual: h, w, margin: 0.2, ket: 'Lem kayu putih siap pakai.' }));

    /* ---- AMPLAS: bulat/lembar -> nomor -> isi ---- */
    [80, 120, 150, 240, 400].forEach(n => add('Amplas', 'Amplas Lembar Matador No. ' + n, 'Matador', { jenis: 'Lembar', ukuran: 'No. ' + n, satuan: 'lembar', jual: n >= 240 ? 3500 : 3000, w: n === 120 || n === 150 ? 1 : 0.7, margin: 0.25, qty: [3, 20], ket: 'Amplas kertas tahan air, ukuran 23 x 28 cm, nomor ' + n + (n <= 120 ? ' (kasar)' : n <= 240 ? ' (sedang)' : ' (halus)') + '.' }));
    [80, 120, 240, 400].forEach(n => add('Amplas', 'Amplas Meteran (Roll) Matador No. ' + n, 'Matador', { jenis: 'Meteran', ukuran: 'No. ' + n, satuan: 'meter', jual: n >= 240 ? 16000 : 14000, w: 0.5, margin: 0.25, qty: [1, 5], lot: [30, 100], ket: 'Amplas kain dijual per meter (lebar 91 cm), nomor ' + n + '.' }));
    [80, 120, 240].forEach(n => add('Amplas', 'Amplas Bulat 5" Dongsin No. ' + n + ' (isi 5 pcs)', 'Dongsin', { jenis: 'Bulat (Disc)', ukuran: 'No. ' + n + ' · 5 inci', satuan: 'pak', isi: 5, jual: 28000, w: 0.4, margin: 0.22, qty: [1, 3], lot: [10, 30], ket: 'Amplas bulat 5 inci untuk mesin poles, 1 pak isi 5 pcs.' }));

    /* ---- STEKER, STOP KONTAK, SAKLAR: merk Broco / Panasonic ---- */
    [['Broco', 1.0, 1], ['Panasonic', 1.35, 0.55]].forEach(([m, mult, mw]) => [['Saklar Tunggal', 'Saklar', 13500, 1], ['Saklar Ganda', 'Saklar', 21000, 0.7], ['Saklar Tukar (Tangga)', 'Saklar', 20000, 0.4], ['Stop Kontak 1 Lubang', 'Stop Kontak', 14000, 0.9], ['Stop Kontak 2 Lubang (Arde)', 'Stop Kontak', 24000, 0.8], ['Steker Colok 2 Kaki', 'Steker', 8000, 0.8]]
      .forEach(([nm, jn, h, w]) => add('Steker & Saklar', nm + ' ' + m, m, { jenis: jn, ukuran: '', satuan: 'pcs', jual: h * mult, w: mw * w, margin: 0.25, ket: jn + ' ' + m + ', pemasangan tanam/inbow, warna putih.' })));

    /* ---- KLOSET: duduk (Toto) / jongkok (Volk, Toto) -> warna ---- */
    [['Kloset Duduk Toto Monoblok CW421 Putih', 'Toto', 'Duduk', 'Putih', 2350000, 0.8, 'Kloset duduk monoblok dengan dual flush hemat air.'], ['Kloset Duduk Toto Monoblok CW421 Cream', 'Toto', 'Duduk', 'Cream', 2450000, 0.3, 'Kloset duduk monoblok warna cream, dual flush.'], ['Kloset Duduk Toto Two-Piece Putih', 'Toto', 'Duduk', 'Putih', 1650000, 1, 'Kloset duduk dua bagian (tangki terpisah).'], ['Kloset Jongkok Toto Putih', 'Toto', 'Jongkok', 'Putih', 385000, 0.8, 'Kloset jongkok leher angsa, glasir halus.'], ['Kloset Jongkok Toto Cream', 'Toto', 'Jongkok', 'Cream', 410000, 0.3, 'Kloset jongkok warna cream.'], ['Kloset Jongkok Volk Putih', 'Volk', 'Jongkok', 'Putih', 175000, 1.5, 'Kloset jongkok ekonomis, cocok untuk rumah tinggal.'], ['Kloset Jongkok Volk Cream', 'Volk', 'Jongkok', 'Cream', 185000, 0.6, 'Kloset jongkok ekonomis warna cream.']]
      .forEach(([nm, m, jn, wr, h, w, ket]) => add('Kloset', nm, m, { jenis: jn, ukuran: '', motif: wr, satuan: 'unit', jual: h, w, margin: 0.14, ket }));

    /* ---- TAMBAHAN: semen, besi, paku, pipa PVC, kran ---- */
    [['Semen Tiga Roda 50 kg', 'Tiga Roda', 69000, 1, 'sak'], ['Semen Gresik 50 kg', 'Gresik', 66000, 0.9, 'sak'], ['Semen Putih TR 5 kg', 'Tiga Roda', 24000, 0.3, 'sak']].forEach(([nm, m, h, w, sat]) => add('Semen & Besi', nm, m, { jenis: 'Semen', ukuran: nm.match(/\d+ kg/)[0], satuan: sat, jual: h, w, margin: 0.1, ket: 'Semen portland untuk pondasi, plester, dan acian.' }));
    [['Besi Beton Polos 8 mm SNI (12 m)', '8 mm', 58000, 0.8], ['Besi Beton Ulir 10 mm SNI (12 m)', '10 mm', 86000, 0.7]].forEach(([nm, uk, h, w]) => add('Semen & Besi', nm, 'Krakatau', { jenis: 'Besi Beton', ukuran: uk, satuan: 'batang', jual: h, w, margin: 0.1, qty: [5, 30], ket: 'Besi beton standar SNI panjang 12 meter.' }));
    add('Semen & Besi', 'Paku Biasa 5 cm (per kg)', '-', { jenis: 'Paku', ukuran: '5 cm', satuan: 'kg', jual: 22000, w: 0.6, margin: 0.2, qty: [1, 5], ket: 'Paku kayu 5 cm dijual per kilogram.' });
    [['Pipa PVC AW 1/2" Rucika 4 m', '1/2"', 25000, 0.8], ['Pipa PVC AW 3/4" Rucika 4 m', '3/4"', 38000, 1], ['Pipa PVC AW 3" Rucika 4 m', '3"', 135000, 0.6], ['Pipa PVC AW 4" Rucika 4 m', '4"', 215000, 0.5]].forEach(([nm, uk, h, w]) => add('Pipa & Kran', nm, 'Rucika', { jenis: 'Pipa PVC AW', ukuran: uk + ' · 4 m', satuan: 'batang', jual: h, w, margin: 0.14, ket: 'Pipa PVC tipe AW untuk air bersih/air kotor, panjang 4 meter.' }));
    [['Kran Air Tembok 1/2" Onda', 28000, 1], ['Kran Taman 1/2" Onda', 45000, 0.6]].forEach(([nm, h, w]) => add('Pipa & Kran', nm, 'Onda', { jenis: 'Kran', ukuran: '1/2"', satuan: 'pcs', jual: h, w, margin: 0.25, qty: [1, 3], ket: 'Kran air bahan kuningan/chrome.' }));
    return P;
  }

  const SUPPLIERS = ['CV Mitra Warna Cirebon', 'PT Surya Keramik Nusantara', 'PT Baja Makmur Cirebon', 'PT Elektrindo Jaya Abadi', 'CV Sanitari Prima'];
  const PELANGGAN = ['Pak Slamet', 'Bu Rina', 'Mandor Hadi', 'CV Cirebon Jaya Konstruksi', 'Pak Dedi', 'Bu Nunung', 'Toko Maju Jaya', 'Pak Haji Karim', 'Mandor Eman', 'Bu Yati'];
  const WILAYAH = ['Plered', 'Weru', 'Sumber', 'Kedawung', 'Harjamukti', 'Kejaksan', 'Talun', 'Klangenan', 'Arjawinangun', 'Pabuaran'];

  function simulate(P, rnd, now) {
    const tx = [], masuk = [], koreksi = [];
    const SM = [1, 0.95, 1, 1.05, 1, 0.95, 1, 1.05, 1.05, 1.1, 1.1, 1.15]; // musiman per bulan
    // stok awal & minimum
    P.forEach(p => { const lot = p._lot; p.min = Math.max(2, Math.round(lot[0] * 0.4)); p.stok = Math.round(lot[0] + rnd() * (lot[1] - lot[0]) * 1.5); });
    // bobot pemilihan barang: bobot kategori x bobot barang (dinormalisasi per kategori)
    const sumW = {}; P.forEach(p => { sumW[p.kategori] = (sumW[p.kategori] || 0) + p._w; });
    const cum = []; let tot = 0; P.forEach(p => { tot += KAT[p.kategori].cw * p._w / sumW[p.kategori]; cum.push(tot); });
    const pick = () => { const r = rnd() * tot; let lo = 0, hi = cum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < r) lo = m + 1; else hi = m; } return P[lo]; };
    const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const todayStart = SRB.startOfDay(now), DAYS = 640, start = SRB.addDays(todayStart, -DAYS);
    // Beberapa barang laris sengaja tidak direstok 3 minggu terakhir, supaya peringatan "stok menipis/habis" muncul secara alami
    const telat = new Set(P.map((p, i) => [i, KAT[p.kategori].cw * p._w / sumW[p.kategori]]).sort((a, b) => b[1] - a[1]).slice(0, 9).map(x => P[x[0]].id));
    const sj = (t, i) => { const x = new Date(t); return 'SJ-' + String(x.getFullYear()).slice(2) + SRB.p2(x.getMonth() + 1) + SRB.p2(x.getDate()) + '-' + String(i).padStart(2, '0'); };
    let masukSeq = 0;
    for (let day = start; day <= todayStart; day = SRB.addDays(day, 1)) {
      const dt = new Date(day), dow = dt.getDay(), isToday = day === todayStart;
      const trend = 1 + ((day - start) / (DAYS * 864e5)) * 0.25;
      let n = Math.round((6 + rnd() * 5) * (dow === 0 ? 0.5 : dow === 6 ? 1.15 : 1) * SM[dt.getMonth()] * trend);
      const times = [];
      for (let i = 0; i < n; i++) { const t = day + (7.5 + rnd() * 9.5) * 36e5; if (!isToday || t < now - 6e4) times.push(Math.round(t)); }
      times.sort((a, b) => a - b);
      let seq = 0;
      for (const t of times) {
        const nl = rnd() < 0.45 ? 1 : rnd() < 0.55 ? 2 : rnd() < 0.7 ? 3 : 4, items = [], used = new Set();
        for (let i = 0; i < nl; i++) {
          const p = pick(); if (used.has(p.id) || p.stok <= 0) continue; used.add(p.id);
          let q = ri(p._qty[0], p._qty[1]); q = Math.min(q, p.stok); if (q <= 0) continue;
          p.stok -= q; items.push([p.id, q, p.harga_jual, p.harga_beli]);
        }
        if (!items.length) continue;
        const sub = items.reduce((a, l) => a + l[1] * l[2], 0);
        const diskon = sub > 300000 && rnd() < 0.08 ? Math.floor(sub * (0.02 + rnd() * 0.03) / 1000) * 1000 : 0;
        const kirim = sub > 500000 && rnd() < 0.25, ongkir = kirim ? [25000, 50000, 100000][ri(0, 2)] : 0;
        const total = sub - diskon + ongkir, r = rnd();
        const metode = total > 3000000 ? (r < 0.6 ? 'B' : r < 0.8 ? 'T' : 'Q') : (r < 0.62 ? 'T' : r < 0.82 ? 'B' : 'Q');
        let bayar = total, ref = '';
        if (metode === 'T') { const st = [1000, 5000, 10000, 50000, 100000][ri(0, 4)]; bayar = Math.ceil(total / st) * st; } else ref = (metode === 'B' ? 'TRF-' : 'QR-') + ri(1000, 9999);
        seq++;
        const dd = new Date(t);
        tx.push({ no: 'SRB-' + String(dd.getFullYear()).slice(2) + SRB.p2(dd.getMonth() + 1) + SRB.p2(dd.getDate()) + '-' + String(seq).padStart(4, '0'), t, kasir: rnd() < 0.85 ? 'kasir' : 'admin', pelanggan: rnd() < 0.72 ? 'Umum' : PELANGGAN[ri(0, PELANGGAN.length - 1)], metode, bayar, ref, diskon, ongkir, alamat: kirim ? 'Kec. ' + WILAYAH[ri(0, WILAYAH.length - 1)] + ', Cirebon' : '', total, items });
      }
      // Restock manual keesokan paginya (sebelum toko buka) untuk barang yang menipis
      if (!isToday) {
        let k = 0;
        P.forEach(p => { if (p.stok <= p.min && !(telat.has(p.id) && day > SRB.addDays(todayStart, -21))) { const q = Math.round(p._lot[0] + rnd() * (p._lot[1] - p._lot[0]) * 1.5), t = SRB.addDays(day, 1) + (6.5 + rnd() * 0.3) * 36e5; p.stok += q; masuk.push({ id: 'M' + (++masukSeq).toString(36), t: Math.round(t), pid: p.id, qty: q, hb: p.harga_beli, supplier: KAT[p.kategori].sup, sj: sj(t, ++k), cat: '', by: 'admin' }); } });
      }
    }
    // Satu contoh koreksi stok (opname): barang pecah
    const pecah = P.find(p => p.kategori === 'Keramik' && p.stok > 6);
    if (pecah) { pecah.stok -= 3; koreksi.push({ id: 'K1', t: SRB.addDays(todayStart, -2) + 16 * 36e5, pid: pecah.id, delta: -3, alasan: 'Pecah saat bongkar muat', by: 'admin' }); }
    return { tx, masuk, koreksi };
  }

  SRB.defaultSettings = () => ({
    toko: { nama: 'TB SRB', subjudul: 'Material Bangunan dan Kelistrikan', alamat: 'Jl. Tuparev No. 128, Cirebon, Jawa Barat', telp: '0231-555-0128', gudang: 'Gudang Utama - Cirebon' },
    nota: { ukuran: '80', footer: 'Terima kasih sudah berbelanja di TB SRB. Barang yang sudah dibeli tidak dapat dikembalikan.', autoCetak: false },
    ongkir: [{ label: 'Ambil sendiri (tanpa ongkir)', tarif: 0 }, { label: 'Radius 0 – 5 km', tarif: 25000 }, { label: 'Radius 5 – 10 km', tarif: 50000 }, { label: 'Radius 10 – 20 km', tarif: 100000 }, { label: 'Radius > 20 km (isi manual)', tarif: 0 }],
    bank: { nama: 'BCA', rek: '1234567890', an: 'TB SRB' }
  });
  SRB.defaultUsers = () => [
    { username: 'admin', nama: 'JAMBRONG', role: 'owner', hash: SRB.hash('admin123') },
    { username: 'kasir', nama: 'Kasir Pagi (TB-01)', role: 'kasir', hash: SRB.hash('kasir123') }
  ];

  /* Dipanggil otomatis saat data belum ada. mode 'bersih' = benar-benar kosong (tanpa barang & riwayat); selain itu = data contoh fiktif. */
  SRB.seed = function (mode) {
    if (mode === 'bersih') return { v: 3, demo: false, products: [], suppliers: [], tx: [], masuk: [], koreksi: [], shift: [], users: SRB.defaultUsers(), settings: SRB.defaultSettings() };
    const rnd = rng(20260101), P = buildCatalog(), now = Date.now();
    let tx = [], masuk = [], koreksi = [];
    if (mode === 'kosong') P.forEach(p => { p.stok = 0; p.min = Math.max(2, Math.round(p._lot[0] * 0.4)); });
    else ({ tx, masuk, koreksi } = simulate(P, rnd, now));
    P.forEach(p => { delete p._w; delete p._qty; delete p._lot; });
    return { v: 1, demo: true, products: P, suppliers: SUPPLIERS.slice(), tx, masuk, koreksi, users: SRB.defaultUsers(), settings: SRB.defaultSettings() };
  };
})(window);

/* TB SRB: stock, cash and transaction ledger operations. */
(function (S, w) {
  'use strict';
  const clone = x => JSON.parse(JSON.stringify(x));
  const id = prefix => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2,9);
  const user = owner => { const s = S.session(); if (!s) throw new Error('Login dahulu'); if (owner && s.role !== 'owner') throw new Error('Hanya owner yang boleh melakukan tindakan ini'); return s; };
  let writer = true, lockReason = '', release;
  S.writerState = () => ({allowed:writer, reason:lockReason});
  S.assertWritable = () => { if (!writer) throw new Error(lockReason); };
  const signal = () => w.dispatchEvent(new Event('srb:writer'));
  // One writable tab per origin/profile on browsers supporting Web Locks.
  if (!w.SRB_SERVER_MODE && w.navigator && w.navigator.locks) {
    writer = false; lockReason = 'Tab ini hanya untuk melihat. Tutup tab TB SRB lainnya agar tab ini bisa menyimpan.';
    const acquire = () => w.navigator.locks.request('tbsrb.writer', async () => {
      S.db.reload(); writer = true; signal(); w.dispatchEvent(new Event('srb:update'));
      await new Promise(resolve => { release = resolve; });
      writer = false;
    }).catch(() => { writer = false; lockReason = 'Kunci penyimpanan tidak tersedia. Buka ulang website di browser terbaru.'; signal(); });
    acquire();
    w.addEventListener('pagehide', () => { writer = false; if (release) release(); });
    w.addEventListener('pageshow', e => { if (e.persisted) acquire(); });
  }
  S.metodeLabel = m => ({T:'Tunai',B:'Transfer',Q:'QRIS',BON:'BON / Piutang'})[m] || m;
  S.paymentDescription = tx => tx.batal ? 'NOTA BATAL' : tx.metode === 'BON' ? 'BON · ' + S.bonStatus(tx) : !tx.lunas ? (tx.metode === 'T' ? 'BELUM LUNAS · Dibayar tunai nanti' : 'BELUM LUNAS · Dana belum dikonfirmasi') : tx.metode === 'T' ? 'LUNAS · Pembayaran tunai' : 'LUNAS · Dikonfirmasi kasir ' + ((tx.lunasInfo || {}).by || tx.kasir) + ' pada ' + S.fmtDT((tx.lunasInfo || {}).t || tx.t) + '. Bukan verifikasi bank otomatis.';
  S.matchesStatus = (x, status) => !status || ({paid:!x.batal && x.lunas, pending:!x.batal && x.metode !== 'BON' && !x.lunas, bon:!x.batal && x.metode === 'BON', void:!!x.batal, return:S.db.get().returns.some(r=>r.no===x.no)})[status];
  S.recordChanges = (old, next) => {
    if (!old) return;
    const changes = [], fields = ['nama','sku','harga_beli','harga_jual','stok','satuan','isi_dus','aktif'];
    const map = new Map(old.products.map(p=>[p.id,p]));
    next.products.forEach(p => { const b = map.get(p.id); if (!b) changes.push({jenis:'Barang ditambahkan',ref:p.sku,after:{nama:p.nama,stok:p.stok,harga_jual:p.harga_jual}}); else { const before={},after={}; fields.forEach(k=>{if (b[k]!==p[k]) {before[k]=b[k]===undefined?null:b[k];after[k]=p[k]===undefined?null:p[k];}}); if(Object.keys(after).length) changes.push({jenis:'Barang diubah',ref:p.sku,before,after}); map.delete(p.id); } });
    map.forEach(p=>changes.push({jenis:'Barang dihapus',ref:p.sku,before:{nama:p.nama,stok:p.stok}}));
    for (const [key,label,ref] of [['tx','Nota','no'],['masuk','Stok masuk','id'],['koreksi','Koreksi stok','id'],['cash','Kas','id'],['returns','Retur','id'],['shift','Tutup kasir','id'],['openShifts','Buka kasir','id']]) {
      const prev = new Map((old[key]||[]).map(x=>[x[ref],x]));
      (next[key]||[]).forEach(x=>{const b=prev.get(x[ref]);if(!b)changes.push({jenis:label+' dibuat',ref:x[ref]});else if(JSON.stringify(b)!==JSON.stringify(x))changes.push({jenis:label+' diperbarui',ref:x[ref]});});
    }
    if(JSON.stringify(old.settings)!==JSON.stringify(next.settings))changes.push({jenis:'Pengaturan diubah',ref:'Toko'});
    if(JSON.stringify(old.users)!==JSON.stringify(next.users))changes.push({jenis:'Akun diperbarui',ref:'Akun pengguna'});
    if(changes.length) next.audit.push({id:id('A'),t:Date.now(),by:(S.session()||{}).username||'',changes});
  };
  // Restore extended operational data only after checking records and references.
  const validate = S.validateDB;
  S.validateDB = o => {
    const base = validate(o); if(base) return base;
    for(const k of ['cash','returns','openShifts','audit']) if(o[k]!==undefined&&!Array.isArray(o[k]))return 'Bagian '+k+' tidak valid';
    for(const k of ['cash','returns','openShifts','audit']) {const ids=new Set();for(const x of o[k]||[]){if(!x||typeof x.id!=='string'||ids.has(x.id))return 'ID ganda / rusak pada '+k;ids.add(x.id);}}
    const users=new Set(o.users.map(u=>u.username)), products=new Map(o.products.map(p=>[p.id,p]));
    const validTime=t=>Number.isSafeInteger(t)&&t>=0;
    const validQty=(n,unit)=>Number.isFinite(n)&&n>0&&Math.abs(n*100-Math.round(n*100))<0.00001&&(['meter','kg','liter'].includes(String(unit).toLowerCase())||Number.isInteger(n));
    for(const c of o.cash||[])if(!Number.isSafeInteger(c.amount)||c.amount<=0||!['in','out','refund'].includes(c.type)||!['T','B','Q'].includes(c.method)||!validTime(c.t)||!users.has(c.by)||typeof c.note!=='string'||!c.note.trim()||(c.method!=='T'&&(typeof c.ref!=='string'||c.ref.trim().length<4)))return 'Riwayat kas rusak';
    const noteMap=new Map(o.tx.map(x=>[x.no,x])), used=new Map();
    const refunded=new Map();
    for(const r of o.returns||[]) {
      const tx=noteMap.get(r.no);
      if(!tx||tx.metode==='BON'||tx.batal||tx.lunas===false||!validTime(r.t)||r.t<tx.t||!Number.isSafeInteger(r.amount)||r.amount<=0||!Number.isFinite(r.cost)||r.cost<0||!Array.isArray(r.lines)||!r.lines.length||!users.has(r.by)||typeof r.reason!=='string'||r.reason.trim().length<3||!['T','B','Q'].includes(r.method)||(r.method!=='T'&&(typeof r.ref!=='string'||r.ref.trim().length<4)))return 'Riwayat retur rusak';
      const indexes=new Set();let cost=0;
      for(const l of r.lines){const line=l&&tx.items[l.index],p=line&&products.get(line[0]);if(!l||!Number.isInteger(l.index)||indexes.has(l.index)||!p||!validQty(l.qty,line[5]||p.satuan)||!['good','damaged'].includes(l.condition))return 'Barang retur tidak valid';indexes.add(l.index);const key=r.no+':'+l.index;used.set(key,(used.get(key)||0)+l.qty);if(used.get(key)>line[1]+0.00001)return 'Jumlah retur melebihi penjualan';cost+=l.qty*line[3];}
      if(Math.abs(cost-r.cost)>0.00001)return 'Harga pokok retur tidak sesuai rincian';
      refunded.set(r.no,(refunded.get(r.no)||0)+r.amount);if(refunded.get(r.no)>tx.total-tx.ongkir)return 'Dana retur melebihi penjualan barang';
      const cash=(o.cash||[]).filter(c=>c.returnId===r.id);if(cash.length!==1||cash[0].type!=='refund'||cash[0].amount!==r.amount||cash[0].method!==r.method||cash[0].by!==r.by||cash[0].t!==r.t)return 'Catatan kas refund tidak sesuai retur';
    }
    const returnIds=new Set((o.returns||[]).map(r=>r.id));
    if((o.cash||[]).some(c=>c.type==='refund'&&!returnIds.has(c.returnId)))return 'Referensi kas refund tidak ditemukan';
    const open=new Map(), activeUsers=new Set();
    for(const a of o.openShifts||[]){if(!Number.isSafeInteger(a.awal)||a.awal<0||!validTime(a.from)||!validTime(a.openedAt)||a.from>a.openedAt||!users.has(a.username)||(a.closedAt!==undefined&&(!validTime(a.closedAt)||a.closedAt<a.openedAt)))return 'Data buka kasir rusak';if(!a.closedAt){if(activeUsers.has(a.username))return 'Kasir memiliki lebih dari satu shift aktif';activeUsers.add(a.username);}open.set(a.id,a);}
    const linked=(x,by)=>x.shiftId===undefined||(open.has(x.shiftId)&&open.get(x.shiftId).username===by);
    for(const x of o.tx){if(!linked(x,x.kasir)||(x.lunasInfo&&!linked(x.lunasInfo,x.lunasInfo.by))||(x.metode==='BON'&&x.bon.payments.some(p=>!linked(p,p.by))))return 'Referensi shift pembayaran tidak valid';}
    if((o.cash||[]).some(c=>!linked(c,c.by))||(o.shift||[]).some(s=>!linked(s,s.kasir)))return 'Referensi shift kas tidak valid';
    for(const a of o.audit||[])if(!validTime(a.t)||!Array.isArray(a.changes)||!a.changes.every(c=>c&&typeof c.jenis==='string'&&typeof c.ref==='string')||typeof a.by!=='string'||(a.by&&!users.has(a.by)))return 'Riwayat perubahan rusak';
    return null;
  };
  S.activeShift = username => S.db.get().openShifts.find(x=>x.username===(username||(S.session()||{}).username)&&!x.closedAt);
  const oldState = S.shiftState;
  S.shiftState = username => {
    const st=oldState(username), active=S.activeShift(username);
    st.awal=active?active.awal:null;
    const range=S.shiftWindow(username),cash=S.db.get().cash.filter(c=>c.by===username&&S.inShift(c,range));
    st.kasMasuk=cash.filter(c=>c.method==='T'&&c.type==='in').reduce((n,c)=>n+c.amount,0);
    st.kasKeluar=cash.filter(c=>c.method==='T'&&c.type!=='in').reduce((n,c)=>n+c.amount,0);
    st.penjualanTunai=st.tunai;
    st.tunai+=st.kasMasuk-st.kasKeluar;
    return st;
  };
  S.openShift = awal => {
    const s=user(false), db=S.db.get();if(S.activeShift(s.username))throw new Error('Kasir sudah dibuka; modal awal dikunci sampai tutup kasir');
    awal=S.moneyValue(awal);if(!Number.isSafeInteger(awal)||awal<0)throw new Error('Modal awal tidak valid');
    const r={id:id('O'),username:s.username,awal,openedAt:Date.now(),from:S.shiftState(s.username).from};db.openShifts.push(r);S.db.save();return r;
  };
  const close=S.closeShift;
  S.closeShift = o => { const s=user(false), a=S.activeShift(s.username);if(!a)throw new Error('Buka kasir dan catat modal awal terlebih dahulu');const r=close(Object.assign({},o,{awal:a.awal}));return r; };
  // Wrapper below turns each business operation into one persistence step.
  S.addCash = o => {
    const s=user(false), amount=S.moneyValue(o.amount), note=String(o.note||'').trim();
    if(!S.activeShift(s.username))throw new Error('Buka kasir dahulu di menu Buka / Tutup Kasir');
    if(!Number.isSafeInteger(amount)||amount<=0)throw new Error('Nominal harus lebih dari Rp 0');
    if(!['in','out'].includes(o.type)||!['T','B','Q'].includes(o.method))throw new Error('Jenis / metode kas tidak valid');
    if(o.type==='in')user(true);
    if(note.length<3)throw new Error('Keterangan wajib diisi, minimal 3 huruf');
    if(o.method!=='T'&&String(o.ref||'').trim().length<4)throw new Error('Isi referensi transfer / QRIS minimal 4 karakter');
    if(o.method==='T'&&o.type==='out'&&amount>S.activeShift(s.username).awal+S.shiftState(s.username).tunai)throw new Error('Saldo uang tunai laci tidak cukup');
    const c={id:id('C'),t:Date.now(),by:s.username,shiftId:S.activeShift(s.username).id,type:o.type,amount,method:o.method,note,ref:String(o.ref||'').trim()};S.db.get().cash.push(c);S.db.save();return c;
  };
  S.returnedQty = (no,index) => S.db.get().returns.filter(r=>r.no===no).reduce((n,r)=>n+r.lines.filter(l=>l.index===index).reduce((a,l)=>a+l.qty,0),0);
  S.returnQuote = (no,lines) => {
    const tx=S.db.get().tx.find(x=>x.no===no);if(!tx||tx.batal||!tx.lunas||tx.metode==='BON')throw new Error('Retur hanya untuk nota lunas non-BON yang belum dibatalkan');
    const seen=new Set();let amount=0,cost=0;
    if(!lines.length)throw new Error('Isi jumlah barang yang dikembalikan');
    const subtotal=tx.items.reduce((n,l)=>n+Math.round(l[1]*l[2]),0), ratio=(subtotal-tx.diskon)/subtotal;
    for(const l of lines){if(!Number.isInteger(l.index)||seen.has(l.index))throw new Error('Baris retur ganda / tidak valid');seen.add(l.index);const line=tx.items[l.index],p=line&&S.P(line[0]);if(!p)throw new Error('Barang retur tidak ditemukan');if(!Number.isFinite(l.qty)||l.qty<=0||Math.abs(S.round2(l.qty)-l.qty)>0.00001||(!S.isDecimalUnit(p)&&!Number.isInteger(l.qty)))throw new Error('Jumlah retur tidak valid');const prev=S.returnedQty(no,l.index);if(prev+l.qty>line[1]+0.00001)throw new Error('Jumlah retur melebihi sisa pada nota');if(!['good','damaged'].includes(l.condition))throw new Error('Pilih kondisi barang');
      // Incremental cumulative rounding avoids excess refunds from repeated partial returns.
      amount+=Math.round((prev+l.qty)*line[2]*ratio)-Math.round(prev*line[2]*ratio);cost+=l.qty*line[3];}
    const paidBack=S.db.get().returns.filter(r=>r.no===no).reduce((n,r)=>n+r.amount,0);amount=Math.min(amount,tx.total-tx.ongkir-paidBack);if(amount<=0)throw new Error('Tidak ada nilai barang yang dapat dikembalikan');return {amount,cost};
  };
  S.returnItems = o => {
    const s=user(true), quote=S.returnQuote(o.no,o.lines), tx=S.db.get().tx.find(x=>x.no===o.no), db=S.db.get(), reason=String(o.reason||'').trim();
    if(reason.length<3)throw new Error('Alasan retur wajib diisi');
    if(!['T','B','Q'].includes(o.method))throw new Error('Metode pengembalian tidak valid');
    if(o.method!=='T'&&String(o.ref||'').trim().length<4)throw new Error('Referensi pengembalian dana wajib diisi');
    if(o.method==='T'&&(!S.activeShift(s.username)||quote.amount>S.activeShift(s.username).awal+S.shiftState(s.username).tunai))throw new Error('Buka kasir dengan saldo tunai yang cukup untuk pengembalian');
    const r={id:id('R'),no:o.no,t:Date.now(),by:s.username,lines:clone(o.lines),amount:quote.amount,cost:quote.cost,reason,method:o.method,ref:String(o.ref||'').trim()};
    o.lines.forEach(l=>{if(l.condition!=='good')return;const line=tx.items[l.index],p=S.P(line[0]);p.harga_beli=Math.round((p.stok*p.harga_beli+l.qty*line[3])/(p.stok+l.qty));p.stok=S.round2(p.stok+l.qty);db.koreksi.push({id:id('K'),t:r.t,pid:p.id,delta:l.qty,alasan:'Retur '+r.id+' / '+o.no+': '+reason,by:s.username});});
    const cash={id:id('C'),t:r.t,by:s.username,type:'refund',amount:r.amount,method:o.method,note:'Pengembalian dana '+r.id+' / '+o.no,ref:r.ref,returnId:r.id},active=S.activeShift(s.username);if(active)cash.shiftId=active.id;
    db.returns.push(r);db.cash.push(cash);S.db.save();return r;
  };
  S.returnTotals = (from,to) => S.db.get().returns.filter(r=>r.t>=from&&r.t<to).reduce((a,r)=>{a.amount+=r.amount;a.cost+=r.cost;return a;},{amount:0,cost:0});
  const rawSave=S.db.save;
  let inside=false;
  S.db.save = function(){ if(!inside)return rawSave(); };
  const atom = (name,owner) => {const fn=S[name];S[name]=function(...args){user(owner);S.assertWritable();if(inside)return fn(...args);S.db.get();inside=true;try{const out=fn(...args);if(name==='closeShift'){const a=S.activeShift();if(a)a.closedAt=out.to;}inside=false;rawSave();return out;}catch(e){inside=false;S.db.reload();S.db.get();throw e;}};};
  for(const n of ['checkout','confirmPayment','receiveBon','closeShift','openShift','addCash','addStockIn'])if(S[n])atom(n,false);
  for(const n of ['approveStockIn','adjustStock','voidTx','voidStockIn','addProducts','deleteProduct','returnItems','addUser','setUserActive'])if(S[n])atom(n,true);
  const voidIn=S.voidStockIn;
  S.voidStockIn=(id,reason)=>{const m=S.db.get().masuk.find(x=>x.id===id),p=m&&S.P(m.pid);if(m&&p&&!m.pending&&m.hb!==p.harga_beli)throw new Error('Harga pokok telah dihitung rata-rata. Gunakan Koreksi stok dan periksa harga pokok agar pembatalan tidak mengubah nilai persediaan secara keliru.');return voidIn(id,reason);};
  const voidTx=S.voidTx;
  S.voidTx=(no,reason)=>{const tx=S.db.get().tx.find(x=>x.no===no);if(tx&&(tx.lunas||S.db.get().returns.some(r=>r.no===no)||(tx.metode==='BON'&&S.bonPaid(tx)>0)))throw new Error('Nota sudah menerima pembayaran. Gunakan Retur barang di Kas & Retur; BON berbayar perlu penyelesaian pengembalian khusus.');return voidTx(no,reason);};
})(window.SRB, window);

const S=window.SRB;S.toast=()=>{};S.session=()=>actor;S.isOwner=()=>actor?.role==='owner';
S.db.get();return S;
}
