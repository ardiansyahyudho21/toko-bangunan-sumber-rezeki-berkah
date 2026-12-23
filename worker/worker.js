var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
import { pgDatabase } from "./pg.js";

// server/clock.mjs
function jakartaDate(NativeDate = globalThis.Date) {
  const offset = 7 * 60 * 60 * 1e3;
  class ShopDate extends NativeDate {
    static {
      __name(this, "ShopDate");
    }
    constructor(...args) {
      if (args.length === 0) super(NativeDate.now());
      else if (args.length === 1) super(args[0]);
      else super(NativeDate.UTC(...args) - offset);
    }
    static now() {
      return NativeDate.now();
    }
  }
  for (const field of ["FullYear", "Month", "Date", "Day", "Hours", "Minutes", "Seconds", "Milliseconds"]) {
    ShopDate.prototype["get" + field] = function() {
      return new NativeDate(this.getTime() + offset)["getUTC" + field]();
    };
  }
  ShopDate.prototype.getTimezoneOffset = () => -420;
  for (const field of ["FullYear", "Month", "Date", "Hours", "Minutes", "Seconds", "Milliseconds"]) {
    ShopDate.prototype["set" + field] = function(...args) {
      const shifted = new NativeDate(this.getTime() + offset);
      shifted["setUTC" + field](...args);
      return this.setTime(shifted.getTime() - offset);
    };
  }
  return ShopDate;
}
__name(jakartaDate, "jakartaDate");

// server/engine.mjs
function createEngine(initial, actor) {
  const Date2 = jakartaDate();
  const values = { "tbsrb.db.v1": JSON.stringify(initial), "tbsrb.session.v1": JSON.stringify(actor) };
  const localStorage = { getItem: /* @__PURE__ */ __name((k) => values[k] ?? null, "getItem"), setItem: /* @__PURE__ */ __name((k, v) => values[k] = String(v), "setItem"), removeItem: /* @__PURE__ */ __name((k) => delete values[k], "removeItem") };
  const document = { addEventListener() {
  }, documentElement: { addEventListener() {
  } }, contains() {
    return true;
  } };
  const navigator = {}, location = {}, Event = class {
    static {
      __name(this, "Event");
    }
    constructor(type) {
      this.type = type;
    }
  };
  const window = { document, navigator, location, addEventListener() {
  }, dispatchEvent() {
  }, matchMedia: /* @__PURE__ */ __name(() => ({ matches: false }), "matchMedia") };
  (function(w, d) {
    "use strict";
    const SRB = w.SRB = {};
    const DB_KEY = "tbsrb.db.v1";
    const SESSION_KEY = "tbsrb.session.v1";
    const BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    const BLN_PANJANG = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
    const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
    const p2 = /* @__PURE__ */ __name((n) => String(n).padStart(2, "0"), "p2");
    SRB.BLN = BLN;
    SRB.BLN_PANJANG = BLN_PANJANG;
    SRB.HARI = HARI;
    SRB.p2 = p2;
    SRB.rp = (n) => (n < 0 ? "-" : "") + "Rp " + Math.abs(Math.round(n || 0)).toLocaleString("id-ID");
    SRB.moneyValue = (value) => {
      const raw = String(value == null ? "" : value).trim().replace(/^Rp\s*/i, "");
      if (!raw) return 0;
      if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(raw)) return NaN;
      const n = Number(raw.replace(/\./g, ""));
      return Number.isSafeInteger(n) ? n : NaN;
    };
    SRB.moneyText = (value) => Number.isSafeInteger(value) && value >= 0 ? value.toLocaleString("id-ID") : "";
    let fieldErrorId = 0;
    SRB.fieldError = (input2, message) => {
      if (!input2) return;
      if (!input2._errorEl) {
        const el = d.createElement("small");
        el.className = "field-error";
        el.id = "field-error-" + ++fieldErrorId;
        el.setAttribute("aria-live", "polite");
        el.hidden = true;
        input2.insertAdjacentElement("afterend", el);
        input2._errorEl = el;
        input2.setAttribute("aria-describedby", ((input2.getAttribute("aria-describedby") || "") + " " + el.id).trim());
      }
      input2._errorEl.textContent = message || "";
      input2._errorEl.hidden = !message;
      input2.setAttribute("aria-invalid", message ? "true" : "false");
      input2.setCustomValidity(message || "");
    };
    SRB.formatMoneyInput = (input2) => {
      const raw = input2.value, pos = input2.selectionStart, plain = raw.trim().replace(/^Rp\s*/i, "");
      let error = "", n = 0;
      if (plain && !/^[\d.]+$/.test(plain)) error = "Gunakan rupiah bulat, tanpa minus atau desimal. Contoh: 125.000.";
      else if (plain) {
        n = Number(plain.replace(/\./g, ""));
        if (!Number.isSafeInteger(n)) error = "Nominal terlalu besar. Periksa kembali jumlah uang.";
      }
      if (!error) {
        const formatted = plain ? SRB.moneyText(n) : "";
        if (formatted !== raw) {
          const digitsRight = pos == null ? 0 : (raw.slice(pos).match(/\d/g) || []).length;
          input2.value = formatted;
          if (d.activeElement === input2 && pos != null) {
            let caret = formatted.length, remaining = digitsRight;
            while (caret > 0 && remaining > 0) {
              caret--;
              if (/\d/.test(formatted[caret])) remaining--;
            }
            input2.setSelectionRange(caret, caret);
          }
        }
        if (plain && input2.min !== "" && Number.isFinite(Number(input2.min)) && n < Number(input2.min)) error = "Nominal minimal " + SRB.rp(Number(input2.min)) + ".";
        if (plain && input2.max !== "" && Number.isFinite(Number(input2.max)) && n > Number(input2.max)) error = "Nominal maksimal " + SRB.rp(Number(input2.max)) + ".";
      }
      SRB.fieldError(input2, error);
      return !error;
    };
    SRB.moneyField = (input2) => {
      if (!input2 || input2._moneyReady) return;
      input2._moneyReady = true;
      input2.dataset.money = "true";
      input2.type = "text";
      input2.inputMode = "numeric";
      input2.autocomplete = "off";
      input2.addEventListener("input", () => {
        if (!input2._composing) SRB.formatMoneyInput(input2);
      });
      input2.addEventListener("compositionstart", () => {
        input2._composing = true;
      });
      input2.addEventListener("compositionend", () => {
        input2._composing = false;
        SRB.formatMoneyInput(input2);
        input2.dispatchEvent(new Event("input", { bubbles: true }));
      });
      input2.addEventListener("beforeinput", (e) => {
        const pos = input2.selectionStart;
        if (input2.readOnly || pos == null || pos !== input2.selectionEnd || !/deleteContent(?:Backward|Forward)/.test(e.inputType)) return;
        const back = e.inputType === "deleteContentBackward", at = back ? pos - 1 : pos;
        if (input2.value[at] !== ".") return;
        e.preventDefault();
        const from = back ? Math.max(0, at - 1) : at, to = back ? pos : Math.min(input2.value.length, at + 2);
        input2.value = input2.value.slice(0, from) + input2.value.slice(to);
        input2.setSelectionRange(from, from);
        input2.dispatchEvent(new Event("input", { bubbles: true }));
      });
      input2.addEventListener("blur", () => SRB.formatMoneyInput(input2));
      SRB.formatMoneyInput(input2);
    };
    const PHONE_MOBILE = /^(?:8[1-35-9]\d{7,10})$/;
    const PHONE_FIXED = /^(?:2[124]\d{7,8}|619\d{8}|2(?:1(?:14|500)|2\d{3})\d{3}|61\d{5,8}|(?:2(?:[35][1-4]|6[0-8]|7[1-6]|8\d|9[1-8])|3(?:1|[25][1-8]|3[1-68]|4[1-3]|6[1-3568]|7[0-469]|8\d)|4(?:0[1-589]|1[01347-9]|2[0-36-8]|3[0-24-68]|43|5[1-378]|6[1-5]|7[134]|8[1245])|5(?:1[1-35-9]|2[25-8]|3[124-9]|4[1-3589]|5[1-46]|6[1-8])|6(?:[25]\d|3[1-69]|4[1-6])|7(?:02|[125][1-9]|[36]\d|4[1-8]|7[0-36-9])|9(?:0[12]|1[013-8]|2[0-479]|5[125-8]|6[23679]|7[159]|8[01346]))\d{5,8})$/;
    SRB.phoneCheck = (value, opt) => {
      opt = opt || {};
      const raw = String(value == null ? "" : value).trim();
      const fail4 = /* @__PURE__ */ __name((error) => ({ valid: false, error, national: "", international: "" }), "fail");
      if (!raw) return opt.required ? fail4("Nomor HP wajib diisi. Contoh: 0812 3456 7890.") : { valid: true, error: "", national: "", international: "" };
      if (!/^[+\d\s().-]+$/.test(raw) || (raw.match(/\(/g) || []).length !== (raw.match(/\)/g) || []).length) return fail4("Gunakan angka. Spasi, tanda hubung dan kurung berpasangan boleh dipakai.");
      const compact = raw.replace(/[\s().-]/g, "");
      let nsn;
      if (/^\+62\d+$/.test(compact)) nsn = compact.slice(3);
      else if (/^62\d+$/.test(compact)) nsn = compact.slice(2);
      else if (/^0\d+$/.test(compact)) nsn = compact.slice(1);
      else return fail4("Awali nomor dengan 0 atau +62. Contoh: 0812 3456 7890.");
      if (nsn.startsWith("0")) return fail4("Setelah +62, jangan tulis 0. Contoh: +62 812 3456 7890.");
      if (nsn.startsWith("8")) {
        if (nsn.length < 9 || nsn.length > 12) return fail4("Nomor HP harus 10\u201313 digit.");
        if (!PHONE_MOBILE.test(nsn)) return fail4("Awalan nomor seluler tidak sesuai. Gunakan nomor HP Indonesia yang benar, misalnya 0812\u2026.");
      } else {
        if (opt.mobileOnly) return fail4("Kolom ini memerlukan nomor HP 08\u2026 atau +628\u2026, bukan nomor telepon tetap.");
        if (![10, 11].includes(nsn.length)) return fail4("Sesuai acuan PDF, telepon tetap terdiri dari 10 atau 11 digit di luar prefiks 0 / +62. Sertakan kode wilayah.");
        const areaLength = /^(21|22|24|31|61)/.test(nsn) ? 2 : 3;
        if (!PHONE_FIXED.test(nsn) || !/[2-9]/.test(nsn[areaLength] || "")) return fail4("Periksa kode wilayah dan nomor pelanggan. Digit pertama pelanggan harus 2\u20139.");
      }
      return { valid: true, error: "", national: "0" + nsn, international: "+62" + nsn };
    };
    SRB.validatePhoneField = (input2, force) => {
      if (!input2) return true;
      const result = SRB.phoneCheck(input2.value, { required: input2.required, mobileOnly: input2.id === "bon-tel" });
      SRB.fieldError(input2, !result.valid && (force || input2.value || input2._phoneTouched) ? result.error : "");
      return result.valid;
    };
    SRB.num = (n) => (Math.round((n || 0) * 100) / 100).toLocaleString("id-ID");
    SRB.esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    SRB.dayKey = (t) => {
      const x = new Date2(t);
      return x.getFullYear() + "-" + p2(x.getMonth() + 1) + "-" + p2(x.getDate());
    };
    SRB.fmtDate = (t) => {
      const x = new Date2(t);
      return x.getDate() + " " + BLN[x.getMonth()] + " " + x.getFullYear();
    };
    SRB.fmtTime = (t) => {
      const x = new Date2(t);
      return p2(x.getHours()) + ":" + p2(x.getMinutes());
    };
    SRB.fmtDT = (t) => SRB.fmtDate(t) + " " + SRB.fmtTime(t);
    SRB.startOfDay = (t) => {
      const x = new Date2(t);
      x.setHours(0, 0, 0, 0);
      return x.getTime();
    };
    SRB.addDays = (t, n) => {
      const x = new Date2(t);
      x.setDate(x.getDate() + n);
      return x.getTime();
    };
    SRB.startOfWeek = (t) => {
      const x = new Date2(SRB.startOfDay(t));
      x.setDate(x.getDate() - (x.getDay() + 6) % 7);
      return x.getTime();
    };
    SRB.startOfMonth = (t) => {
      const x = new Date2(t);
      return new Date2(x.getFullYear(), x.getMonth(), 1).getTime();
    };
    SRB.addMonths = (t, n) => {
      const x = new Date2(t);
      return new Date2(x.getFullYear(), x.getMonth() + n, 1).getTime();
    };
    SRB.startOfYear = (t) => new Date2(new Date2(t).getFullYear(), 0, 1).getTime();
    SRB.parseDate = (s) => {
      const [y, m, dd] = s.split("-").map(Number);
      return new Date2(y, m - 1, dd).getTime();
    };
    SRB.inputDate = (t) => SRB.dayKey(t);
    let DB = null, PMAP = null, CORRUPT = null, BASE_RAW = null;
    const SNAP_KEY = "tbsrb.snap.v1", SNAP_T = "tbsrb.snap.t", BAD_KEY = "tbsrb.rusak.v1";
    const structErr = /* @__PURE__ */ __name((o) => {
      if (!o || typeof o !== "object" || Array.isArray(o)) return "isi data bukan objek data toko";
      for (const k of ["products", "tx", "masuk", "koreksi", "suppliers", "users"]) if (!Array.isArray(o[k])) return 'bagian "' + k + '" hilang atau rusak';
      if (!o.settings || typeof o.settings !== "object" || Array.isArray(o.settings)) return 'bagian "settings" hilang atau rusak';
      return null;
    }, "structErr");
    const emptyDB = /* @__PURE__ */ __name(() => ({ v: 4, demo: false, products: [], suppliers: [], customers: [], employees: [], supplierProfiles: [], supplierBills: [], tx: [], masuk: [], koreksi: [], shift: [], users: [], settings: SRB.defaultSettings() }), "emptyDB");
    const put = /* @__PURE__ */ __name((txt) => {
      try {
        localStorage.setItem(DB_KEY, txt);
        return;
      } catch (e) {
      }
      try {
        localStorage.removeItem(SNAP_KEY);
        localStorage.removeItem(SNAP_T);
      } catch (e) {
      }
      try {
        localStorage.setItem(DB_KEY, txt);
        return;
      } catch (e) {
      }
      if (!CORRUPT) {
        try {
          localStorage.removeItem(BAD_KEY);
        } catch (e) {
        }
      }
      localStorage.setItem(DB_KEY, txt);
    }, "put");
    const dl = /* @__PURE__ */ __name((txt, name) => {
      const a = d.createElement("a");
      a.href = URL.createObjectURL(new Blob([txt], { type: "application/json" }));
      a.download = name;
      d.body.appendChild(a);
      a.click();
      a.remove();
    }, "dl");
    SRB.RESET_PARTS = {
      shift: /* @__PURE__ */ __name((nd) => {
        nd.shift = [];
        nd.openShifts = (nd.openShifts || []).filter((a) => !a.closedAt);
      }, "shift"),
      tx: /* @__PURE__ */ __name((nd) => {
        nd.tx = [];
        nd.returns = [];
        nd.cash = (nd.cash || []).filter((c) => c.type !== "refund");
      }, "tx"),
      masuk: /* @__PURE__ */ __name((nd) => {
        nd.masuk = [];
      }, "masuk"),
      koreksi: /* @__PURE__ */ __name((nd) => {
        nd.koreksi = [];
      }, "koreksi"),
      cash: /* @__PURE__ */ __name((nd) => {
        nd.cash = (nd.cash || []).filter((c) => c.type === "refund");
      }, "cash"),
      returns: /* @__PURE__ */ __name((nd) => {
        nd.returns = [];
        nd.cash = (nd.cash || []).filter((c) => c.type !== "refund");
      }, "returns"),
      audit: /* @__PURE__ */ __name((nd) => {
        nd.audit = [];
      }, "audit"),
      suppliers: /* @__PURE__ */ __name((nd) => {
        nd.suppliers = [];
      }, "suppliers")
    };
    SRB.db = {
      get() {
        if (DB) return DB;
        let raw = null;
        try {
          raw = localStorage.getItem(DB_KEY);
        } catch (e) {
        }
        if (raw == null) {
          DB = SRB.seed();
          try {
            put(JSON.stringify(DB));
            BASE_RAW = localStorage.getItem(DB_KEY);
          } catch (e) {
          }
        } else {
          let o = null, why = null;
          try {
            o = JSON.parse(raw);
          } catch (e) {
            why = "isi data tidak bisa dibaca (bukan JSON yang utuh)";
          }
          if (!why) why = structErr(o);
          if (why) {
            CORRUPT = { raw, why };
            try {
              localStorage.setItem(BAD_KEY, raw);
            } catch (e) {
            }
            DB = emptyDB();
            SRB.recovery();
          } else DB = o;
        }
        BASE_RAW = localStorage.getItem(DB_KEY);
        SRB.migrate(DB);
        PMAP = null;
        return DB;
      },
      save() {
        SRB.db.get();
        if (CORRUPT) {
          SRB.toast("Data toko rusak. Perubahan tidak disimpan supaya data lama tidak tertimpa.", "err");
          throw new Error("Data toko rusak");
        }
        if (SRB.assertWritable) SRB.assertWritable();
        const current = localStorage.getItem(DB_KEY);
        if (current !== BASE_RAW) {
          DB = null;
          PMAP = null;
          throw new Error("Data berubah di tab lain. Muat ulang halaman lalu periksa kembali sebelum menyimpan.");
        }
        if (SRB.recordChanges) SRB.recordChanges(BASE_RAW ? JSON.parse(BASE_RAW) : null, DB);
        PMAP = null;
        try {
          put(JSON.stringify(DB));
          BASE_RAW = localStorage.getItem(DB_KEY);
          try {
            const t = Number(localStorage.getItem(SNAP_T));
            if (current && (!t || Date2.now() - t > 9e5)) {
              localStorage.setItem(SNAP_KEY, current);
              localStorage.setItem(SNAP_T, String(Date2.now()));
            }
          } catch (_) {
          }
        } catch (e) {
          DB = BASE_RAW ? JSON.parse(BASE_RAW) : null;
          PMAP = null;
          SRB.toast("Perubahan belum tersimpan. Penyimpanan browser tidak tersedia atau penuh. Unduh cadangan data.", "err");
          throw e;
        }
        w.dispatchEvent(new Event("srb:update"));
      },
      reload() {
        DB = null;
        PMAP = null;
        CORRUPT = null;
      },
      // buang cache memori; data dimuat ulang dari localStorage
      corrupt() {
        return CORRUPT;
      },
      /* Salinan otomatis (1 slot) sebelum data ditimpa. Melengkapi unduhan cadangan manual. */
      snapshot() {
        if (CORRUPT) return false;
        try {
          localStorage.setItem(SNAP_KEY, SRB.db.exportJSON());
          localStorage.setItem(SNAP_T, String(Date2.now()));
          return true;
        } catch (e) {
          try {
            localStorage.removeItem(SNAP_KEY);
            localStorage.removeItem(SNAP_T);
          } catch (_) {
          }
          return false;
        }
      },
      snapshotInfo() {
        try {
          const t = +localStorage.getItem(SNAP_T);
          return t && localStorage.getItem(SNAP_KEY) ? { t } : null;
        } catch (e) {
          return null;
        }
      },
      restoreSnapshot() {
        const raw = localStorage.getItem(SNAP_KEY);
        if (!raw) throw new Error("Belum ada salinan otomatis");
        SRB.db.importJSON(raw);
      },
      /* mode 'kosong'  : hapus riwayat (nota, stok masuk, koreksi, tutup kasir); barang tetap, stok 0.
       * mode 'bersih'  : hapus SEMUA barang & riwayat (mulai dari nol).
       * mode undefined : ganti dengan data contoh fiktif.
       * Akun, password, identitas toko, dan pengaturan nota/ongkir/QRIS TIDAK diubah. */
      reset(mode) {
        if (SRB.assertWritable) SRB.assertWritable();
        const cur = SRB.db.get(), okCur = !CORRUPT && cur.users.length > 0;
        if (!CORRUPT) SRB.db.snapshot();
        let nd;
        if (typeof mode === "string" && mode.indexOf("part:") === 0) {
          const fn = SRB.RESET_PARTS[mode.slice(5)];
          if (!fn || !okCur) throw new Error("Bagian data tidak dikenal");
          nd = JSON.parse(JSON.stringify(cur));
          fn(nd);
        } else if (mode === "kosong" && okCur) {
          nd = JSON.parse(JSON.stringify(cur));
          nd.tx = [];
          nd.masuk = [];
          nd.koreksi = [];
          nd.shift = [];
          nd.cash = [];
          nd.returns = [];
          nd.openShifts = [];
          nd.audit = [];
          nd.products.forEach((p) => {
            p.stok = 0;
            if (p.stokWarna) Object.keys(p.stokWarna).forEach((w2) => {
              p.stokWarna[w2] = 0;
            });
          });
        } else {
          nd = SRB.seed(mode === "bersih" ? "bersih" : void 0);
          if (okCur) {
            nd.users = cur.users;
            nd.settings = cur.settings;
            const usernames = new Set(cur.users.map((user) => user.username));
            const owner = cur.users.find((user) => user.role === "owner") || cur.users[0];
            for (const note of nd.tx) {
              if (!usernames.has(note.kasir)) note.kasir = owner.username;
            }
          }
        }
        SRB.migrate(nd);
        put(JSON.stringify(nd));
        BASE_RAW = localStorage.getItem(DB_KEY);
        DB = nd;
        CORRUPT = null;
        PMAP = null;
        w.dispatchEvent(new Event("srb:update"));
      },
      exportJSON() {
        return JSON.stringify(SRB.db.get());
      },
      /* Pulihkan cadangan: validasi skema lengkap dulu; bila gagal disimpan, data lama dikembalikan (rollback). */
      importJSON(txt) {
        if (SRB.assertWritable) SRB.assertWritable();
        let o;
        try {
          o = JSON.parse(txt);
        } catch (e) {
          throw new Error("File bukan JSON yang valid");
        }
        const err = SRB.validateDB(o);
        if (err) throw new Error("Cadangan ditolak: " + err);
        SRB.migrate(o);
        SRB.db.get();
        SRB.db.snapshot();
        const old = DB, oldC = CORRUPT;
        DB = o;
        CORRUPT = null;
        PMAP = null;
        try {
          put(JSON.stringify(DB));
          BASE_RAW = localStorage.getItem(DB_KEY);
        } catch (e) {
          DB = old;
          CORRUPT = oldC;
          PMAP = null;
          throw new Error("Penyimpanan penuh, data lama tidak diubah");
        }
        w.dispatchEvent(new Event("srb:update"));
      }
    };
    SRB.recovery = () => {
      if (SRB._recShown) return;
      SRB._recShown = true;
      const show = /* @__PURE__ */ __name(() => {
        const bad = CORRUPT;
        if (!bad) return;
        const ov = d.createElement("div");
        ov.setAttribute("style", "position:fixed;inset:0;z-index:99999;background:#0f172a;display:flex;align-items:center;justify-content:center;padding:20px;font-family:system-ui,Segoe UI,Arial,sans-serif");
        ov.innerHTML = '<div style="background:#fff;max-width:520px;width:100%;border-radius:14px;padding:24px;line-height:1.5;color:#1e293b"><h2 style="margin:0 0 8px;font-size:20px">Data toko tidak bisa dibaca</h2><p style="margin:0 0 6px">Aplikasi <b>tidak menimpa</b> data Anda. Salinan data yang bermasalah sudah disimpan di browser ini.</p><p style="margin:0 0 16px;color:#64748b;font-size:14px">Penyebab: ' + SRB.esc(bad.why) + '.</p><div style="display:flex;flex-direction:column;gap:10px"><button id="rc-dl" style="padding:11px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;font-size:15px;cursor:pointer">1. Unduh salinan data yang bermasalah</button><label style="padding:11px;border-radius:8px;border:1px solid #cbd5e1;font-size:15px;cursor:pointer;text-align:center;display:block">2. Pulihkan dari file cadangan (.json)<input id="rc-f" type="file" accept=".json" hidden></label><button id="rc-new" style="padding:11px;border-radius:8px;border:0;background:#dc2626;color:#fff;font-size:15px;cursor:pointer">3. Mulai dari nol (kosong, akun kembali ke bawaan)</button></div><p id="rc-msg" style="margin:12px 0 0;color:#b3261e;font-size:14px"></p></div>';
        d.body.appendChild(ov);
        const msg = /* @__PURE__ */ __name((t) => {
          ov.querySelector("#rc-msg").textContent = t;
        }, "msg");
        ov.querySelector("#rc-dl").addEventListener("click", () => dl(bad.raw, "data-bermasalah-tb-srb-" + SRB.dayKey(Date2.now()) + ".json"));
        ov.querySelector("#rc-f").addEventListener("change", (e) => {
          const f = e.target.files[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = () => {
            try {
              SRB.db.importJSON(r.result);
              location.reload();
            } catch (err) {
              msg(err.message);
            }
          };
          r.readAsText(f);
        });
        ov.querySelector("#rc-new").addEventListener("click", () => {
          if (!w.confirm("Mulai dari nol? Salinan data bermasalah tetap tersimpan di browser, tetapi tidak akan tampil lagi. Sebaiknya unduh salinannya dulu (tombol 1).")) return;
          try {
            SRB.db.reset("bersih");
            location.reload();
          } catch (err) {
            msg(err.message);
          }
        });
      }, "show");
      if (d.body) show();
      else d.addEventListener("DOMContentLoaded", show);
    };
    SRB.validateDB = (o) => {
      if (!o || typeof o !== "object" || Array.isArray(o)) return "isi file bukan objek data toko";
      for (const k of ["products", "tx", "masuk", "koreksi", "suppliers", "users"]) if (!Array.isArray(o[k])) return 'bagian "' + k + '" tidak ada / bukan daftar';
      if (o.shift !== void 0 && !Array.isArray(o.shift)) return 'bagian "shift" bukan daftar';
      if (o.v !== void 0 && (!Number.isInteger(o.v) || o.v < 1 || o.v > 4)) return "Format cadangan tidak didukung";
      if (!o.settings || typeof o.settings !== "object" || Array.isArray(o.settings)) return 'bagian "settings" tidak ada';
      const text = /* @__PURE__ */ __name((s) => typeof s === "string" && s.trim().length > 0, "text");
      const money = /* @__PURE__ */ __name((n) => Number.isSafeInteger(n) && n >= 0, "money");
      const time = /* @__PURE__ */ __name((n) => Number.isSafeInteger(n) && n >= 0, "time");
      const price = /* @__PURE__ */ __name((n) => Number.isFinite(n) && n >= 0 && n <= 1e9, "price");
      const quantity = /* @__PURE__ */ __name((n, unit, positive) => Number.isFinite(n) && (positive ? n > 0 : n >= 0) && Number.isSafeInteger(Math.round(n * 100)) && Math.abs(n * 100 - Math.round(n * 100)) < 1e-5 && (["meter", "kg", "liter"].includes(String(unit).toLowerCase()) || Number.isInteger(n)), "quantity");
      const unique = /* @__PURE__ */ __name((rows2, key, normalize) => {
        const seen = /* @__PURE__ */ new Set();
        return rows2.every((x) => {
          if (!x || !text(x[key])) return false;
          const k = normalize ? x[key].trim().toLowerCase() : x[key];
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
      }, "unique");
      if (!unique(o.users, "username", true) || !o.users.every((u) => text(u.nama) && text(u.hash) && ["owner", "kepala", "kasir"].includes(u.role) && (u.aktif === void 0 || typeof u.aktif === "boolean"))) return "akun pengguna tidak valid / username ganda";
      if (!o.users.some((u) => u.role === "owner" && u.aktif !== false)) return "tidak ada akun owner aktif yang valid";
      const users = new Set(o.users.map((u) => u.username));
      if (!unique(o.products, "id") || !o.products.every((p) => text(p.nama) && text(p.satuan) && quantity(p.stok, p.satuan, false) && price(p.harga_beli) && price(p.harga_jual) && p.harga_jual > 0 && (p.min === void 0 || quantity(p.min, p.satuan, false)))) return "ada barang dengan stok / harga tidak valid atau ID ganda";
      const skus = /* @__PURE__ */ new Set();
      for (const p of o.products) {
        if (!text(p.sku)) return "kode barang tidak lengkap";
        const key = p.sku.trim().toLowerCase();
        if (skus.has(key)) return "kode barang ganda";
        skus.add(key);
      }
      const products = new Map(o.products.map((p) => [p.id, p]));
      const actor2 = /* @__PURE__ */ __name((x) => x && time(x.t) && users.has(x.by), "actor");
      const cancellation = /* @__PURE__ */ __name((x) => actor2(x) && text(x.alasan), "cancellation");
      if (!o.suppliers.every((s) => typeof s === "string")) return "daftar supplier tidak valid";
      const st = o.settings;
      if (!st.toko || !text(st.toko.nama) || !["gudang", "subjudul", "alamat", "telp"].every((k) => typeof st.toko[k] === "string") || !st.nota || !["58", "80", "a5"].includes(st.nota.ukuran) || typeof st.nota.footer !== "string" || typeof st.nota.autoCetak !== "boolean" || !st.bank || !["nama", "rek", "an"].every((k) => typeof st.bank[k] === "string") || !Array.isArray(st.ongkir) || !st.ongkir.every((x) => x && text(x.label) && money(x.tarif))) return "pengaturan toko / pembayaran tidak lengkap";
      if (!unique(o.tx, "no")) return "nomor nota ganda / tidak valid";
      for (const x of o.tx) {
        if (!time(x.t) || !users.has(x.kasir) || !["T", "B", "Q", "BON"].includes(x.metode) || !Array.isArray(x.items) || !x.items.length || !money(x.total) || x.total <= 0 || !money(x.bayar) || typeof x.pelanggan !== "string" || x.lunas !== void 0 && typeof x.lunas !== "boolean") return "ada nota dengan data tidak lengkap";
        let subtotal = 0;
        const ids = /* @__PURE__ */ new Set();
        for (const l of x.items) {
          const p = Array.isArray(l) && products.get(l[0]);
          const lk = Array.isArray(l) ? l[0] + "|" + (l[5] || "") + "|" + (l[9] || "") : "";
          if (!p || ids.has(lk) || !quantity(l[1], l[5] || p.satuan, true) || !price(l[2]) || l[2] <= 0 || !price(l[3]) || [4, 5, 6, 7, 9].some((i) => l[i] !== void 0 && !text(l[i])) || l[8] !== void 0 && !(Number.isFinite(l[8]) && l[8] > 0 && l[8] <= 1e6)) return "rincian / jumlah barang nota tidak valid";
          ids.add(lk);
          subtotal += Math.round(l[1] * l[2]);
        }
        const diskon = x.diskon === void 0 ? 0 : x.diskon, ongkir = x.ongkir === void 0 ? 0 : x.ongkir;
        if (!money(subtotal) || !money(diskon) || diskon > subtotal || !money(ongkir) || x.total !== subtotal - diskon + ongkir) return "total nota tidak sesuai rincian, diskon, dan ongkir";
        if (x.sales !== void 0 && (typeof x.sales !== "string" || x.sales.length > 40) || x.po !== void 0 && (typeof x.po !== "string" || x.po.length > 40) || x.faktur !== void 0 && x.faktur !== "pajak") return "data sales, faktur, atau nomor PO nota tidak valid";
        if (x.batal !== void 0 && (!cancellation(x.batal) || x.batal.t < x.t)) return "data pembatalan nota tidak valid";
        if (x.lunasInfo !== void 0 && (!actor2(x.lunasInfo) || x.lunasInfo.t < x.t)) return "data penerimaan pembayaran tidak valid";
        if (x.metode === "T" && (x.lunas === false ? x.bayar !== 0 : x.bayar < x.total)) return "pembayaran tunai tidak sesuai total";
        if (["B", "Q"].includes(x.metode) && (x.lunas === false ? x.bayar !== 0 : x.bayar !== x.total || !text(x.ref) || x.ref.trim().length < 4)) return "saldo / referensi pembayaran non-tunai tidak valid";
      }
      for (const [key, delta] of [["masuk", false], ["koreksi", true]]) {
        if (!unique(o[key], "id")) return "ID ganda / rusak pada " + key;
        for (const x of o[key]) {
          const p = products.get(x.pid), n = delta ? Math.abs(x.delta) : x.qty;
          if (!p || !actor2(x) || !quantity(n, p.satuan, true) || (delta ? !Number.isFinite(x.delta) || !text(x.alasan) : !price(x.hb)) || x.batal !== void 0 && (!cancellation(x.batal) || x.batal.t < x.t)) return "riwayat " + key + " tidak valid";
        }
      }
      if (!unique(o.shift || [], "id")) return "ID tutup kasir ganda / tidak valid";
      for (const x of o.shift || []) {
        if (!users.has(x.kasir) || !time(x.from) || !time(x.to) || x.to < x.from || !money(x.awal) || !money(x.hitung) || !Number.isSafeInteger(x.tunai) || !money(x.transfer) || !money(x.qris) || !money(x.pending) || !money(x.n) || !Number.isSafeInteger(x.selisih) || x.selisih !== x.hitung - x.awal - x.tunai || typeof x.catatan !== "string") return "data / saldo tutup kasir tidak valid";
      }
      const validCopies = /* @__PURE__ */ __name((copies) => Array.isArray(copies) && copies.length === 3 && copies.every((c) => c && typeof c.warna === "string" && typeof c.penerima === "string"), "validCopies");
      if (o.settings.bonCopies !== void 0 && !validCopies(o.settings.bonCopies)) return "pengaturan rangkap BON tidak valid";
      for (const x of o.tx.filter((x2) => x2.metode === "BON")) {
        const b = x.bon;
        if (!b || !text(b.telepon) || !time(b.due) || b.due < x.t || !Array.isArray(b.payments) || b.payments.length > 4) return "data BON tidak lengkap";
        if (b.copies !== void 0 && !validCopies(b.copies)) return "rangkap nota BON tidak valid";
        let paid = 0;
        const ids = /* @__PURE__ */ new Set();
        for (const p of b.payments) {
          if (!p || !text(p.id) || ids.has(p.id) || !actor2(p) || p.t < x.t || !money(p.amount) || p.amount <= 0 || !["T", "B", "Q"].includes(p.metode) || p.metode !== "T" && (!text(p.ref) || p.ref.trim().length < 4) || p.before !== x.total - paid || p.after !== p.before - p.amount) return "riwayat cicilan BON tidak valid";
          ids.add(p.id);
          paid += p.amount;
        }
        if (paid > x.total || x.bayar !== paid || x.lunas !== (paid === x.total) || b.payments.length === 4 && paid !== x.total) return "sisa BON tidak sesuai riwayat pembayaran";
      }
      return null;
    };
    SRB.kemasan = (p) => {
      if (!p || !/^(cat|thinner)$/i.test(String(p.kategori || "").trim())) return "";
      const uk = String(p.ukuran || "") + " " + String(p.nama || "");
      if (/(^|\s)\d+([.,]\d+)?\s*(liter|ltr|l)\b/i.test(uk)) return "kaleng";
      if (/^cat$/i.test(String(p.kategori).trim()) && /(^|\s)5\s*kg\b/i.test(uk)) return "galon";
      return "";
    };
    SRB.migrate = (o) => {
      (o.products || []).forEach((p) => {
        const k = SRB.kemasan(p);
        if (k && p.satuan !== k) p.satuan = k;
      });
      if (!Array.isArray(o.shift)) o.shift = [];
      for (const k of ["cash", "returns", "openShifts", "audit", "opname"]) if (!Array.isArray(o[k])) o[k] = [];
      if (!Array.isArray(o.customers)) o.customers = SRB.legacyCustomers(o);
      if (!Array.isArray(o.employees)) o.employees = [];
      for (const k of ["supplierProfiles", "supplierBills"]) if (!Array.isArray(o[k])) o[k] = [];
      if (o.demo === void 0) o.demo = o.koreksi.some((k) => k && k.id === "K1" && k.alasan === "Pecah saat bongkar muat") || o.products.length >= 150 && o.products.some((p) => p.id === "P001" && p.sku === "CAT-001");
      const pm = new Map(o.products.map((p) => [p.id, p]));
      o.tx.forEach((x) => {
        if (x.metode !== "BON" && x.lunas === void 0) x.lunas = true;
        if (x.diskon === void 0) x.diskon = 0;
        if (x.ongkir === void 0) x.ongkir = 0;
        x.items.forEach((l) => {
          const p = pm.get(l[0]);
          if (l[4] === void 0) l[4] = p ? p.nama : l[0];
          if (l[5] === void 0) l[5] = p ? p.satuan : "";
          if (l[6] === void 0) l[6] = p ? p.sku : "";
          if (l[7] === void 0) l[7] = p && p.kategori ? p.kategori : "Lainnya";
        });
      });
      o.tx.sort((a, b) => a.t - b.t);
      o.v = 4;
      return o;
    };
    w.addEventListener("storage", (e) => {
      if (e.key === DB_KEY) {
        const bad = !!CORRUPT;
        SRB.db.reload();
        if (bad) {
          location.reload();
          return;
        }
        w.dispatchEvent(new Event("srb:update"));
      }
    });
    SRB.P = (id) => {
      if (!PMAP) {
        PMAP = /* @__PURE__ */ new Map();
        SRB.db.get().products.forEach((p) => PMAP.set(p.id, p));
      }
      return PMAP.get(id);
    };
    SRB.settings = () => SRB.db.get().settings;
    const KATEGORI_DASAR = ["Cat", "Thinner", "Kuas", "Granit", "Keramik", "Roofing", "Kabel", "Lampu", "Stepnosing", "Lem", "Amplas", "Steker & Saklar", "Kloset", "Semen & Besi", "Pipa & Kran"];
    Object.defineProperty(SRB, "KATEGORI", { get() {
      const x = KATEGORI_DASAR.slice();
      SRB.db.get().products.forEach((p) => {
        if (p.kategori && !x.includes(p.kategori)) x.push(p.kategori);
      });
      return x;
    } });
    SRB.isDecimalUnit = (p) => ["meter", "kg", "liter"].includes(String(p && p.satuan || "").toLowerCase());
    SRB.qtyNorm = (p, v) => {
      v = +v || 0;
      return SRB.isDecimalUnit(p) ? Math.round(v * 100) / 100 : Math.floor(v);
    };
    SRB.qtyStep = (p) => SRB.isDecimalUnit(p) ? "any" : "1";
    SRB.round2 = (v) => Math.round(v * 100) / 100;
    SRB.MAX_DISKON_KASIR = 0.1;
    SRB.maxDiskon = (sub) => SRB.isOwner() ? sub : Math.max(0, sub - 1);
    SRB.hargaMinSet = (p) => p.harga_min > 0 ? Math.min(p.harga_min, p.harga_jual) : 0;
    SRB.minHarga = (p) => SRB.isOwner() ? 1 : Math.min(p.harga_jual, Math.max(p.harga_beli || 0, SRB.hargaMinSet(p)) || 1);
    SRB.DECIMAL_UNITS = ["meter", "kg", "liter"];
    SRB.KATALOGS = [{ "id": "propan", "nama": "Propan Decor (ready mix Decorcryl / Decorlotus)", "legend": true, "grup": [{ "judul": "", "cols": 5, "items": [["Satin White", "4105", "CL", "#F3EAEB"], ["Soft Blue", "5103", "CL", "#D8E5F5"], ["Violet", "5102", "C", "#CFD1E8"], ["Sassy Lilac", "4108", "CL", "#D0C6E1"], ["River Rouge", "4402", "C", "#9681BC"], ["Geranium", "3304", "C", "#DA272D"], ["Natural Red", "3305", "C", "#AC2625"], ["Misty Pink", "4104", "CL", "#D8BDCE"], ["Resounding Rose", "4102", "CL", "#EFA9CD"], ["Tulip", "3309", "C", "#EB799A"], ["Tangerine", "2303", "C", "#EC673A"], ["Smokey Topaz", "1301", "C", "#D1AA35"], ["Banana", "8107", "CL", "#FFF8AF"], ["Cheese", "1201", "C", "#F7D347"], ["Bright Yellow", "1203", "C", "#FFD749"], ["Cornfield", "1206", "C", "#FFC066"], ["Light Stone", "1404", "C", "#BB9E7E"], ["Olive", "8113", "C", "#E1D799"], ["Paradise Green", "8203", "C", "#D0D428"], ["Bamboo", "8105", "C", "#D4DE97"], ["Surf Green", "8102", "CL", "#D2D9B7"], ["Aspen Leaf", "8104", "C", "#DEE1C4"], ["Green Tea", "8201", "C", "#BAD876"], ["Inland", "7409", "C", "#75BF80"], ["Adam Green", "7108", "CL", "#BED8B1"], ["Sky Blue", "7101", "C", "#DEEFE7"], ["Ice Blue", "6106", "CL", "#EBF5F4"], ["Bright Blue", "5408", "C", "#0169B2"], ["Regatta", "5419", "C", "#3B86B0"], ["Blue Tuscany", "5109", "CL", "#9BCBEF"], ["Serene Sea", "5110", "CL", "#ACD5E9"], ["Aquamarine", "6102", "CL", "#8DD2F3"]] }, { "judul": "", "cols": 4, "items": [["Macadamia", "8116", "CL", "#FFF9DF"], ["Butternut", "1110", "CL", "#FEECC6"], ["Golden Shower", "1120", "CL", "#FFECD3"], ["Magnolia", "1114", "CL", "#FFE4B7"], ["Sagoo", "1111", "CL", "#FFEBBC"], ["Lotus", "1134", "CL", "#FFE3BE"], ["Apricot", "1141", "C", "#FDD6AD"], ["Jimbaran Beige", "1118", "C", "#D8C7A9"], ["Jasmine", "2105", "L", "#FDEADC"], ["Rose Pink", "2110", "CL", "#FDD8CF"], ["Peach Whisper", "2106", "C", "#F6D1B4"], ["Coral Red", "2411", "C", "#D58A75"], ["Calm Grey", "7110", "CL", "#EAE9E7"], ["Dove", "9105", "C", "#C2C3BB"], ["Smoke Grey", "8101", "C", "#B6B6AC"], ["Persian Plum", "3409", "C", "#B06869"], ["Prime Grey", "9401", "C", "#A8A39D"], ["Castle Grey", "8405", "C", "#9F998B"], ["Brown Stone", "2407", "C", "#6A523A"], ["Black", "9406", "C", "#010101"]] }] }, { "id": "avian_kb", "nama": "Avian Kayu dan Besi", "grup": [{ "judul": "", "cols": 4, "items": [["Natural White", "110", "", "#FFFEF9"], ["Broken White", "370", "", "#F9F7BE"], ["Pearl White", "461", "", "#F7F6BD"], ["Lunar Cream", "462", "", "#F8E893"], ["Banana", "470", "", "#F4EA66"], ["Lemonade", "480", "", "#F1EB0F"], ["Flame Orange", "190", "", "#EF4E32"], ["Chile Red", "178", "", "#DE3329"], ["Sunrise", "191", "", "#F2672E"], ["Golden Brown", "329", "", "#9B503B"], ["Copra Brown", "330", "", "#8E4620"], ["Light Mahogany", "334", "", "#7D342B"], ["Golden Yellow", "466", "", "#FFC728"], ["Medium Yellow", "465", "", "#F9A430"], ["Carrot", "160", "", "#F16739"], ["Vermillion", "192", "", "#B1212A"], ["Sunkist", "199", "", "#F49322"], ["Pumpkin Orange", "179", "", "#F57D40"], ["Mocha", "310", "", "#8F424C"], ["Maroon", "194", "", "#5E0D13"], ["Candy Brown", "301", "", "#7E5B3F"], ["Suede", "303", "", "#665744"], ["Leather", "305", "", "#41383B"], ["Saddle Brown", "306", "", "#3F2E24"], ["Golden Honey", "328", "", "#A48149"], ["Caramel Apple", "333", "", "#A06B29"], ["Cinnamon", "309", "", "#7C4B46"], ["Mahogany Brown", "331", "", "#6D2818"], ["Super Black", "SB", "", "#0A0B0D"]] }] }, { "id": "nodrop", "nama": "Avian No Drop (ready mix)", "grup": [{ "judul": "", "cols": 4, "items": [["Transparan", "001", "", ""], ["Champagne", "035", "", "#FBFACE"], ["Pineapple", "060", "", "#F7F6B5"], ["Banana", "025", "", "#F6CF0E"], ["Brilliant White", "BW", "", "#FFFFFF"], ["Peachy", "065", "", "#FAEBC0"], ["Orange", "061", "", "#FCBE85"], ["Carrot", "062", "", "#F89F45"], ["Putih", "009", "", "#FFFFFF"], ["Kuning", "017", "", "#FCEDB4"], ["Papaya", "019", "", "#F18348"], ["Safari", "066", "", "#985E38"], ["Sakura", "063", "", "#FCF0F4"], ["Strawberry", "029", "", "#F1A1AE"], ["Red Apple", "064", "", "#9A2724"], ["Merah", "007", "", "#7B2121"], ["Lakestone", "032", "", "#E0DFDA"], ["Sandstone", "031", "", "#BFB29F"], ["Mocha", "011", "", "#847B72"], ["Coklat", "006", "", "#602C1F"], ["Abu Vulkanik", "033", "", "#C1C8D0"], ["Abu-abu Muda", "010", "", "#9BA6AC"], ["Gun Metal", "024", "", "#61686E"], ["Abu-abu", "002", "", "#484D53"], ["M White", "MW", "", "#F5F8FD"], ["Biru Laut", "036", "", "#93D7E2"], ["Biru", "004", "", "#22A4DE"], ["Biru Cerah", "022", "", "#1968B3"], ["Lime", "057", "", "#D7E9C1"], ["Apple", "026", "", "#C4DE87"], ["Melon", "021", "", "#98CB54"], ["Kiwi", "020", "", "#43B74A"], ["Tosca", "058", "", "#63C4B0"], ["Guava", "034", "", "#0E7B41"], ["Biru Dongker", "059", "", "#173F72"], ["Hitam", "003", "", "#0B0C0E"]] }] }, { "id": "permaproof", "nama": "Permaproof", "grup": [{ "judul": "", "cols": 4, "items": [["Transparent", "911", "", ""], ["White", "900", "", "#FFFFFF"], ["Passion Grey", "903", "", "#A7AFB1"], ["Blue", "901", "", "#04BCEE"], ["Leaf", "912", "", "#7DAD40"], ["Nagoya Green", "904", "", "#063C24"], ["Ash Grey", "918", "", "#818286"], ["Beige", "914", "", "#EFD59A"], ["Apricot", "915", "", "#EF9B2B"], ["Papaya", "916", "", "#F15B29"], ["Grey", "902", "", "#515B5D"], ["Wood", "906", "", "#9D4736"], ["Oxide Red", "905", "", "#5E2013"], ["Mocha", "909", "", "#89796C"], ["Coffee Brown", "908", "", "#3A2C2B"]] }] }, { "id": "nippon_ws", "nama": "Nippon Paint Woodstain", "grup": [{ "judul": "", "cols": 4, "items": [["Clear Matt", "112", "", "#DFBF85"], ["Clear Gloss", "111", "", "#E5C68E"], ["Pine", "108", "", "#E1AB3A"], ["Oak", "106", "", "#E59D40"], ["Cherry", "105", "", "#D87B29"], ["Walnut", "101", "", "#BA5C35"], ["Palisander", "103", "", "#6E382B"], ["Akasia", "102", "", "#43312B"], ["Ebony", "110", "", "#3E2F26"], ["Olive Grey", "107", "", "#6A4C3A"], ["Mahogany", "104", "", "#5E3024"], ["Antique Black", "109", "", "#3B3027"]] }] }, { "id": "propan_ws", "nama": "Propan Woodstain", "grup": [{ "judul": "", "cols": 4, "items": [["CS W 47", "", "", "#969607"], ["CS W50", "", "", "#E08C52"], ["CS W 42", "", "", "#426154"], ["CS W 34", "", "", "#7B4E1A"], ["Clear Gloss", "", "", "#DEBA7D"], ["Cherry", "", "", "#E05914"], ["Teak", "", "", "#854923"], ["Walnut", "", "", "#643330"], ["Light Walnut", "", "", "#904B29"], ["Dark Brown", "", "", "#382726"], ["Akasia", "", "", "#302222"], ["Akasia Bali", "", "", "#2C201F"], ["Palisander", "", "", "#2A2427"]] }] }, { "id": "decolux", "nama": "Decolux Wood and Metal Paint (Warna Agung)", "grup": [{ "judul": "Gloss", "cols": 4, "items": [["Light Cream Yellow", "802", "", "#DCBF7B"], ["Tarakan White", "8011", "", "#E0DB9F"], ["Smart Cream", "8016", "", "#F68B30"], ["Pale Lemon", "894", "", "#F6E597"], ["Tomato Orange", "8017", "", "#E87A49"], ["Pretty Yellow", "8014", "", "#EEE858"]] }, { "judul": "", "cols": 5, "items": [["White", "8000", "", "#F8F8F9"], ["Pink", "875", "", "#F0B4AD"], ["Signal Red", "828", "", "#B02028"], ["Gambir", "830", "", "#DD5F2D"], ["Traffic Yellow", "870", "", "#EEC024"], ["Putih Ayu", "801", "", "#F1EEF3"], ["Pthalein Red", "8037", "", "#E3668B"], ["Hokian Red", "8036", "", "#942921"], ["Golden Brown", "825", "", "#733918"], ["Oker Brown", "8029", "", "#A55F30"], ["SW", "", "", "#F1F1F2"], ["Antelope", "8038", "", "#D72833"], ["Redwood", "8035", "", "#4B1B24"], ["Magic Red", "8033", "", "#581D14"], ["Old Brown", "8030", "", "#895030"]] }, { "judul": "", "cols": 5, "items": [["Belinda White", "8012", "", "#EAE2C8"], ["Vellum", "872", "", "#BEC5AA"], ["Carita Blue", "8020", "", "#356EAD"], ["Permutt Green", "864", "", "#7CC2A8"], ["Belimbing", "8024", "", "#8BC768"], ["Pale Yellow", "873", "", "#DFD3A9"], ["Asmat Grey", "8023", "", "#949A8A"], ["Sky Blue", "861", "", "#4974A8"], ["Eggshell Blue", "890", "", "#669687"], ["Spring Green", "869", "", "#559751"], ["Ivory", "846", "", "#A49A78"], ["Dover Grey", "850", "", "#858B77"], ["Optimist Blue", "8021", "", "#184C8A"], ["Inlet Blue", "856", "", "#88A4A9"], ["Bamboo Green", "8026", "", "#1A7552"], ["Dark Earth", "814", "", "#6D6561"], ["Cement Grey", "8022", "", "#788A8D"], ["Ocean Blue", "845", "", "#1B4074"], ["Fresh Green", "8025", "", "#509FAD"], ["Perfect Green", "8027", "", "#194923"], ["Mahoni", "824", "", "#4B433E"], ["Smoke Grey", "893", "", "#767B79"], ["Mood Purple", "8040", "", "#8470B3"], ["Blue Green", "878", "", "#327079"], ["Selecta Green", "8028", "", "#003C2C"], ["Black", "8001", "", "#231F20"], ["Leather", "843", "", "#221412"], ["West Pumpkin", "8039", "", "#693260"], ["Tosca", "879", "", "#4A756E"], ["Bottle Green", "800", "", "#172A24"]] }, { "judul": "Doff", "cols": 4, "items": [["White", "", "", "#F1F1F2"], ["Leather", "81402", "", "#2F010B"], ["Black", "", "", "#231F20"], ["Black Semidoff", "8004", "", "#3E3D3F"]] }, { "judul": "Metallic", "cols": 4, "items": [["Silver", "8002", "", "#C0C0C0"], ["Gold", "8003", "", "#B66927"], ["Copper", "8005", "", "#AF4F30"]] }] }];
    SRB.WARNA_INFO = {};
    SRB.KATALOGS.forEach((k) => k.grup.forEach((g, gi) => g.items.forEach((c) => {
      const v = c[0] + (c[1] ? " " + c[1] : "");
      SRB.WARNA_INFO[v] = { nama: c[0], kode: c[1], tag: c[2], hex: c[3], kat: k.id, g: k.id + ":" + gi, cols: g.cols, judul: g.judul };
    })));
    SRB.warnaList = (id) => {
      const k = SRB.KATALOGS.find((x) => x.id === id);
      return k ? [].concat(...k.grup.map((g) => g.items.map((c) => c[0] + (c[1] ? " " + c[1] : "")))) : [];
    };
    SRB.WARNA_KATALOG = SRB.warnaList("propan");
    SRB.WARNA_TEMBOK = SRB.WARNA_MINYAK = SRB.WARNA_WATERPROOF = SRB.WARNA_KATALOG;
    SRB.warnaParts = (w2) => SRB.WARNA_INFO[w2] ? { nama: SRB.WARNA_INFO[w2].nama, kode: SRB.WARNA_INFO[w2].kode } : (() => {
      const m = /^(.*\S)\s+(\d{4})$/.exec(String(w2));
      return m ? { nama: m[1], kode: m[2] } : { nama: String(w2), kode: "" };
    })();
    SRB.WARNA_HEX = { "Putih": "#FAFAF8", "Broken White": "#F1EDE2", "Putih Gading": "#F3E9D0", "Krem": "#EEDDB5", "Kuning Muda": "#F6E78C", "Kuning Gading": "#EBD997", "Salem (Peach)": "#F5C3A3", "Pink Muda": "#F3C5CE", "Ungu Muda": "#CDBFDF", "Biru Muda": "#BDD8EE", "Biru Langit": "#9ACBEA", "Hijau Muda": "#C3E0B4", "Hijau Apel": "#A4CE6A", "Abu-abu Muda": "#D4D6D9", "Abu-abu": "#9A9EA3", "Coklat Susu": "#C8A688", "Hitam": "#1B1B1D", "Hitam Doff": "#303033", "Silver": "#BEC2C7", "Merah": "#C62828", "Merah Marun": "#7B1E2B", "Merah Bata": "#A5412F", "Oranye": "#EF7D1A", "Kuning": "#F4C20D", "Hijau": "#2E8B4A", "Hijau Tua": "#1E5B3A", "Biru": "#1F5FBF", "Biru Tua": "#14306B", "Coklat": "#7A4B2A", "Coklat Tua": "#4A2E1B", "Transparan": "" };
    Object.keys(SRB.WARNA_INFO).forEach((v) => {
      SRB.WARNA_HEX[v] = SRB.WARNA_INFO[v].hex;
    });
    SRB.warnaHex = (n) => SRB.WARNA_HEX[n] != null ? SRB.WARNA_HEX[n] : "#CCCCCC";
    SRB.swatch = (n, cls) => '<i class="swatch' + (cls ? " " + cls : "") + (SRB.warnaHex(n) ? "" : " clear") + '" style="' + (SRB.warnaHex(n) ? "background:" + SRB.warnaHex(n) : "") + '" aria-hidden="true"></i>';
    SRB.hasWarna = (p) => !!p && Array.isArray(p.warna) && p.warna.length > 0;
    SRB.stokW = (p, w2) => SRB.round2(Number(p && p.stokWarna && p.stokWarna[w2]) || 0);
    SRB.stokWarnaList = (p) => SRB.hasWarna(p) ? p.warna.map((w2) => ({ warna: w2, stok: SRB.stokW(p, w2) })) : [];
    SRB.moveWarna = (p, w2, delta, strict) => {
      if (!SRB.hasWarna(p)) return;
      if (!w2 || !p.warna.includes(w2)) {
        if (strict) throw new Error('Pilih warna untuk "' + p.nama + '"');
        w2 = p.warna[0];
      }
      if (!p.stokWarna || typeof p.stokWarna !== "object") p.stokWarna = {};
      p.stokWarna[w2] = SRB.round2(SRB.stokW(p, w2) + delta);
    };
    SRB.syncStokWarna = (p) => {
      if (!SRB.hasWarna(p)) {
        delete p.stokWarna;
        return;
      }
      const old = p.stokWarna && typeof p.stokWarna === "object" ? p.stokWarna : null, next = {};
      if (old) Object.keys(old).forEach((w2) => {
        if (!p.warna.includes(w2) && SRB.round2(Number(old[w2]) || 0) > 0) throw new Error('Warna "' + w2 + '" masih punya stok ' + SRB.num(old[w2]) + " " + p.satuan + ". Nolkan stok warna itu lewat Stok Opname sebelum menghapusnya dari daftar.");
      });
      p.warna.forEach((w2) => {
        next[w2] = old ? SRB.round2(Number(old[w2]) || 0) : 0;
      });
      const sum = SRB.round2(p.warna.reduce((a, w2) => a + next[w2], 0)), diff = SRB.round2((Number(p.stok) || 0) - sum);
      if (diff) next[p.warna[0]] = SRB.round2(next[p.warna[0]] + diff);
      p.stokWarna = next;
    };
    SRB.isDecimalName = (n) => SRB.DECIMAL_UNITS.includes(String(n || "").toLowerCase());
    SRB.units = (p) => p ? [{ satuan: p.satuan, isi: 1, harga: p.harga_jual, dasar: true }].concat((Array.isArray(p.jual) ? p.jual : []).filter((u) => u && u.satuan && u.isi > 0 && u.harga > 0)) : [];
    SRB.unitOf = (p, name) => {
      const list = SRB.units(p);
      return name ? list.find((u) => u.satuan === name) || null : list[0] || null;
    };
    SRB.unitLabel = (p, u) => u.dasar ? u.satuan : u.satuan + " (isi " + SRB.num(u.isi) + " " + p.satuan + ")";
    SRB.lineIsi = (l) => l && l[8] > 0 ? l[8] : 1;
    SRB.lineBase = (l) => SRB.round2(l[1] * SRB.lineIsi(l));
    SRB.lineNormal = (l, p) => {
      const u = p && SRB.unitOf(p, l[5]);
      return u && Math.abs(u.isi - SRB.lineIsi(l)) < 1e-9 ? u.harga : 0;
    };
    SRB.minHargaUnit = (p, u) => {
      if (!u || u.dasar) return SRB.minHarga(p);
      if (SRB.isOwner()) return 1;
      return Math.min(u.harga, Math.ceil((p.harga_beli || 0) * u.isi) || 1);
    };
    SRB.stokText = (p, v) => {
      v = v === void 0 ? p.stok : v;
      const base = SRB.num(v) + " " + p.satuan;
      const big = SRB.units(p).filter((u) => !u.dasar && u.isi > 1).sort((a, b) => b.isi - a.isi)[0];
      if (!big || v < big.isi) return base;
      const n = Math.floor(v / big.isi + 1e-9), rest = SRB.round2(v - n * big.isi);
      return base + " (" + SRB.num(n) + " " + big.satuan + (rest > 0 ? " + " + SRB.num(rest) + " " + p.satuan : "") + ")";
    };
    SRB.unitPrice = (l, p) => {
      const u = SRB.unitOf(p, l.unit) || SRB.unitOf(p), normal = u.harga;
      return Number.isSafeInteger(l.harga) && l.harga > 0 && l.harga < normal ? l.harga : normal;
    };
    SRB.hash = (s) => {
      let h1 = 3735928559, h2 = 1103547991;
      for (let i = 0; i < s.length; i++) {
        const c = s.charCodeAt(i);
        h1 = Math.imul(h1 ^ c, 2654435761);
        h2 = Math.imul(h2 ^ c, 1597334677);
      }
      h1 = Math.imul(h1 ^ h1 >>> 16, 2246822507) ^ Math.imul(h2 ^ h2 >>> 13, 3266489909);
      h2 = Math.imul(h2 ^ h2 >>> 16, 2246822507) ^ Math.imul(h1 ^ h1 >>> 13, 3266489909);
      return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
    };
    SRB.session = () => {
      let s;
      try {
        s = JSON.parse(localStorage.getItem(SESSION_KEY));
      } catch (e) {
        return null;
      }
      if (s) {
        const u = SRB.db.get().users.find((x) => x.username === s.username);
        if (!u || u.aktif === false) return null;
        s.role = u.role;
        s.nama = u.nama;
      }
      return s;
    };
    const LOCK_KEY = "tbsrb.lock.v1", MAX_GAGAL = 5, LOCK_MS = 6e4;
    SRB.loginLock = () => {
      try {
        const k = JSON.parse(localStorage.getItem(LOCK_KEY)) || {};
        return k.until > Date2.now() ? Math.ceil((k.until - Date2.now()) / 1e3) : 0;
      } catch (e) {
        return 0;
      }
    };
    SRB.login = (username, password) => {
      if (SRB.loginLock()) return null;
      const u = SRB.db.get().users.find((x) => x.username === username.trim().toLowerCase());
      if (!u || u.aktif === false || u.hash !== SRB.hash(password)) {
        let k = {};
        try {
          k = JSON.parse(localStorage.getItem(LOCK_KEY)) || {};
        } catch (e) {
        }
        k.n = (k.n || 0) + 1;
        if (k.n >= MAX_GAGAL) {
          k = { n: 0, until: Date2.now() + LOCK_MS };
        }
        localStorage.setItem(LOCK_KEY, JSON.stringify(k));
        return null;
      }
      localStorage.removeItem(LOCK_KEY);
      const s = { username: u.username, nama: u.nama, role: u.role, t: Date2.now() };
      localStorage.setItem(SESSION_KEY, JSON.stringify(s));
      return s;
    };
    SRB.addUser = (o) => {
      if (!SRB.isOwner()) throw new Error("Hanya owner yang boleh menambah akun");
      const db = SRB.db.get(), un = String(o.username || "").trim().toLowerCase(), nama = String(o.nama || "").trim();
      if (!/^[a-z0-9_.]{3,20}$/.test(un)) throw new Error("Username 3\u201320 karakter: huruf kecil, angka, titik, garis bawah");
      if (!nama) throw new Error("Nama wajib diisi");
      if (!["owner", "kepala", "kasir"].includes(o.role)) throw new Error("Peran tidak valid");
      if (String(o.password || "").length < 8) throw new Error("Password minimal 8 karakter");
      if (db.users.some((u) => u.username === un)) throw new Error("Username sudah dipakai");
      db.users.push({ username: un, nama, role: o.role, hash: SRB.hash(o.password), aktif: true });
      SRB.db.save();
    };
    SRB.setUserActive = (un, aktif) => {
      if (!SRB.isOwner()) throw new Error("Hanya owner yang boleh mengubah akun");
      const db = SRB.db.get(), u = db.users.find((x) => x.username === un);
      if (!u) throw new Error("Akun tidak ditemukan");
      if (!aktif) {
        if (un === (SRB.session() || {}).username) throw new Error("Tidak bisa menonaktifkan akun yang sedang dipakai");
        if (u.role === "owner" && db.users.filter((x) => x.role === "owner" && x.aktif !== false).length < 2) throw new Error("Harus ada minimal 1 owner aktif");
      }
      u.aktif = !!aktif;
      SRB.db.save();
    };
    SRB.logout = () => {
      localStorage.removeItem(SESSION_KEY);
      location.href = "login.html";
    };
    SRB.isOwner = () => (SRB.session() || {}).role === "owner";
    SRB.ROLE_LABEL = { owner: "Owner", kepala: "Kepala Toko", kasir: "Kasir" };
    SRB.roleLabel = (r) => SRB.ROLE_LABEL[r] || r;
    SRB.isKepala = () => (SRB.session() || {}).role === "kepala";
    SRB.canGudang = () => ["owner", "kepala"].includes((SRB.session() || {}).role);
    SRB.homeOf = (r) => r === "owner" ? "index.html" : r === "kepala" ? "stok.html" : "kasir.html";
    SRB.nextNota = (t) => {
      const x = new Date2(t);
      const prefix = "SRB-" + String(x.getFullYear()).slice(2) + p2(x.getMonth() + 1) + p2(x.getDate()) + "-";
      const n = SRB.db.get().tx.reduce((max, tx) => tx.no.startsWith(prefix) ? Math.max(max, Number(tx.no.slice(prefix.length)) || 0) : max, 0) + 1;
      return prefix + String(n).padStart(4, "0");
    };
    SRB.custKey = (n) => String(n == null ? "" : n).toLowerCase().replace(/[^a-z0-9]/g, "");
    SRB.KREDIT = [{ k: "A", min: 90, label: "Sangat baik", layak: true }, { k: "B", min: 75, label: "Baik", layak: true }, { k: "C", min: 55, label: "Waspada", layak: true }, { k: "D", min: 0, label: "Tidak layak BON", layak: false }];
    SRB.legacyCustomers = (db) => {
      const map = /* @__PURE__ */ new Map(), out = [];
      (db.tx || []).forEach((x) => {
        const key = SRB.custKey(x.pelanggan);
        if (!key || key === "umum") return;
        let c = map.get(key);
        if (!c) {
          c = { id: "C" + String(out.length + 1).padStart(4, "0"), nama: String(x.pelanggan).trim(), telepon: "", alamat: "", dibuat: x.t, by: x.kasir };
          map.set(key, c);
          out.push(c);
        }
        if (x.bon && x.bon.telepon) c.telepon = x.bon.telepon;
        if (x.alamat) c.alamat = x.alamat;
      });
      return out;
    };
    SRB.customers = () => {
      const db = SRB.db.get();
      return Array.isArray(db.customers) ? db.customers : SRB.legacyCustomers(db);
    };
    SRB.custTx = (c) => SRB.db.get().tx.filter((x) => x.pelangganId === c.id || x.pelangganId === void 0 && SRB.custKey(x.pelanggan) === SRB.custKey(c.nama));
    SRB.custOf = (tx) => SRB.customers().find((c) => c.id === tx.pelangganId) || SRB.customers().find((c) => tx.pelangganId === void 0 && SRB.custKey(c.nama) === SRB.custKey(tx.pelanggan)) || null;
    SRB.nextCustId = (list) => "C" + String(list.reduce((m, c) => Math.max(m, parseInt(String(c.id).slice(1), 10) || 0), 0) + 1).padStart(4, "0");
    const DAYMS = 864e5, eod = /* @__PURE__ */ __name((t) => {
      const d2 = new Date2(t);
      d2.setHours(23, 59, 59, 999);
      return +d2;
    }, "eod");
    SRB.bonSlots = (tx) => {
      const pay = tx.bon.payments, bal = SRB.bonBalance(tx), now = Date2.now();
      const count = bal === 0 && !tx.batal ? Math.max(1, pay.length) : 4, out = [];
      for (let i = 0; i < count; i++) {
        const due = i === 0 ? tx.t : i === 3 ? tx.bon.due : Math.min(eod(tx.t + 7 * i * DAYMS), tx.bon.due), p = pay[i];
        let state, daysLate = 0;
        if (p) {
          const late = i > 0 && p.t > eod(due);
          state = late ? "late" : "ok";
          if (late) daysLate = Math.max(1, Math.round((eod(p.t) - eod(due)) / DAYMS));
        } else if (i > 0 && !tx.batal && bal > 0 && now > eod(due)) {
          state = "overdue";
          daysLate = Math.max(1, Math.round((eod(now) - eod(due)) / DAYMS));
        } else state = "next";
        out.push({ i, due, p, state, daysLate });
      }
      const pending = out.filter((x) => !x.p);
      pending.forEach((x, k) => {
        x.plan = k === pending.length - 1 ? bal - Math.round(bal / pending.length) * (pending.length - 1) : Math.round(bal / pending.length);
      });
      return out;
    };
    SRB.kreditKategori = (score) => SRB.KREDIT.find((x) => score >= x.min);
    SRB.bonCredit = (c) => {
      const list = c ? SRB.custTx(c).filter((x) => x.metode === "BON" && !x.batal) : [];
      let ontime = 0, late = 0, overdue = 0, lateDays = 0, owed = 0;
      list.forEach((x) => {
        owed += SRB.bonBalance(x);
        SRB.bonSlots(x).forEach((sl) => {
          if (sl.i === 0) return;
          if (sl.state === "ok") ontime++;
          else if (sl.state === "late") {
            late++;
            lateDays += sl.daysLate;
          } else if (sl.state === "overdue") {
            overdue++;
            lateDays += sl.daysLate;
          }
        });
      });
      const score = Math.max(0, 100 - late * 10 - overdue * 20), kat = SRB.kreditKategori(score);
      const kesempatan = !!(c && c.kesempatan && c.kesempatan.sisa > 0);
      return { nota: list.length, lunas: list.filter((x) => !SRB.bonBalance(x)).length, ontime, late, overdue, lateDays, owed, score, baru: list.length === 0, k: list.length ? kat.k : "Baru", label: list.length ? kat.label : "Belum ada riwayat BON", layak: kat.layak, kesempatan };
    };
    SRB.beriKesempatanBon = (id, alasan) => {
      if (!SRB.canGudang()) throw new Error("Kesempatan BON diberikan oleh Kepala Toko");
      const db = SRB.db.get(), c = (db.customers || []).find((x) => x.id === id), s = SRB.session() || {};
      if (!c) throw new Error("Pelanggan tidak ditemukan");
      alasan = String(alasan || "").trim();
      if (alasan.length < 3 || alasan.length > 200) throw new Error("Isi alasan memberi kesempatan (3 sampai 200 huruf)");
      const before = c.kesempatan;
      c.kesempatan = { t: Date2.now(), by: s.username || "", alasan, sisa: 1 };
      c.riwayatKesempatan = (c.riwayatKesempatan || []).concat([{ t: c.kesempatan.t, by: c.kesempatan.by, alasan }]).slice(-20);
      try {
        SRB.db.save();
      } catch (e) {
        c.kesempatan = before;
        c.riwayatKesempatan.pop();
        throw e;
      }
      return c;
    };
    SRB.cabutKesempatanBon = (id) => {
      if (!SRB.canGudang()) throw new Error("Kesempatan BON diubah oleh Kepala Toko");
      const c = (SRB.db.get().customers || []).find((x) => x.id === id);
      if (!c || !c.kesempatan || !(c.kesempatan.sisa > 0)) throw new Error("Pelanggan ini tidak punya kesempatan BON aktif");
      c.kesempatan.sisa = 0;
      c.kesempatan.dicabut = Date2.now();
      SRB.db.save();
      return c;
    };
    SRB.saveCustomer = (o) => {
      const db = SRB.db.get(), s = SRB.session();
      if (!s) throw new Error("Login dahulu");
      if (!Array.isArray(db.customers)) db.customers = SRB.legacyCustomers(db);
      const nama = String(o.nama || "").trim().replace(/\s+/g, " "), alamat = String(o.alamat || "").trim(), key = SRB.custKey(nama);
      if (!nama || nama.length > 120) throw new Error("Nama pelanggan wajib diisi (maksimal 120 karakter)");
      if (!key || key === "umum") throw new Error('Nama pelanggan tidak boleh "Umum" atau tanpa huruf / angka');
      if (alamat.length > 300) throw new Error("Alamat maksimal 300 karakter");
      let telepon = String(o.telepon || "").trim();
      if (telepon) {
        const ph = SRB.phoneCheck(telepon, { required: true });
        if (!ph.valid) throw new Error(ph.error);
        telepon = ph.national;
      }
      const same = db.customers.find((c2) => SRB.custKey(c2.nama) === key && c2.id !== o.id);
      if (same) throw new Error('Nama "' + same.nama + '" sudah terdaftar. Beri pembeda pada nama (mis. tambahkan nama jalan atau toko).');
      let c = o.id ? db.customers.find((x) => x.id === o.id) : null;
      if (o.id && !c) throw new Error("Pelanggan tidak ditemukan");
      const before = c ? JSON.stringify(c) : null, stamped = [];
      if (c) {
        if (SRB.custKey(c.nama) !== key) {
          if (!SRB.canGudang()) throw new Error("Nama pelanggan diganti oleh Kepala Toko");
          db.tx.forEach((x) => {
            if (x.pelangganId === void 0 && SRB.custKey(x.pelanggan) === SRB.custKey(c.nama)) {
              x.pelangganId = c.id;
              stamped.push(x);
            }
          });
        }
        c.nama = nama;
        c.telepon = telepon;
        c.alamat = alamat;
      } else {
        c = { id: SRB.nextCustId(db.customers), nama, telepon, alamat, dibuat: Date2.now(), by: s.username };
        db.customers.push(c);
      }
      try {
        SRB.db.save();
      } catch (e) {
        if (before) {
          Object.assign(c, JSON.parse(before));
          stamped.forEach((x) => {
            delete x.pelangganId;
          });
        } else db.customers.pop();
        throw e;
      }
      return c;
    };
    SRB.izinList = () => {
      const db = SRB.db.get();
      if (!Array.isArray(db.izin)) db.izin = [];
      return db.izin;
    };
    SRB.izinPending = () => SRB.izinList().filter((z) => z.status === "menunggu");
    SRB.izinById = (id) => SRB.izinList().find((z) => z.id === id);
    SRB.mintaIzinHarga = (o) => {
      const s = SRB.session();
      if (!s) throw new Error("Login dahulu");
      o = o || {};
      const list = SRB.izinList(), t = Date2.now(), alasan = String(o.alasan || "").trim().slice(0, 120);
      let z;
      if (o.jenis === "bon") {
        const c = (SRB.db.get().customers || []).find((x) => x.id === o.cid);
        if (!c) throw new Error("Pilih pelanggan terdaftar dahulu");
        const kr = SRB.bonCredit(c);
        if (kr.layak) throw new Error("Pelanggan ini masih layak BON, tidak perlu izin");
        if (kr.kesempatan) throw new Error("Pelanggan ini sudah punya kesempatan BON dari Kepala Toko");
        z = { jenis: "bon", cid: c.id, nama: c.nama, kat: kr.k, skor: kr.score, owed: kr.owed };
      } else if (o.jenis === "diskon") {
        const sub = o.sub, diskon = o.diskon;
        if (!Number.isSafeInteger(sub) || sub <= 0 || !Number.isSafeInteger(diskon) || diskon <= 0 || diskon >= sub) throw new Error("Potongan harus rupiah bulat, lebih dari 0, dan kurang dari subtotal");
        z = { jenis: "diskon", sub, diskon };
      } else {
        const p = SRB.P(o.pid);
        if (!p || p.aktif === false) throw new Error("Barang tidak ditemukan");
        const u = SRB.unitOf(p, o.unit);
        if (!u) throw new Error("Satuan jual tidak tersedia");
        if (!Number.isSafeInteger(o.harga) || o.harga <= 0 || o.harga >= u.harga) throw new Error("Harga yang diminta harus rupiah bulat dan di bawah harga normal " + SRB.rp(u.harga));
        if (o.harga < SRB.minHargaUnit(p, u)) throw new Error("Harga terlalu rendah: tidak boleh di bawah harga modal" + (u.dasar && SRB.hargaMinSet(p) ? " / harga minimum " + SRB.rp(SRB.minHarga(p)) : ""));
        z = { jenis: "harga", pid: p.id, nama: p.nama, sku: p.sku, unit: u.satuan, normal: u.harga, harga: o.harga, qty: Number.isFinite(o.qty) ? SRB.round2(o.qty) : void 0 };
      }
      list.forEach((x) => {
        if (x.kasir === s.username && x.status === "menunggu" && x.jenis === z.jenis && (z.jenis === "diskon" || z.jenis === "bon" && x.cid === z.cid || x.pid === z.pid && x.unit === z.unit)) x.status = "batal";
      });
      const n = list.reduce((m, x) => Math.max(m, parseInt(String(x.id).slice(2), 10) || 0), 0) + 1;
      Object.assign(z, { id: "IZ" + String(n).padStart(4, "0"), t, kasir: s.username, kasirNama: s.nama || s.username, status: "menunggu" }, alasan ? { alasan } : {});
      list.push(z);
      if (list.length > 300) list.splice(0, list.length - 300);
      SRB.db.save();
      return z;
    };
    SRB.putuskanIzin = (id, setuju, catatan) => {
      if (!SRB.isKepala()) throw new Error("Persetujuan harga kasir dilakukan oleh Kepala Toko");
      const z = SRB.izinById(id);
      if (!z) throw new Error("Permintaan tidak ditemukan");
      if (z.status !== "menunggu") throw new Error("Permintaan ini sudah " + z.status);
      z.status = setuju ? "disetujui" : "ditolak";
      z.oleh = (SRB.session() || {}).username;
      z.tPutus = Date2.now();
      if (catatan) z.catatan = String(catatan).trim().slice(0, 120);
      if (setuju && z.jenis === "bon") {
        const c = (SRB.db.get().customers || []).find((x) => x.id === z.cid);
        if (c) {
          c.kesempatan = { t: Date2.now(), by: z.oleh, alasan: z.alasan || "Disetujui dari permintaan kasir", sisa: 1, izin: z.id };
          c.riwayatKesempatan = (c.riwayatKesempatan || []).concat([{ t: c.kesempatan.t, by: z.oleh, alasan: c.kesempatan.alasan }]).slice(-20);
        }
      }
      SRB.db.save();
      return z;
    };
    SRB.batalIzin = (id) => {
      const z = SRB.izinById(id), s = SRB.session() || {};
      if (!z) return null;
      if (z.kasir !== s.username) throw new Error("Bukan permintaan Anda");
      if (z.status === "menunggu" || z.status === "disetujui") {
        z.status = "batal";
        SRB.db.save();
      }
      return z;
    };
    const izinOk = /* @__PURE__ */ __name((id, kasir, cek) => {
      const z = id && SRB.izinById(id);
      return z && z.status === "disetujui" && z.kasir === kasir && cek(z) ? z : null;
    }, "izinOk");
    SRB.checkout = (o) => {
      const db = SRB.db.get(), lines = [];
      if (!SRB.session()) throw new Error("Login dahulu untuk menyimpan transaksi");
      if (SRB.isKepala()) throw new Error("Penjualan dilakukan oleh kasir");
      if (!Array.isArray(o.items)) throw new Error("Daftar barang tidak valid");
      const ids = /* @__PURE__ */ new Set(), need = /* @__PURE__ */ new Map(), pakaiIzin = [];
      if (!o.items.length) throw new Error("Keranjang masih kosong");
      for (const it of o.items) {
        const p = SRB.P(it.pid);
        if (!p || p.aktif === false) throw new Error("Barang tidak ditemukan atau tidak aktif");
        const u = SRB.unitOf(p, it.unit);
        if (!u) throw new Error('Satuan jual "' + it.unit + '" tidak tersedia untuk ' + p.nama);
        const warnaList = Array.isArray(p.warna) ? p.warna : [], warna = String(it.warna || "").trim();
        if (warnaList.length && !warnaList.includes(warna)) throw new Error('Pilih warna untuk "' + p.nama + '"');
        if (!warnaList.length && warna) throw new Error('Barang "' + p.nama + '" tidak punya pilihan warna');
        const key = p.id + "|" + u.satuan + "|" + warna;
        if (ids.has(key)) throw new Error("Barang ganda dalam transaksi");
        ids.add(key);
        if (!Number.isFinite(it.qty) || !(it.qty > 0)) throw new Error('Jumlah "' + p.nama + '" tidak valid');
        if (Math.abs(it.qty * 100 - Math.round(it.qty * 100)) > 1e-5) throw new Error("Jumlah maksimal dua angka desimal");
        if (!SRB.isDecimalName(u.satuan) && !Number.isInteger(it.qty)) throw new Error('Jumlah "' + p.nama + '" harus bilangan bulat (satuan ' + u.satuan + ")");
        const base = SRB.round2(it.qty * u.isi), total2 = SRB.round2((need.get(p.id) || 0) + base);
        need.set(p.id, total2);
        if (total2 > p.stok + 1e-9) throw new Error('Stok "' + p.nama + '" tidak cukup (sisa ' + SRB.stokText(p) + ")");
        if (warna) {
          const wk = p.id + "|" + warna, wt = SRB.round2((need.get(wk) || 0) + base);
          need.set(wk, wt);
          if (wt > SRB.stokW(p, warna) + 1e-9) throw new Error("Stok warna " + warna + ' untuk "' + p.nama + '" tidak cukup (sisa ' + SRB.num(SRB.stokW(p, warna)) + " " + p.satuan + ")");
        }
        let harga = u.harga;
        if (it.harga !== void 0 && it.harga !== null) {
          if (!Number.isSafeInteger(it.harga) || it.harga <= 0 || it.harga > u.harga) throw new Error('Harga "' + p.nama + '" harus rupiah bulat dan tidak melebihi harga normal');
          if (!SRB.isOwner()) {
            const z = izinOk(it.izin, (SRB.session() || {}).username, (z2) => z2.jenis === "harga" && z2.pid === p.id && z2.unit === u.satuan && z2.harga === it.harga);
            if (!z) throw new Error('Harga "' + p.nama + '" belum disetujui Kepala Toko. Tekan "Ubah harga" lalu tunggu persetujuan.');
            pakaiIzin.push(z);
          } else if (it.harga < SRB.minHargaUnit(p, u)) throw new Error('Harga "' + p.nama + '" terlalu rendah' + (SRB.isOwner() ? "" : u.dasar && SRB.hargaMinSet(p) ? ". Harga minimum barang ini " + SRB.rp(SRB.minHarga(p)) : ". Kasir maksimal " + Math.round(SRB.MAX_DISKON_KASIR * 100) + "% di bawah harga normal dan tidak di bawah harga modal"));
          harga = it.harga;
        }
        const line = [p.id, SRB.round2(it.qty), harga, u.dasar ? p.harga_beli : SRB.round2(p.harga_beli * u.isi), p.nama + (warna ? " \xB7 Warna " + warna : ""), u.satuan, p.sku, p.kategori || "Lainnya"];
        if (!u.dasar || warna) line.push(u.isi);
        if (warna) line.push(warna);
        lines.push(line);
      }
      const sub = lines.reduce((a, l) => a + Math.round(l[1] * l[2]), 0);
      let diskon = Math.max(0, Math.min(o.diskon || 0, SRB.isOwner() ? sub : sub - 1)), ongkir = Math.max(0, o.ongkir || 0);
      if (diskon > 0 && !SRB.isOwner()) {
        const z = izinOk(o.izinDiskon, (SRB.session() || {}).username, (z2) => z2.jenis === "diskon" && z2.diskon === diskon && z2.sub === sub);
        if (!z) throw new Error("Potongan " + SRB.rp(diskon) + ' belum disetujui Kepala Toko. Tekan "Minta persetujuan" pada potongan.');
        pakaiIzin.push(z);
      }
      const total = sub - diskon + ongkir;
      if (![sub, diskon, ongkir, total].every(Number.isSafeInteger) || total <= 0) throw new Error("Total transaksi harus berupa rupiah bulat dan lebih dari 0");
      const nanti = o.metode === "T" && o.nanti === true;
      if (o.metode === "T" && !nanti && (!Number.isSafeInteger(o.bayar) || !(o.bayar >= total))) throw new Error("Uang diterima harus rupiah bulat dan tidak kurang dari total");
      if (!["T", "B", "Q", "BON"].includes(o.metode)) throw new Error("Metode pembayaran tidak valid");
      const isBon = o.metode === "BON";
      if (isBon && !SRB.session()) throw new Error("Login dahulu untuk membuat BON");
      if (isBon && (!String(o.pelanggan || "").trim() || String(o.pelanggan).trim().toLowerCase() === "umum")) throw new Error("Nama pelanggan BON wajib diisi");
      if (isBon) {
        const phone = SRB.phoneCheck(o.telepon, { required: true, mobileOnly: true });
        if (!phone.valid) throw new Error(phone.error);
      }
      if (!Array.isArray(db.customers)) db.customers = SRB.legacyCustomers(db);
      let cust = null, newCust = null;
      const nm = String(o.pelanggan || "").trim().replace(/\s+/g, " ");
      if (nm && SRB.custKey(nm) !== "umum") {
        if (nm.length > 120) throw new Error("Nama pelanggan maksimal 120 karakter");
        const same = db.customers.find((c) => SRB.custKey(c.nama) === SRB.custKey(nm));
        if (o.pelangganId) {
          cust = db.customers.find((c) => c.id === o.pelangganId);
          if (!cust || SRB.custKey(cust.nama) !== SRB.custKey(nm)) throw new Error("Pelanggan terpilih tidak cocok. Pilih ulang dari daftar pelanggan.");
        } else if (same) throw new Error('Pelanggan "' + same.nama + '" sudah terdaftar. Pilih dari daftar, atau beri pembeda pada nama pelanggan baru (mis. tambahkan nama jalan atau toko).');
        else newCust = { id: SRB.nextCustId(db.customers), nama: nm, telepon: "", alamat: "", dibuat: Date2.now(), by: (SRB.session() || {}).username || "kasir" };
      }
      let pakaiKesempatan = false;
      if (isBon && cust) {
        const kr = SRB.bonCredit(cust);
        if (!kr.layak && !SRB.isOwner()) {
          if (kr.kesempatan) pakaiKesempatan = true;
          else throw new Error("Pelanggan ini kategori " + kr.k + " (skor " + kr.score + '), tidak layak BON. Minta izin Kepala Toko dahulu (tombol "Minta izin BON" di kasir).');
        }
      }
      const nonTunai = o.metode === "B" || o.metode === "Q", lunas = !isBon && (nonTunai ? !!o.konfirmasi : !nanti);
      if (nonTunai && lunas && String(o.ref || "").trim().length < 4) throw new Error("Referensi pembayaran wajib diisi (min. 4 karakter) bila dana sudah masuk");
      const sales = String(o.sales || "").trim(), po = String(o.po || "").trim();
      if (sales.length > 40 || po.length > 40) throw new Error("Nama sales dan nomor PO / SO maksimal 40 karakter");
      if (o.faktur !== void 0 && !["non", "pajak"].includes(o.faktur)) throw new Error("Jenis faktur tidak valid");
      const s = SRB.session() || {}, t = Date2.now();
      const tx = { no: SRB.nextNota(t), t, kasir: s.username || "kasir", pelanggan: (o.pelanggan || "").trim() || "Umum", metode: o.metode, bayar: o.metode === "T" ? nanti ? 0 : o.bayar : lunas ? total : 0, lunas, ref: (o.ref || "").trim(), diskon, ongkir, alamat: ongkir > 0 ? o.alamat || "" : "", total, items: lines };
      if (sales) tx.sales = sales;
      if (po) tx.po = po;
      if (o.faktur === "pajak") tx.faktur = "pajak";
      if (pakaiIzin.length) {
        tx.izin = pakaiIzin.map((z) => ({ id: z.id, jenis: z.jenis, oleh: z.oleh }));
        pakaiIzin.forEach((z) => {
          z.status = "terpakai";
          z.nota = tx.no;
        });
      }
      const active = db.openShifts.find((a) => !a.closedAt);
      if (active) tx.shiftId = active.id;
      if (isBon) {
        const awal = Number(o.bayar || 0);
        if (!Number.isSafeInteger(total) || total <= 0 || !Number.isSafeInteger(awal) || awal < 0 || awal >= total) throw new Error("Pembayaran awal BON harus kurang dari total dan berupa rupiah bulat");
        const m = o.bonMetode || "T";
        SRB.validateBonMethod(m, o.ref, awal);
        const tenor = o.tenor === void 0 || o.tenor === null || o.tenor === "bulan" ? 0 : Number(o.tenor);
        if (!Number.isInteger(tenor) || tenor < 0 || tenor > 4) throw new Error("Tenor BON harus 1 bulan atau 1 sampai 4 minggu");
        tx.bon = { telepon: SRB.phoneCheck(o.telepon, { required: true, mobileOnly: true }).national, due: SRB.bonDue(t, tenor), payments: [], copies: JSON.parse(JSON.stringify(SRB.bonCopies())) };
        tx.bayar = awal;
        if (awal) tx.bon.payments.push(Object.assign({ id: tx.no + "-C01", t, amount: awal, metode: m, ref: String(o.ref || "").trim(), by: tx.kasir, before: total, after: total - awal }, active ? { shiftId: active.id } : {}));
      }
      const target = cust || newCust, prevCust = cust ? JSON.stringify(cust) : null;
      if (target) {
        tx.pelangganId = target.id;
        if (cust) tx.pelanggan = cust.nama;
        if (isBon) target.telepon = SRB.phoneCheck(o.telepon, { required: true, mobileOnly: true }).national;
        if (ongkir > 0 && String(o.alamat || "").trim()) target.alamat = String(o.alamat).trim().slice(0, 300);
      }
      if (newCust) db.customers.push(newCust);
      if (pakaiKesempatan) {
        cust.kesempatan.sisa = 0;
        cust.kesempatan.dipakai = { t, no: tx.no };
        tx.bon.kesempatan = { t: cust.kesempatan.t, by: cust.kesempatan.by, alasan: cust.kesempatan.alasan };
      }
      lines.forEach((l) => {
        const p = SRB.P(l[0]);
        p.stok = SRB.round2(p.stok - SRB.lineBase(l));
        SRB.moveWarna(p, l[9], -SRB.lineBase(l), true);
      });
      if (!isBon && lunas) tx.lunasInfo = Object.assign({ t, by: s.username }, active ? { shiftId: active.id } : {});
      db.tx.push(tx);
      try {
        SRB.db.save();
      } catch (e) {
        if (newCust) db.customers.pop();
        if (prevCust) Object.assign(cust, JSON.parse(prevCust));
        db.tx.pop();
        lines.forEach((l) => {
          const p = db.products.find((x) => x.id === l[0]);
          p.stok = SRB.round2(p.stok + SRB.lineBase(l));
          SRB.moveWarna(p, l[9], SRB.lineBase(l));
        });
        throw new Error("Transaksi dibatalkan: data gagal disimpan (penyimpanan penuh?). Stok tidak berubah.");
      }
      return tx;
    };
    SRB.counted = (x) => !x.batal && (x.metode === "BON" || x.lunas !== false);
    SRB.confirmPayment = (no, ref, bukti, uang) => {
      if (bukti != null && bukti !== "" && (typeof bukti !== "string" || bukti.length > 22e4 || !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(bukti))) throw new Error("Foto bukti terlalu besar atau bukan gambar");
      const tx = SRB.db.get().tx.find((x) => x.no === no);
      if (!tx) throw new Error("Nota tidak ditemukan");
      if (tx.batal) throw new Error("Nota sudah dibatalkan");
      if (tx.metode === "BON") throw new Error("Gunakan menu BON untuk mencatat cicilan");
      if (tx.lunas !== false) throw new Error("Nota ini sudah lunas");
      const tunai = tx.metode === "T", active = SRB.db.get().openShifts.find((a) => !a.closedAt);
      if (tunai) {
        if (!Number.isSafeInteger(uang) || uang < tx.total) throw new Error("Uang diterima harus rupiah bulat dan tidak kurang dari total");
        if (!active) throw new Error("Buka kasir dahulu, uang tunai masuk ke laci kasir");
      } else if (String(ref || "").trim().length < 4) throw new Error("Referensi pembayaran wajib diisi (min. 4 karakter)");
      const s = SRB.session() || {};
      tx.lunas = true;
      tx.bayar = tunai ? uang : tx.total;
      if (!tunai) tx.ref = String(ref).trim();
      tx.lunasInfo = { t: Date2.now(), by: s.username || "" };
      if (bukti) tx.bukti = bukti;
      if (active) tx.lunasInfo.shiftId = active.id;
      SRB.db.save();
      return tx;
    };
    SRB.bonDue = (t, minggu) => {
      if (minggu) {
        const e = new Date2(t);
        e.setDate(e.getDate() + 7 * minggu);
        e.setHours(23, 59, 59, 999);
        return +e;
      }
      const x = new Date2(t), day = x.getDate();
      x.setDate(1);
      x.setMonth(x.getMonth() + 1);
      const last = new Date2(x.getFullYear(), x.getMonth() + 1, 0).getDate();
      x.setDate(Math.min(day, last));
      x.setHours(23, 59, 59, 999);
      return +x;
    };
    SRB.bonCopies = () => SRB.settings().bonCopies || [
      { warna: "Putih", penerima: "Pelanggan" },
      { warna: "Merah", penerima: "Arsip toko" },
      { warna: "Kuning", penerima: "Administrasi" }
    ];
    SRB.bonPaid = (tx) => tx.bon.payments.reduce((a, p) => a + p.amount, 0);
    SRB.bonBalance = (tx) => tx.batal ? 0 : Math.max(0, tx.total - SRB.bonPaid(tx));
    SRB.bonStatus = (tx) => tx.batal ? "BATAL" : !SRB.bonBalance(tx) ? "LUNAS" : Date2.now() > tx.bon.due ? "TERLAMBAT" : "BELUM LUNAS";
    SRB.validateBonMethod = (m, ref, amount) => {
      if (!["T", "B", "Q"].includes(m)) throw new Error("Metode cicilan tidak valid");
      if (amount > 0 && m !== "T" && String(ref || "").trim().length < 4) throw new Error("Referensi transfer / QRIS minimal 4 karakter");
    };
    SRB.bonReceipts = (from, to) => SRB.db.get().tx.filter((x) => x.metode === "BON" && !x.batal).flatMap((x) => x.bon.payments.map((p) => Object.assign({ no: x.no, pelanggan: x.pelanggan }, p))).filter((p) => p.t > from && p.t < to);
    SRB.receiveBon = (no, o) => {
      const session = SRB.session();
      if (!session || !["owner", "kepala", "kasir"].includes(session.role)) throw new Error("Penerimaan BON dilakukan oleh Kepala Toko atau kasir");
      SRB.db.reload();
      const db = SRB.db.get(), tx = db.tx.find((x) => x.no === no);
      if (!tx || tx.metode !== "BON" || !tx.bon) throw new Error("Nota BON tidak ditemukan");
      if (tx.batal) throw new Error("Nota sudah dibatalkan");
      const before = SRB.bonBalance(tx), amount = Number(o.amount), n = tx.bon.payments.length;
      if (!before) throw new Error("BON sudah lunas");
      if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error("Nominal harus rupiah bulat dan lebih dari nol");
      if (n >= 4) throw new Error("Maksimal 4 kali pembayaran per nota");
      if (n === 3 && amount < before) throw new Error("Pembayaran ke-4 wajib melunasi sisa BON");
      SRB.validateBonMethod(o.metode, o.ref, amount);
      const t = Date2.now(), late = t > tx.bon.due;
      if (late && !String(o.catatan || "").trim()) throw new Error("Lewat jatuh tempo: isi catatan keterlambatan");
      const plan = [{ x: tx, amount: Math.min(amount, before) }];
      let rest = amount - plan[0].amount;
      if (rest > 0) {
        const others = SRB.bonOpenFor(tx).filter((x) => x.no !== tx.no);
        const cap = others.reduce((a, x) => a + SRB.bonBalance(x), before);
        if (amount > cap) throw new Error("Nominal melebihi total sisa BON pelanggan ini (" + SRB.rp(cap) + ")");
        for (const x of others) {
          if (rest <= 0) break;
          const bal = SRB.bonBalance(x), part = Math.min(rest, bal), k = x.bon.payments.length;
          if (k >= 4 || k === 3 && part < bal) throw new Error("Kelebihan bayar tidak bisa dialihkan ke nota " + x.no + " karena nota itu sudah 3 kali dibayar dan sisanya " + SRB.rp(bal) + " harus dilunasi sekaligus");
          plan.push({ x, amount: part });
          rest -= part;
        }
      }
      const active = db.openShifts.find((a) => !a.closedAt), ref = String(o.ref || "").trim(), catatan = String(o.catatan || "").trim(), applied = [];
      const apply = /* @__PURE__ */ __name((x, amt, note) => {
        const b0 = SRB.bonBalance(x), k = x.bon.payments.length;
        const r = { id: x.no + "-C" + String(k + 1).padStart(2, "0"), t, amount: amt, metode: o.metode, ref, by: session.username, before: b0, after: b0 - amt, late: t > x.bon.due, catatan: note };
        if (active) r.shiftId = active.id;
        applied.push({ x, old: { bayar: x.bayar, lunas: x.lunas, lunasInfo: x.lunasInfo } });
        x.bon.payments.push(r);
        x.bayar = SRB.bonPaid(x);
        x.lunas = r.after === 0;
        if (x.lunas) x.lunasInfo = { t, by: session.username };
        return r;
      }, "apply");
      const receipt = apply(tx, plan[0].amount, catatan);
      const alokasi = plan.slice(1).map((pl) => ({ no: pl.x.no, amount: pl.amount, receipt: apply(pl.x, pl.amount, "Kelebihan bayar dari nota " + tx.no + (catatan ? " \xB7 " + catatan : "")) }));
      if (alokasi.length) {
        receipt.diterima = amount;
        receipt.alihKe = alokasi.map((a) => a.no);
      }
      try {
        SRB.db.save();
      } catch (e) {
        applied.reverse().forEach((a) => {
          a.x.bon.payments.pop();
          Object.assign(a.x, a.old);
        });
        throw new Error("Pembayaran gagal disimpan; belum tercatat. Coba lagi.");
      }
      return { tx, receipt, alokasi: alokasi.map((a) => ({ no: a.no, amount: a.amount })) };
    };
    SRB.bonOpenFor = (tx) => {
      const c = SRB.custOf(tx), same = /* @__PURE__ */ __name((x) => c ? x.pelangganId === c.id || x.pelangganId === void 0 && SRB.custKey(x.pelanggan) === SRB.custKey(c.nama) : SRB.custKey(x.pelanggan) === SRB.custKey(tx.pelanggan), "same");
      return SRB.db.get().tx.filter((x) => x.metode === "BON" && !x.batal && x.bon && SRB.bonBalance(x) > 0 && same(x)).sort((a, b) => a.t - b.t || (a.no < b.no ? -1 : 1));
    };
    SRB.shiftWindow = (kasir) => {
      const db = SRB.db.get(), last = db.shift.slice().sort((a, b) => a.to - b.to).pop(), active = db.openShifts.find((x) => !x.closedAt);
      return { from: active ? active.from : last ? last.to : SRB.startOfDay(Date2.now()), to: Date2.now() + 1, last: !!last, shiftId: active ? active.id : null };
    };
    SRB.inShift = (record, range) => {
      if (record.t >= range.to) return false;
      if (record.shiftId) return record.shiftId === range.shiftId;
      return range.last ? record.t > range.from : record.t >= range.from;
    };
    SRB.paymentReceipts = (from, to) => SRB.db.get().tx.filter((x) => x.metode !== "BON" && !x.batal && x.lunas !== false).map((x) => {
      const info = x.lunasInfo || {};
      return { id: x.no + "-PAY", no: x.no, t: info.t === void 0 ? x.t : info.t, by: info.by || x.kasir, shiftId: info.shiftId || (x.metode === "T" && info.t === void 0 ? x.shiftId : void 0), amount: x.total, metode: x.metode, ref: x.ref || "" };
    }).filter((p) => (from === void 0 || p.t >= from) && (to === void 0 || p.t < to));
    SRB.shiftState = (kasir) => {
      const db = SRB.db.get(), range = SRB.shiftWindow(kasir), r = { from: range.from, tunai: 0, transfer: 0, qris: 0, pending: 0, n: 0 };
      r.pending = db.tx.filter((x) => x.metode !== "BON" && x.lunas === false && !x.batal && SRB.inShift(x, range)).length;
      const bon = db.tx.filter((x) => x.metode === "BON" && !x.batal).flatMap((x) => x.bon.payments);
      SRB.paymentReceipts().concat(bon).filter((p) => SRB.inShift(p, range)).forEach((p) => {
        r.n++;
        r[p.metode === "T" ? "tunai" : p.metode === "B" ? "transfer" : "qris"] += p.amount;
      });
      return r;
    };
    SRB.closeShift = (o) => {
      const db = SRB.db.get(), s = SRB.session() || {}, st = SRB.shiftState(s.username), awal = SRB.moneyValue(o.awal), hitung = SRB.moneyValue(o.hitung);
      if (!s.username) throw new Error("Belum login");
      if (!Number.isSafeInteger(awal) || !(awal >= 0)) throw new Error("Uang awal laci tidak valid");
      if (!Number.isSafeInteger(hitung) || !(hitung >= 0) || o.hitung === "" || o.hitung == null) throw new Error("Isi jumlah uang tunai hasil hitung fisik");
      const harus = awal + st.tunai, selisih = Math.round(hitung - harus), catatan = String(o.catatan || "").trim();
      if (selisih !== 0 && catatan.length < 3) throw new Error("Ada selisih " + SRB.rp(selisih) + ". Catatan penyebab wajib diisi");
      const active = db.openShifts.find((a) => !a.closedAt);
      const rec = { id: "S" + Date2.now().toString(36) + Math.random().toString(36).slice(2, 7), kasir: s.username, from: st.from, to: Date2.now(), awal, tunai: st.tunai, transfer: st.transfer, qris: st.qris, pending: st.pending, n: st.n, hitung, selisih, catatan };
      if (active) rec.shiftId = active.id;
      db.shift.push(rec);
      SRB.db.save();
      return rec;
    };
    SRB.voidTx = (no, alasan) => {
      if (!SRB.canGudang()) throw new Error("Nota dibatalkan oleh Kepala Toko");
      const db = SRB.db.get(), tx = db.tx.find((x) => x.no === no);
      if (!tx) throw new Error("Nota tidak ditemukan");
      if (tx.batal) throw new Error("Nota ini sudah dibatalkan");
      if (tx.metode === "BON" && tx.bon.payments.length) throw new Error("BON yang sudah menerima pembayaran tidak bisa dibatalkan. Selesaikan pengembalian dana melalui prosedur toko terlebih dahulu.");
      alasan = (alasan || "").trim();
      if (!alasan) throw new Error("Alasan pembatalan wajib diisi");
      tx.items.forEach((l) => {
        const p = SRB.P(l[0]);
        if (p) {
          const base = SRB.lineBase(l), qty = SRB.round2(p.stok + base);
          p.harga_beli = Math.round((p.stok * p.harga_beli + base * (l[3] / SRB.lineIsi(l))) / qty);
          p.stok = qty;
          SRB.moveWarna(p, l[9], base);
        }
      });
      const s = SRB.session() || {};
      tx.batal = { t: Date2.now(), by: s.username || "", alasan };
      SRB.db.save();
      return tx;
    };
    const applyIn = /* @__PURE__ */ __name((p, qty, hb, warna) => {
      p.stok = SRB.round2(p.stok + qty);
      SRB.moveWarna(p, warna, qty, true);
      if (hb != null && hb !== "") {
        p.harga_beli_terakhir = hb;
        p.harga_beli = Math.round(((p.stok - qty) * p.harga_beli + qty * hb) / p.stok);
      }
    }, "applyIn");
    SRB.approveStockIn = (id) => {
      if (!SRB.canGudang()) throw new Error("Barang masuk diperiksa oleh Kepala Toko");
      const db = SRB.db.get(), m = db.masuk.find((x) => x.id === id);
      if (!m) throw new Error("Catatan Barang Masuk tidak ditemukan");
      if (m.batal) throw new Error("Barang Masuk ini sudah dibatalkan");
      if (!m.pending) throw new Error("Barang Masuk ini sudah di-approve");
      const p = SRB.P(m.pid);
      if (!p) throw new Error("Barang tidak ditemukan");
      applyIn(p, m.qty, m.hb, m.warna);
      const s = SRB.session() || {};
      delete m.pending;
      m.ok = { t: Date2.now(), by: s.username || "" };
      SRB.db.save();
      return m;
    };
    SRB.addStockIn = (o) => {
      const db = SRB.db.get(), p = SRB.P(o.pid);
      if (!p) throw new Error("Pilih barang terlebih dahulu");
      if (!Number.isFinite(o.qty) || !(o.qty > 0)) throw new Error("Jumlah masuk harus lebih dari 0");
      if (Math.abs(o.qty * 100 - Math.round(o.qty * 100)) > 1e-5) throw new Error("Jumlah masuk maksimal dua angka desimal");
      if (!SRB.isDecimalUnit(p) && !Number.isInteger(o.qty)) throw new Error("Jumlah masuk harus bilangan bulat (satuan " + p.satuan + ")");
      o.qty = SRB.round2(o.qty);
      const warna = String(o.warna || "").trim();
      if (SRB.hasWarna(p) && !p.warna.includes(warna)) throw new Error('Pilih warna untuk "' + p.nama + '"');
      if (!SRB.hasWarna(p) && warna) throw new Error('Barang "' + p.nama + '" tidak punya pilihan warna');
      if (o.qty > 1e6) throw new Error("Jumlah masuk tidak wajar (maks 1.000.000)");
      if (o.hb != null && o.hb !== "" && (!Number.isFinite(o.hb) || !(o.hb >= 0) || o.hb > 1e9)) throw new Error("Harga beli tidak wajar (0 \u2013 1.000.000.000)");
      if (o.t !== void 0 && (!Number.isSafeInteger(o.t) || o.t < 0)) throw new Error("Tanggal masuk tidak valid");
      if (o.t && SRB.startOfDay(o.t) > SRB.startOfDay(Date2.now())) throw new Error("Tanggal masuk tidak boleh di masa depan");
      if (o.t && o.t < SRB.addDays(Date2.now(), -366)) throw new Error("Tanggal masuk lebih dari 1 tahun lalu; gunakan Koreksi stok");
      const s = SRB.session() || {};
      if (!SRB.canGudang()) throw new Error("Barang masuk dicatat oleh Kepala Toko");
      if (!o.tunggu) applyIn(p, o.qty, o.hb, warna);
      const sup = (o.supplier || "").trim();
      if (sup && !db.suppliers.includes(sup)) db.suppliers.push(sup);
      const m = { id: "M" + Date2.now().toString(36) + Math.random().toString(36).slice(2, 7), t: o.t || Date2.now(), pid: p.id, qty: o.qty, hb: o.hb != null && o.hb !== "" ? o.hb : p.harga_beli, supplier: sup, sj: (o.sj || "").trim(), cat: (o.cat || "").trim(), by: s.username || "" };
      if (warna) m.warna = warna;
      if (o.tunggu) m.pending = true;
      db.masuk.push(m);
      db.masuk.sort((a, b) => a.t - b.t);
      if (o.tagih && SRB.canGudang() && SRB.tagihMasuk) SRB.tagihMasuk(m, o.tagihHari);
      SRB.db.save();
      return m;
    };
    SRB.voidStockIn = (id, alasan) => {
      if (!SRB.canGudang()) throw new Error("Stok masuk dibatalkan oleh Kepala Toko");
      const db = SRB.db.get(), m = db.masuk.find((x) => x.id === id);
      if (!m) throw new Error("Catatan stok masuk tidak ditemukan");
      if (m.batal) throw new Error("Stok masuk ini sudah dibatalkan");
      alasan = (alasan || "").trim();
      if (!alasan) throw new Error("Alasan pembatalan wajib diisi");
      const p = SRB.P(m.pid);
      if (!p) throw new Error("Barang tidak ditemukan");
      if (m.pending) {
        const s0 = SRB.session() || {};
        m.batal = { t: Date2.now(), by: s0.username || "", alasan };
        SRB.db.save();
        return m;
      }
      if (p.stok < m.qty) throw new Error("Stok sekarang (" + SRB.num(p.stok) + " " + p.satuan + ") lebih sedikit dari jumlah yang dibatalkan (" + SRB.num(m.qty) + "); sebagian sudah terjual. Gunakan Koreksi stok.");
      if (m.warna && SRB.hasWarna(p) && SRB.stokW(p, m.warna) < m.qty) throw new Error("Stok warna " + m.warna + " sekarang (" + SRB.num(SRB.stokW(p, m.warna)) + " " + p.satuan + ") lebih sedikit dari jumlah yang dibatalkan; sebagian sudah terjual. Gunakan Koreksi stok.");
      p.stok = SRB.round2(p.stok - m.qty);
      SRB.moveWarna(p, m.warna, -m.qty);
      const s = SRB.session() || {};
      m.batal = { t: Date2.now(), by: s.username || "", alasan };
      SRB.db.save();
      return m;
    };
    SRB.backupNow = () => {
      SRB.settings().lastBackup = Date2.now();
      SRB.db.save();
      const a = d.createElement("a");
      a.href = URL.createObjectURL(new Blob([SRB.db.exportJSON()], { type: "application/json" }));
      a.download = "cadangan-tb-srb-" + SRB.dayKey(Date2.now()) + ".json";
      d.body.appendChild(a);
      a.click();
      a.remove();
    };
    SRB.adjustStock = (o) => {
      if (!SRB.canGudang()) throw new Error("Koreksi stok dicatat oleh Kepala Toko");
      const db = SRB.db.get(), p = SRB.P(o.pid), s = SRB.session() || {};
      if (!p) throw new Error("Pilih barang terlebih dahulu");
      if (!Number.isFinite(o.delta) || !o.delta) throw new Error("Selisih tidak boleh 0");
      if (Math.abs(o.delta * 100 - Math.round(o.delta * 100)) > 1e-5) throw new Error("Selisih maksimal dua angka desimal");
      if (!SRB.isDecimalUnit(p) && !Number.isInteger(o.delta)) throw new Error("Selisih harus bilangan bulat (satuan " + p.satuan + ")");
      if (p.stok + o.delta < 0) throw new Error("Stok tidak boleh minus");
      const warna = String(o.warna || "").trim();
      if (SRB.hasWarna(p) && !p.warna.includes(warna)) throw new Error('Pilih warna untuk "' + p.nama + '"');
      if (!SRB.hasWarna(p) && warna) throw new Error('Barang "' + p.nama + '" tidak punya pilihan warna');
      if (warna && SRB.stokW(p, warna) + o.delta < -1e-9) throw new Error("Stok warna " + warna + " tidak boleh minus (sisa " + SRB.num(SRB.stokW(p, warna)) + " " + p.satuan + ")");
      if ((o.alasan || "").trim().length < 3) throw new Error("Alasan koreksi wajib diisi (min. 3 huruf)");
      p.stok = SRB.round2(p.stok + o.delta);
      if (warna) SRB.moveWarna(p, warna, o.delta, true);
      const kor = { id: "K" + Date2.now().toString(36) + Math.random().toString(36).slice(2, 7), t: Date2.now(), pid: p.id, delta: o.delta, alasan: (o.alasan || "").trim(), by: s.username || "" };
      if (warna) kor.warna = warna;
      db.koreksi.push(kor);
      SRB.db.save();
    };
    SRB.stokOpname = (o) => {
      if (!SRB.canGudang()) throw new Error("Stok opname dicatat oleh Kepala Toko");
      const db = SRB.db.get(), s = SRB.session() || {}, t = Date2.now(), items = Array.isArray(o && o.items) ? o.items : [], catatan = String(o && o.catatan || "").trim().slice(0, 300);
      if (!items.length) throw new Error("Isi minimal satu hasil hitung fisik");
      if (items.length > 5e3) throw new Error("Daftar opname terlalu panjang");
      const seen = /* @__PURE__ */ new Set(), rows2 = [];
      for (const it of items) {
        const p = SRB.P(it && it.pid);
        if (!p) throw new Error("Barang opname tidak ditemukan");
        const warna = String(it.warna || "").trim();
        if (SRB.hasWarna(p) && !p.warna.includes(warna)) throw new Error('Pilih warna untuk "' + p.nama + '" pada opname');
        if (!SRB.hasWarna(p) && warna) throw new Error('Barang "' + p.nama + '" tidak punya pilihan warna');
        const seenKey = p.id + "|" + warna;
        if (seen.has(seenKey)) throw new Error("Barang ganda dalam opname: " + p.nama + (warna ? " (" + warna + ")" : ""));
        seen.add(seenKey);
        const fisik = Number(it.fisik);
        if (!Number.isFinite(fisik) || fisik < 0 || fisik > 1e6) throw new Error('Hasil hitung "' + p.nama + '" tidak valid');
        if (Math.abs(fisik * 100 - Math.round(fisik * 100)) > 1e-5) throw new Error("Hasil hitung maksimal dua angka desimal");
        if (!SRB.isDecimalUnit(p) && !Number.isInteger(fisik)) throw new Error('Hasil hitung "' + p.nama + '" harus bilangan bulat (satuan ' + p.satuan + ")");
        const sistem = warna ? SRB.stokW(p, warna) : p.stok, row = { pid: p.id, nama: p.nama, satuan: p.satuan, sistem, fisik: SRB.round2(fisik), selisih: SRB.round2(fisik - sistem), nilai: Math.round((fisik - sistem) * (p.harga_beli || 0)) };
        if (warna) row.warna = warna;
        rows2.push(row);
      }
      const id = "OP" + t.toString(36) + Math.random().toString(36).slice(2, 6), label = "Stok opname " + SRB.fmtDate(t) + (catatan ? " \xB7 " + catatan : "");
      const before = [...new Set(rows2.map((r) => r.pid))].map((pid) => {
        const p = SRB.P(pid);
        return [p, p.stok, p.stokWarna ? JSON.parse(JSON.stringify(p.stokWarna)) : void 0];
      }), nKoreksi = db.koreksi.length;
      rows2.forEach((r) => {
        if (!r.selisih) return;
        const p = SRB.P(r.pid);
        p.stok = SRB.round2(p.stok + r.selisih);
        if (r.warna) SRB.moveWarna(p, r.warna, r.selisih, true);
        const k = { id: "K" + t.toString(36) + Math.random().toString(36).slice(2, 7), t, pid: p.id, delta: r.selisih, alasan: label, by: s.username || "", opname: id };
        if (r.warna) k.warna = r.warna;
        db.koreksi.push(k);
      });
      const rec = { id, t, by: s.username || "", catatan, items: rows2, selisihBarang: rows2.filter((r) => r.selisih).length, nilai: rows2.reduce((a, r) => a + r.nilai, 0) };
      if (!Array.isArray(db.opname)) db.opname = [];
      db.opname.push(rec);
      try {
        SRB.db.save();
      } catch (e) {
        before.forEach(([p, v, w2]) => {
          p.stok = v;
          if (w2) p.stokWarna = w2;
        });
        db.koreksi.length = nKoreksi;
        db.opname.pop();
        throw e;
      }
      return rec;
    };
    SRB.ledger = () => {
      const db = SRB.db.get(), ev = [];
      db.masuk.forEach((m) => {
        if (m.pending) return;
        ev.push({ t: m.t, jenis: "masuk", id: m.id, batal: !!m.batal, pid: m.pid, qty: m.qty, ref: m.sj || "-", ket: m.supplier + (m.cat ? " \xB7 " + m.cat : "") + (m.batal ? " \xB7 (dibatalkan)" : ""), by: m.by });
        if (m.batal) ev.push({ t: m.batal.t, jenis: "batal", pid: m.pid, qty: -m.qty, ref: "Batal masuk", ket: m.batal.alasan, by: m.batal.by });
      });
      db.koreksi.forEach((k) => ev.push({ t: k.t, jenis: "koreksi", pid: k.pid, qty: k.delta, ref: "Koreksi", ket: k.alasan, by: k.by }));
      db.tx.forEach((x) => x.items.forEach((l) => {
        const unitNote = SRB.lineIsi(l) !== 1 ? " \xB7 " + SRB.num(l[1]) + " " + l[5] : "";
        ev.push({ t: x.t, jenis: "keluar", pid: l[0], qty: -SRB.lineBase(l), ref: x.no, ket: x.pelanggan + unitNote + (x.batal ? " \xB7 Nota kemudian dibatalkan" : ""), by: x.kasir });
        if (x.batal) ev.push({ t: x.batal.t, jenis: "batal_nota", pid: l[0], qty: SRB.lineBase(l), ref: x.no, ket: "Pembalik nota: " + x.batal.alasan, by: x.batal.by });
      }));
      ev.sort((a, b) => a.t - b.t);
      const sum = /* @__PURE__ */ new Map();
      ev.forEach((e) => sum.set(e.pid, (sum.get(e.pid) || 0) + e.qty));
      const cur = /* @__PURE__ */ new Map();
      db.products.forEach((p) => cur.set(p.id, p.stok - (sum.get(p.id) || 0)));
      ev.forEach((e) => {
        cur.set(e.pid, cur.get(e.pid) + e.qty);
        e.after = cur.get(e.pid);
      });
      return ev;
    };
    SRB.txBetween = (from, to) => SRB.db.get().tx.filter((x) => SRB.counted(x) && x.t >= from && x.t < to);
    SRB.txBarang = (x) => x.total - x.ongkir;
    SRB.txHpp = (x) => x.items.reduce((a, l) => a + l[1] * l[3], 0);
    SRB.lineAmounts = (x) => {
      const gross = x.items.map((l) => Math.round(l[1] * l[2])), sub = gross.reduce((a, n) => a + n, 0);
      if (!sub) return gross.map(() => 0);
      const total = BigInt(sub), net = BigInt(sub - (x.diskon || 0));
      let cumulative = 0n, previous = 0n;
      return gross.map((n) => {
        cumulative += BigInt(n);
        const rounded = (cumulative * net + total / 2n) / total, amount = Number(rounded - previous);
        previous = rounded;
        return amount;
      });
    };
    SRB.sumTx = (list) => list.reduce((a, x) => {
      a.n++;
      a.omzet += SRB.txBarang(x);
      a.laba += SRB.txBarang(x) - SRB.txHpp(x);
      a.baris += x.items.length;
      return a;
    }, { n: 0, omzet: 0, laba: 0, baris: 0 });
    SRB.series = (periode, jumlah) => {
      const now = Date2.now(), buckets = [];
      const mk = /* @__PURE__ */ __name((start, end, label, sub, short, line2) => buckets.push({ start, end, label, sub, short: short || label, line2: line2 || "", href: "riwayat.html?dari=" + SRB.inputDate(start) + "&sampai=" + SRB.inputDate(SRB.addDays(end, -1)), n: 0, omzet: 0, laba: 0, baris: 0 }), "mk");
      if (periode === "harian") for (let i = jumlah - 1; i >= 0; i--) {
        const s = SRB.startOfDay(SRB.addDays(now, -i)), x = new Date2(s);
        mk(s, SRB.addDays(s, 1), HARI[x.getDay()], HARI[x.getDay()] + ", " + SRB.fmtDate(s), HARI[x.getDay()].slice(0, 3), x.getDate() + " " + BLN[x.getMonth()]);
      }
      if (periode === "mingguan") for (let i = jumlah - 1; i >= 0; i--) {
        const s = SRB.addDays(SRB.startOfWeek(now), -7 * i), e = SRB.addDays(s, 7), x = new Date2(s), k = Math.ceil(x.getDate() / 7);
        mk(s, e, "Minggu " + k, "Minggu ke-" + k + " " + BLN_PANJANG[x.getMonth()] + " " + x.getFullYear() + " (" + SRB.fmtDate(s) + " \u2013 " + SRB.fmtDate(SRB.addDays(e, -1)) + ")", "Mg " + k, BLN[x.getMonth()] + " '" + String(x.getFullYear()).slice(2));
      }
      if (periode === "bulanan") for (let i = jumlah - 1; i >= 0; i--) {
        const s = SRB.addMonths(SRB.startOfMonth(now), -i), x = new Date2(s);
        mk(s, SRB.addMonths(s, 1), BLN_PANJANG[x.getMonth()], BLN_PANJANG[x.getMonth()] + " " + x.getFullYear(), BLN[x.getMonth()], String(x.getFullYear()));
      }
      if (periode === "tahunan") {
        const first = new Date2(SRB.db.get().tx[0] ? SRB.db.get().tx[0].t : now).getFullYear(), last = new Date2(now).getFullYear();
        for (let y = first; y <= last; y++) mk(new Date2(y, 0, 1).getTime(), new Date2(y + 1, 0, 1).getTime(), String(y), "Tahun " + y);
      }
      const tx = SRB.db.get().tx.filter(SRB.counted).slice().sort((a, b) => a.t - b.t);
      let bi = 0;
      for (const x of tx) {
        while (bi < buckets.length && x.t >= buckets[bi].end) bi++;
        if (bi >= buckets.length) break;
        const b = buckets[bi];
        if (x.t >= b.start) {
          b.n++;
          b.omzet += SRB.txBarang(x);
          b.laba += SRB.txBarang(x) - SRB.txHpp(x);
          b.baris += x.items.length;
        }
      }
      return buckets;
    };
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
    const catKey = /* @__PURE__ */ __name((k) => {
      const s = String(k || "").toLowerCase();
      return Object.keys(CAT_SVG).find((x) => s.startsWith(x) || x === "steker" && s.includes("steker") || x === "semen" && s.includes("besi") || x === "pipa" && s.includes("kran"));
    }, "catKey");
    SRB.catIcon = (k) => {
      const key = catKey(k);
      return '<span class="cat-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (CAT_SVG[key] || '<rect x="5" y="5" width="14" height="14" rx="2"/>') + "</svg></span>";
    };
    SRB.categoryStats = (from, to) => {
      const st = new Map(SRB.KATEGORI.map((k) => [k, { kategori: k, nota: 0, baris: 0, omzet: 0 }]));
      SRB.txBetween(from, to).forEach((x) => {
        const seen = /* @__PURE__ */ new Set(), amounts = SRB.lineAmounts(x);
        x.items.forEach((l, i) => {
          const p = SRB.P(l[0]), category = l[7] || p && p.kategori || "Lainnya";
          if (!st.has(category)) st.set(category, { kategori: category, nota: 0, baris: 0, omzet: 0 });
          const s = st.get(category);
          s.baris++;
          s.omzet += amounts[i];
          seen.add(category);
        });
        seen.forEach((k) => st.get(k).nota++);
      });
      return [...st.values()].sort((a, b) => b.nota - a.nota || b.omzet - a.omzet);
    };
    SRB.productStats = (from, to) => {
      const st = new Map(SRB.db.get().products.map((p) => [p.id, { p, nota: 0, qty: 0, omzet: 0 }]));
      SRB.txBetween(from, to).forEach((x) => {
        const amounts = SRB.lineAmounts(x);
        x.items.forEach((l, i) => {
          const s = st.get(l[0]);
          if (s) {
            s.nota++;
            s.qty = SRB.round2(s.qty + SRB.lineBase(l));
            s.omzet += amounts[i];
          }
        });
      });
      return [...st.values()].filter((s) => s.p.aktif !== false || s.nota > 0).sort((a, b) => b.nota - a.nota || b.omzet - a.omzet);
    };
    SRB.pendingPayments = () => SRB.db.get().tx.filter((x) => !x.batal && x.metode !== "BON" && x.lunas === false);
    SRB.lowStock = () => SRB.db.get().products.filter((p) => p.aktif !== false && p.stok <= p.min).sort((a, b) => a.stok / (a.min || 1) - b.stok / (b.min || 1));
    SRB.csv = (rows2, name) => {
      const body = rows2.map((r) => r.map((v) => '"' + (typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? "'" : "") + String(v == null ? "" : v).replace(/"/g, '""') + '"').join(";")).join("\r\n");
      const a = d.createElement("a");
      a.href = URL.createObjectURL(new Blob(["\uFEFF" + body], { type: "text/csv;charset=utf-8" }));
      a.download = name;
      d.body.appendChild(a);
      a.click();
      a.remove();
    };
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
      "kpi-rp": '<rect x="2.5" y="6.5" width="19" height="11"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9.5v5M18 9.5v5"/>',
      "kpi-kal": '<rect x="3.5" y="5.5" width="17" height="15"/><path d="M3.5 10h17M8 3v4M16 3v4M7.5 14h3M13.5 14h3"/>',
      "kpi-box": '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>',
      "kpi-low": '<path d="M4 4h16v6H4zM6 10v10h12V10"/><path d="M12 13v5M9.5 15.5 12 18l2.5-2.5"/>',
      "people": '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.4c1.9.8 3 2.6 3 5.6"/>',
      "bon-note": '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h3"/><circle cx="15.5" cy="13" r="0"/>',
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
    SRB.icon = (n, s) => '<svg class="ic" width="' + (s || 18) + '" height="' + (s || 18) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[n] || "") + "</svg>";
    let toastTimer = null;
    SRB.toast = (msg, type) => {
      clearTimeout(toastTimer);
      let box = d.getElementById("toasts");
      if (!box) {
        box = d.createElement("div");
        box.id = "toasts";
        d.body.appendChild(box);
      }
      let el = box.firstElementChild;
      if (!el) {
        el = d.createElement("div");
        box.appendChild(el);
      }
      el.className = "toast " + (type || "ok");
      el.setAttribute("role", type === "err" ? "alert" : "status");
      el.textContent = msg;
      toastTimer = setTimeout(() => {
        el.remove();
      }, type === "err" ? 4500 : 1800);
    };
    SRB.me = () => {
      const x = SRB.session();
      return x ? SRB.db.get().users.find((u) => u.username === x.username) : null;
    };
    SRB.avatarInner = (u) => u.foto ? '<img src="' + SRB.esc(u.foto) + '" alt="">' : SRB.esc((u.nama || u.username || "?").trim().charAt(0).toUpperCase());
    SRB.refreshAvatar = () => {
      const el = d.getElementById("who-av"), u = SRB.me();
      if (el && u) {
        el.innerHTML = SRB.avatarInner(u);
        el.title = u.nama;
      }
    };
    SRB.setFoto = (url) => {
      const u = SRB.me();
      if (!u) return;
      if (url) u.foto = url;
      else delete u.foto;
      SRB.db.save();
      SRB.refreshAvatar();
    };
    SRB.avatarFromFile = (file) => new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onerror = rej;
      fr.onload = () => {
        const im = new Image();
        im.onerror = rej;
        im.onload = () => {
          const n = 256, k = Math.min(im.width, im.height), c = d.createElement("canvas");
          c.width = c.height = n;
          const x = c.getContext("2d");
          x.fillStyle = "#fff";
          x.fillRect(0, 0, n, n);
          x.drawImage(im, (im.width - k) / 2, (im.height - k) / 2, k, k, 0, 0, n, n);
          res(c.toDataURL("image/jpeg", 0.88));
        };
        im.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
    SRB.reduceMotion = () => !!(w.matchMedia && w.matchMedia("(prefers-reduced-motion: reduce)").matches);
    SRB.countUp = (el, to, fmt, ms) => {
      fmt = fmt || String;
      const from = el._cv || 0;
      el._cv = to;
      cancelAnimationFrame(el._raf);
      if (SRB.reduceMotion() || from === to) {
        el.textContent = fmt(to);
        return;
      }
      const t0 = performance.now(), dur = ms || 700;
      const step = /* @__PURE__ */ __name((now) => {
        const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        el.textContent = fmt(Math.round(from + (to - from) * e));
        if (k < 1) el._raf = requestAnimationFrame(step);
      }, "step");
      el._raf = requestAnimationFrame(step);
    };
    SRB.pop = (el) => {
      if (!el) return;
      el.classList.remove("pop");
      void el.offsetWidth;
      el.classList.add("pop");
    };
    SRB.scrollRegions = (root) => root.querySelectorAll(".tbl-wrap").forEach((el) => {
      el.tabIndex = 0;
      el.setAttribute("role", "region");
      el.setAttribute("aria-label", "Tabel data, geser ke samping untuk melihat kolom lainnya");
    });
    SRB.modal = (opt) => {
      const ov = d.createElement("div");
      ov.className = "overlay";
      ov.innerHTML = '<div class="modal ' + (opt.wide ? "wide" : "") + (opt.compact ? " compact" : "") + '" role="dialog" aria-modal="true"><div class="modal-h"><h3>' + SRB.esc(opt.title || "") + '</h3><button class="icon-btn" data-x aria-label="Tutup">' + SRB.icon("x") + '</button></div><div class="modal-b"></div><div class="modal-f"></div></div>';
      const b = ov.querySelector(".modal-b"), f = ov.querySelector(".modal-f");
      if (typeof opt.body === "string") b.innerHTML = opt.body;
      else if (opt.body) b.appendChild(opt.body);
      let closed = false;
      const h = { el: ov, body: b, close() {
        if (closed) return;
        closed = true;
        d.removeEventListener("keydown", esc2);
        if (SRB.reduceMotion()) ov.remove();
        else {
          ov.classList.add("closing");
          setTimeout(() => ov.remove(), 220);
        }
        if (opt.onClose) opt.onClose();
      } };
      (opt.actions || []).forEach((a) => {
        const btn = d.createElement("button");
        btn.type = "button";
        btn.className = "btn " + (a.cls || "");
        btn.innerHTML = a.label;
        btn.addEventListener("click", () => {
          if (a.onClick) {
            if (a.onClick(h) === false) return;
          }
          if (a.close !== false) h.close();
        });
        f.appendChild(btn);
      });
      if (!opt.actions || !opt.actions.length) f.remove();
      const esc2 = /* @__PURE__ */ __name((e) => {
        if (e.key === "Escape") h.close();
      }, "esc");
      ov.addEventListener("mousedown", (e) => {
        if (e.target === ov) h.close();
      });
      ov.querySelector("[data-x]").addEventListener("click", h.close);
      SRB.scrollRegions(ov);
      d.addEventListener("keydown", esc2);
      d.body.appendChild(ov);
      return h;
    };
    SRB.confirm = (msg, okLabel) => new Promise((res) => {
      let done = false;
      SRB.modal({ title: "Konfirmasi", compact: true, body: "<p>" + SRB.esc(msg) + "</p>", onClose() {
        if (!done) res(false);
      }, actions: [{ label: "Batal", cls: "ghost", onClick() {
        done = true;
        res(false);
      } }, { label: okLabel || "Lanjutkan", cls: "primary", onClick() {
        done = true;
        res(true);
      } }] });
    });
    SRB.barChart = (el, data, opt) => {
      opt = opt || {};
      const cw = (() => {
        try {
          const cs = getComputedStyle(el);
          return el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        } catch (e) {
          return 0;
        }
      })(), W = opt.w || (cw >= 300 ? Math.round(cw) : 720), two = data.some((x) => x.line2), H = opt.h || 240, L = 56, B = two ? 42 : 30, T = 12, R = 8, fmt = opt.fmt || ((v) => SRB.rp(v));
      const max = Math.max(1, ...data.map((x) => x.value)), step = niceStep(max / 4), top = Math.ceil(max / step) * step || 1;
      const bw = (W - L - R) / Math.max(1, data.length), g = Math.min(14, bw * 0.25);
      const longest = Math.max(...data.map((x) => String(x.label).length)), useShort = longest * 6.2 > bw - 4;
      const every = Math.max(1, Math.ceil(data.length / Math.max(3, Math.min(31, Math.floor((W - L - R) / (useShort ? 40 : Math.max(40, longest * 6.5)))))));
      let s = '<svg viewBox="0 0 ' + W + " " + H + '" class="chart' + (opt.animate === false ? "" : " anim") + '" role="img" preserveAspectRatio="xMidYMid meet">';
      for (let v = 0; v <= top + 1e-4; v += step) {
        const y = T + (H - T - B) * (1 - v / top);
        s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" class="grid"/><text x="' + (L - 6) + '" y="' + (y + 3) + '" text-anchor="end" class="axis">' + short(v) + "</text>";
      }
      data.forEach((x, i) => {
        const h = (H - T - B) * (x.value / top), bx = L + i * bw + g / 2, by = H - B - h, cx = bx + Math.max(2, bw - g) / 2;
        const col = '<rect class="hit" x="' + (L + i * bw) + '" y="' + T + '" width="' + bw + '" height="' + (H - T - B) + '"/><rect style="--i:' + i + '" x="' + bx + '" y="' + by + '" width="' + Math.max(2, bw - g) + '" height="' + Math.max(0, h) + '" rx="3" class="bar' + (opt.last && i === data.length - 1 ? " cur" : "") + '"/>';
        s += x.href ? '<a class="col link" href="' + SRB.esc(x.href) + '" data-hc="bar" data-i="' + i + '" aria-label="' + SRB.esc((x.sub || x.label) + ": " + fmt(x.value) + ". Buka riwayat nota") + '">' + col + "</a>" : '<g class="col" data-hc="bar" data-i="' + i + '">' + col + "</g>";
        if (i % every === 0 || i === data.length - 1 && data.length <= 14) {
          s += '<text x="' + cx + '" y="' + (H - B + 15) + '" text-anchor="middle" class="axis' + (opt.last && i === data.length - 1 ? " cur" : "") + '">' + SRB.esc(useShort ? x.short || x.label : x.label) + "</text>";
          if (x.line2) s += '<text x="' + cx + '" y="' + (H - B + 29) + '" text-anchor="middle" class="axis sub">' + SRB.esc(x.line2) + "</text>";
        }
      });
      const recent = data.slice(-7);
      const mobile = recent.map((x) => {
        const t = "<span>" + SRB.esc(x.label + (x.line2 ? " " + x.line2 : "")) + '</span><meter min="0" max="' + max + '" value="' + x.value + '" aria-label="Penjualan ' + SRB.esc(x.label) + '"></meter><b>' + SRB.esc(fmt(x.value)) + "</b>";
        return "<li>" + (x.href ? '<a href="' + SRB.esc(x.href) + '">' + t + "</a>" : t) + "</li>";
      }).join("");
      el.innerHTML = s + '</svg><ul class="audit-chart" aria-label="Tujuh periode terakhir">' + mobile + "</ul>";
      el._chart = { data, fmt };
      function niceStep(r) {
        const p = Math.pow(10, Math.floor(Math.log10(r || 1))), f = r / p;
        return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
      }
      __name(niceStep, "niceStep");
      function short(v) {
        return v >= 1e9 ? v / 1e9 + " M" : v >= 1e6 ? v / 1e6 + " jt" : v >= 1e3 ? v / 1e3 + " rb" : String(v);
      }
      __name(short, "short");
    };
    SRB.stockBadge = (p) => {
      const sat = " " + (p.satuan || ""), mn = SRB.num(p.min) + sat;
      if (p.stok <= 0) return '<span class="badge red" data-tip="' + SRB.esc("Stok habis \xB7 minimum " + mn + " \xB7 segera restok") + '">Habis</span>';
      if (p.stok <= p.min) return '<span class="badge amber" data-tip="' + SRB.esc("Sisa " + SRB.num(p.stok) + sat + " \xB7 minimum " + mn + (p.stok < p.min ? " \xB7 kurang " + SRB.num(p.min - p.stok) + sat : " \xB7 tepat di batas minimum")) + '">Menipis</span>';
      return '<span class="badge green" data-tip="' + SRB.esc("Sisa " + SRB.num(p.stok) + sat + " \xB7 minimum " + mn + " \xB7 " + SRB.num(p.stok - p.min) + sat + " di atas minimum") + '">Aman</span>';
    };
    SRB.productSpec = (p) => [p.merk && p.merk !== "-" ? p.merk : "", p.jenis, p.ukuran, p.motif].filter(Boolean).join(" \xB7 ");
    SRB.dusInfo = (p) => p.isi_dus ? "1 " + p.satuan + " isi " + p.isi_dus + " pcs" + (p.luas_dus ? " (" + SRB.num(p.luas_dus) + " m\xB2)" : "") : "";
    SRB.tokens = (q) => String(q == null ? "" : q).toLowerCase().split(/[\s,;]+/).filter(Boolean);
    SRB.matchAll = (hay, toks) => {
      hay = String(hay).toLowerCase();
      return toks.every((t) => hay.includes(t));
    };
    SRB.productHay = (p) => [p.nama, p.sku, SRB.skuCompact(p.sku), p.merk, p.jenis, p.ukuran, p.motif, p.kategori].join(" ");
    SRB.matchProduct = (p, toks) => !toks.length || SRB.matchAll(SRB.productHay(p), toks);
    const nk = /* @__PURE__ */ __name((s) => String(s == null ? "" : s).toLowerCase().replace(/\s+/g, " ").trim(), "nk");
    SRB.productKey = (p) => [p.nama, p.merk === "-" ? "" : p.merk, p.jenis, p.ukuran, p.motif].map(nk).join("|");
    SRB.SKU_PREFIX = {
      "cat": "CT",
      "thinner": "TNR",
      "kuas": "KS",
      "granit": "GRT",
      "keramik": "KRM",
      "roofing": "RFG",
      "atap": "ATP",
      "kabel": "KBL",
      "lampu": "LMP",
      "stepnosing": "STP",
      "lem": "LEM",
      "amplas": "AMP",
      "kloset": "KLS",
      "saklar": "SKL",
      "stop kontak": "SKT",
      "steker": "STK",
      "semen": "SMN",
      "besi": "BSI",
      "paku": "PK",
      "pipa": "PPA",
      "kran": "KRN",
      "keran": "KRN",
      "triplek": "TPL",
      "gypsum": "GPS",
      "baut": "BT",
      "sekrup": "SKR",
      "pasir": "PSR",
      "bata": "BTA",
      "genteng": "GTG",
      "seng": "SNG",
      "fitting": "FTG",
      "mcb": "MCB",
      "isolasi": "ISL",
      "dempul": "DPL",
      "plamir": "PLM",
      "meteran": "MTR",
      "gergaji": "GGJ",
      "palu": "PLU",
      "kawat": "KWT",
      "selang": "SLG"
    };
    const skuWords = /* @__PURE__ */ __name((t) => String(t || "").replace(/\([^)]*\)/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/(\d)\/(\d)/g, "$1\xA7$2").split(/[\s/·&+]+/).map((w2) => w2.replace(/§/g, "/")).map((w2) => w2.replace(/[^0-9A-Za-z.,½x/]/g, "")).filter(Boolean), "skuWords");
    const UNIT = /^(kg|gr|g|gram|ons|liter|ltr|l|ml|m|meter|cm|mm|mm²|watt|w|inci|inch|lembar|pcs|roll|isi|per|no\.?|kaleng|pail|sak)$/i;
    SRB.skuPrefix = (p) => {
      const k = String(p.kategori || "").toLowerCase(), j = String(p.jenis || "").toLowerCase(), n = String(p.nama || "").toLowerCase();
      const keys = Object.keys(SRB.SKU_PREFIX).sort((a, b) => b.length - a.length);
      const hit = /* @__PURE__ */ __name((s) => keys.find((x) => s.startsWith(x) || s.split(/[^a-z]+/).includes(x)), "hit");
      const key = (/[&,]| dan /.test(k) ? hit(j) || hit(n) || hit(k) : hit(k) || hit(j)) || "";
      if (key) return { pre: SRB.SKU_PREFIX[key], drop: [key].concat(k.split(/[^a-z]+/)) };
      const w2 = k.replace(/[^a-z]/g, "").toUpperCase() || "BRG";
      return { pre: (w2[0] + w2.slice(1).replace(/[AIUEO]/g, "")).slice(0, 3).padEnd(3, w2[1] || "X"), drop: k.split(/[^a-z]+/) };
    };
    SRB.skuSize = (p) => {
      let u = String(p.ukuran || "").split(/\s\/\s|[·(]/)[0].replace(/½/g, ".5").replace(/¼/g, ".25").replace(/¾/g, ".75").replace(/(\d),(\d)/g, "$1.$2").replace(/no\.?/i, "");
      if (!u.trim()) {
        const m2 = /(\d+(?:[.,]\d+)?)\s*(kg|gr|liter|ltr|ml|watt|m|lubang|inci)\b/i.exec(p.nama || "");
        u = m2 ? m2[1].replace(",", ".") : "";
      }
      const m = u.match(/\d+(?:\.\d+)?(?:\s*[x/]\s*\d+(?:\.\d+)?)?/i);
      return m ? m[0].replace(/\s+/g, "").toUpperCase() : "";
    };
    const skuGroup = /* @__PURE__ */ __name((p) => {
      const { drop } = SRB.skuPrefix(p), size = SRB.skuSize(p), merk = p.merk && p.merk !== "-" ? skuWords(p.merk) : [];
      const lw = merk.map((x) => x.toLowerCase()), sizeTok = String(p.ukuran || "").split(/[\s·/]+/)[0].toLowerCase();
      const num = /* @__PURE__ */ __name((l) => /^\d+([.,]\d+)?½?$/.test(l), "num"), sz = size.toLowerCase(), szTok = sizeTok.replace(/[^0-9a-z.,½x/]/g, "");
      const rest = skuWords(p.nama).filter((w2, i, a) => {
        const l = w2.toLowerCase(), nx = String(a[i + 1] || "");
        if (drop.includes(l) || lw.includes(l) || UNIT.test(l)) return false;
        if (l === szTok || l.replace(",", ".").replace("\xBD", ".5") === sz || num(l) && UNIT.test(nx) || /^\d+$/.test(l) && /^\d+$/.test(nx)) return false;
        return true;
      });
      return merk.concat(rest.filter((w2, i, a) => a.findIndex((x) => x.toLowerCase() === w2.toLowerCase()) === i));
    }, "skuGroup");
    const initials = /* @__PURE__ */ __name((ws) => ws.map((w2) => /\d/.test(w2) ? w2.replace(/,/g, ".").toUpperCase() : w2[0].toUpperCase()).join(""), "initials");
    SRB.makeSkus = (list, keep) => {
      keep = keep || [];
      const used = new Set(keep.map((q) => String(q.sku || "").toUpperCase()));
      const groups = /* @__PURE__ */ new Map();
      list.forEach((p) => {
        const { pre } = SRB.skuPrefix(p), ws = skuGroup(p), key = pre + "|" + ws.map((w2) => w2.toLowerCase()).join(" ");
        if (!groups.has(key)) groups.set(key, { pre, ws, items: [] });
        groups.get(key).items.push(p);
      });
      const known = /* @__PURE__ */ new Map();
      keep.forEach((q) => {
        const { pre } = SRB.skuPrefix(q), key = pre + "|" + skuGroup(q).map((w2) => w2.toLowerCase()).join(" "), m = /^([A-Z]+[A-Z0-9.]*?)(?:-|$)/.exec(String(q.sku || ""));
        if (m && m[1].startsWith(pre) && !known.has(key)) known.set(key, m[1]);
      });
      const taken = /* @__PURE__ */ new Map();
      known.forEach((c, k) => taken.set(c, k));
      const byPre = /* @__PURE__ */ new Map();
      groups.forEach((g, key) => {
        if (!byPre.has(g.pre)) byPre.set(g.pre, []);
        byPre.get(g.pre).push([key, g]);
      });
      byPre.forEach((arr) => {
        const first = /* @__PURE__ */ new Map();
        arr.forEach(([, g]) => {
          const c = initials(g.ws.slice(0, 1));
          first.set(c, (first.get(c) || 0) + 1);
        });
        arr.forEach(([key, g]) => {
          if (known.has(key)) {
            g.code = known.get(key);
            return;
          }
          const one = g.pre + initials(g.ws.slice(0, 1)), all = g.pre + initials(g.ws);
          const free = /* @__PURE__ */ __name((c2) => !taken.has(c2) || taken.get(c2) === key, "free"), cut = /* @__PURE__ */ __name((w2, k) => /\d/.test(w2) ? w2.toUpperCase() : w2.slice(0, k).toUpperCase(), "cut");
          const tries = first.get(initials(g.ws.slice(0, 1))) > 1 ? [] : [one];
          tries.push(all);
          if (g.ws.length) {
            const L = g.ws.length - 1;
            [2, 3].forEach((k) => tries.push(g.pre + initials(g.ws.slice(0, L)) + cut(g.ws[L], k)));
            tries.push(g.pre + cut(g.ws[0], 2) + initials(g.ws.slice(1)));
          }
          let c = tries.find(free), n = 2;
          if (!c) {
            const base = all;
            c = base + n;
            while (!free(c)) c = base + ++n;
          }
          taken.set(c, key);
          g.code = c;
        });
      });
      const out = /* @__PURE__ */ new Map();
      groups.forEach((g) => g.items.forEach((p) => {
        const size = SRB.skuSize(p);
        let sku = g.code + (size ? "-" + size : ""), n = 2;
        const base = sku;
        while (used.has(sku.toUpperCase())) sku = base + (size ? "." : "-") + n++;
        used.add(sku.toUpperCase());
        out.set(p, sku);
      }));
      return out;
    };
    SRB.skuCompact = (s) => String(s || "").toLowerCase().replace(/[\s\-_]/g, "");
    SRB.validateProduct = (x, o) => {
      o = o || {};
      const isN = /* @__PURE__ */ __name((v) => typeof v === "number" && Number.isFinite(v), "isN");
      if (!String(x.nama || "").trim()) return "Nama barang wajib diisi";
      if (String(x.nama).length > 150) return "Nama barang terlalu panjang (maks 150 huruf)";
      if (!isN(x.harga_jual) || x.harga_jual <= 0) return "Harga jual harus lebih dari 0";
      if (!isN(x.harga_beli) || x.harga_beli < 0) return "Harga beli tidak boleh minus";
      if (x.harga_jual > 1e9 || x.harga_beli > 1e9) return "Harga tidak wajar (maks Rp 1.000.000.000)";
      const dec = SRB.isDecimalUnit(x), unit = x.satuan || "pcs";
      for (const [k, lbl] of [["stok", "Stok"], ["min", "Stok minimum"]]) {
        if (x[k] === void 0) continue;
        if (!isN(x[k]) || x[k] < 0) return lbl + " tidak boleh minus";
        if (x[k] > 1e6) return lbl + " tidak wajar (maks 1.000.000)";
        if (!dec && !Number.isInteger(x[k])) return lbl + " harus bilangan bulat (satuan " + unit + ")";
      }
      for (const [k, lbl] of [["isi_dus", "Isi per dus"], ["luas_dus", "Luas per dus"], ["harga_min", "Harga minimum"]]) if (x[k] !== void 0 && (!isN(x[k]) || x[k] < 0)) return lbl + " tidak boleh minus";
      if (x.harga_min > 0 && x.harga_jual > 0 && x.harga_min > x.harga_jual) return "Harga minimum tidak boleh melebihi harga jual";
      if (x.jual !== void 0) {
        if (!Array.isArray(x.jual) || x.jual.length > 6) return "Satuan jual lain maksimal 6";
        const names = /* @__PURE__ */ new Set([nk(unit)]);
        for (const u of x.jual) {
          if (!u || typeof u.satuan !== "string" || !u.satuan.trim() || u.satuan.length > 20) return "Nama satuan jual wajib diisi (maks 20 huruf)";
          if (names.has(nk(u.satuan))) return 'Satuan jual "' + u.satuan + '" ganda';
          names.add(nk(u.satuan));
          if (!isN(u.isi) || u.isi <= 0 || u.isi > 1e5 || Math.abs(u.isi * 100 - Math.round(u.isi * 100)) > 1e-6) return 'Isi satuan "' + u.satuan + '" harus lebih dari 0 (' + unit + ")";
          if (!Number.isSafeInteger(u.harga) || u.harga <= 0 || u.harga > 1e9) return "Harga per " + u.satuan + " harus rupiah bulat lebih dari 0";
        }
      }
      if (x.warna !== void 0 && (!Array.isArray(x.warna) || x.warna.length > 80 || x.warna.some((w2) => typeof w2 !== "string" || !w2.trim() || w2.length > 40) || new Set(x.warna.map(nk)).size !== x.warna.length)) return "Daftar warna tidak valid (maks 80 warna, tanpa nama ganda)";
      if (x.stokWarna !== void 0) {
        if (!SRB.hasWarna(x)) return "Stok per warna hanya untuk barang yang punya pilihan warna";
        if (!x.stokWarna || typeof x.stokWarna !== "object" || Array.isArray(x.stokWarna)) return "Stok per warna tidak valid";
        let sum = 0;
        for (const w2 of Object.keys(x.stokWarna)) {
          const v = x.stokWarna[w2];
          if (!x.warna.includes(w2) || !isN(v) || v < 0) return 'Stok warna "' + w2 + '" tidak valid';
          sum += v;
        }
        if (Math.abs(SRB.round2(sum) - SRB.round2(x.stok)) > 1e-3) return "Jumlah stok semua warna (" + SRB.num(SRB.round2(sum)) + ") harus sama dengan stok barang (" + SRB.num(SRB.round2(x.stok)) + ")";
      }
      const sku = nk(x.sku);
      if (sku && SRB.db.get().products.some((q) => q.id !== o.id && nk(q.sku) === sku)) return "Kode " + x.sku + " sudah dipakai barang lain";
      if (o.dup !== false) {
        const key = SRB.productKey(x), dup = SRB.db.get().products.find((q) => q.id !== o.id && SRB.productKey(q) === key);
        if (dup) return "Barang yang sama (nama, merk, jenis, ukuran, motif) sudah ada: " + dup.sku;
      }
      return null;
    };
    SRB.addProducts = (list) => {
      if (!SRB.canGudang()) throw new Error("Barang baru ditambahkan oleh Kepala Toko");
      const db = SRB.db.get(), added = [], skus = new Set(db.products.map((q) => q.sku)), ids = new Set(db.products.map((q) => q.id));
      let idn = db.products.length + 1;
      const auto = SRB.makeSkus(list.filter((x) => !String(x.sku || "").trim()), db.products.concat(list.filter((x) => String(x.sku || "").trim())));
      list.forEach((x) => {
        const kat = x.kategori || "Lainnya";
        let sku = String(x.sku || "").trim();
        if (!sku) sku = auto.get(x);
        while (ids.has("P" + String(idn).padStart(3, "0"))) idn++;
        const id = "P" + String(idn).padStart(3, "0");
        ids.add(id);
        skus.add(sku);
        added.push(Object.assign({ stok: 0, aktif: true, foto: "" }, x, { id, sku, kategori: kat }));
        SRB.syncStokWarna(added[added.length - 1]);
      });
      db.products.push(...added);
      try {
        SRB.db.save();
      } catch (e) {
        db.products.splice(db.products.length - added.length, added.length);
        PMAP = null;
        throw new Error("Barang gagal disimpan (penyimpanan penuh?). Tidak ada yang ditambahkan.");
      }
      return added;
    };
    SRB.productHistory = (id) => {
      const db = SRB.db.get();
      return { nota: db.tx.filter((x) => x.items.some((l) => l[0] === id)).length, masuk: db.masuk.filter((m) => m.pid === id).length, koreksi: db.koreksi.filter((k) => k.pid === id).length };
    };
    SRB.deleteProduct = (id) => {
      if (!SRB.canGudang()) throw new Error("Barang dihapus oleh Kepala Toko");
      const db = SRB.db.get(), i = db.products.findIndex((q) => q.id === id);
      if (i < 0) throw new Error("Barang tidak ditemukan");
      const h = SRB.productHistory(id);
      if (h.nota + h.masuk + h.koreksi) throw new Error("Barang ini sudah punya riwayat (" + h.nota + " nota, " + h.masuk + " stok masuk, " + h.koreksi + ' koreksi), jadi tidak dihapus agar nota lama tetap utuh. Matikan centang "Barang aktif" untuk menyembunyikannya, atau pakai Pengaturan \u2192 Mulai dari nol.');
      const [p] = db.products.splice(i, 1);
      try {
        SRB.db.save();
      } catch (e) {
        db.products.splice(i, 0, p);
        PMAP = null;
        throw new Error("Gagal menyimpan, barang tidak jadi dihapus");
      }
      return p;
    };
    SRB.parseCSV = (txt) => {
      txt = String(txt == null ? "" : txt).replace(/^\ufeff/, "");
      const first = txt.split(/\r?\n/, 1)[0], delim = [";", ",", "	"].map((c) => [c, first.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
      const rows2 = [];
      let row = [], cur = "", q = false;
      for (let i = 0; i < txt.length; i++) {
        const c = txt[i];
        if (q) {
          if (c === '"') {
            if (txt[i + 1] === '"') {
              cur += '"';
              i++;
            } else q = false;
          } else cur += c;
        } else if (c === '"' && cur === "") q = true;
        else if (c === delim) {
          row.push(cur);
          cur = "";
        } else if (c === "\n" || c === "\r") {
          if (c === "\r" && txt[i + 1] === "\n") i++;
          row.push(cur);
          cur = "";
          rows2.push(row);
          row = [];
        } else cur += c;
      }
      if (cur !== "" || row.length) {
        row.push(cur);
        rows2.push(row);
      }
      return rows2.filter((r) => r.some((x) => String(x).trim() !== ""));
    };
    SRB.parseNum = (s) => {
      s = String(s == null ? "" : s).replace(/rp|\s/gi, "");
      let neg = false;
      if (s[0] === "-") {
        neg = true;
        s = s.slice(1);
      }
      let v;
      if (/^\d+$/.test(s)) v = +s;
      else if (/^\d{1,3}(\.\d{3})+$/.test(s)) v = +s.replace(/\./g, "");
      else if (/^\d+\.\d+$/.test(s)) v = +s;
      else if (/^\d{1,3}(\.\d{3})+,\d+$/.test(s)) v = +s.replace(/\./g, "").replace(",", ".");
      else if (/^\d+,\d+$/.test(s)) v = +s.replace(",", ".");
      else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) v = +s.replace(/,/g, "");
      else return NaN;
      return neg ? -v : v;
    };
    const HC = { prov: {}, opt: {} };
    SRB.hc = { register(type, fn, opt) {
      HC.prov[type] = fn;
      HC.opt[type] = opt || {};
    }, hide() {
      hcHideNow();
    } };
    let hcEl = null, hcCur = null, hcShow = 0, hcHide = 0;
    const hcOK = /* @__PURE__ */ __name(() => !!(w.matchMedia && w.matchMedia("(hover:hover) and (pointer:fine)").matches), "hcOK");
    function hcFind(el) {
      if (!el || !el.closest) return null;
      const t = el.closest("[data-hc],[data-tip],img.thumb,img[data-product-photo]");
      if (!t || hcEl && hcEl.contains(t)) return null;
      return { el: t, type: t.dataset.hc || (t.dataset.tip != null ? "tip" : "thumb") };
    }
    __name(hcFind, "hcFind");
    function hcDisplay(f) {
      if (!hcOK() && f.type !== "tip") {
        hcHideNow();
        return;
      }
      const fn = HC.prov[f.type], o = HC.opt[f.type] || {};
      if (!fn || !d.contains(f.el)) return;
      const html = fn(f.el);
      if (!html) return;
      if (!hcEl) {
        hcEl = d.createElement("div");
        hcEl.id = "hc";
        d.body.appendChild(hcEl);
        hcEl.addEventListener("click", async (e) => {
          if (e.target.closest('[data-hc-act="logout"]') && await SRB.confirm("Keluar dari TB SRB?", "Keluar")) SRB.logout();
        });
      }
      const wasOn = hcEl.classList.contains("on");
      hcEl.innerHTML = html;
      hcEl.className = "hc hc-" + f.type + (o.interactive ? " inter" : "") + (wasOn ? " on" : "");
      hcEl.style.left = "0px";
      hcEl.style.top = "0px";
      const a = (o.anchor ? o.anchor(f.el) : null) || f.el, r = a.getBoundingClientRect(), cw = hcEl.offsetWidth, ch = hcEl.offsetHeight, vw = d.documentElement.clientWidth, vh = w.innerHeight, gap = 8;
      let top = o.place === "top" ? r.top - ch - gap : r.bottom + gap;
      if (o.place === "top" ? top < 8 : top + ch > vh - 8) {
        const alt = o.place === "top" ? r.bottom + gap : r.top - ch - gap;
        if (alt >= 8 && alt + ch <= vh - 8) top = alt;
      }
      top = Math.max(8, Math.min(top, vh - ch - 8));
      const left = Math.max(8, Math.min(r.left + r.width / 2 - cw / 2, vw - cw - 8));
      hcEl.style.left = left + "px";
      hcEl.style.top = top + "px";
      hcCur = f.el;
      requestAnimationFrame(() => hcEl && hcEl.classList.add("on"));
    }
    __name(hcDisplay, "hcDisplay");
    function hcHideNow() {
      clearTimeout(hcShow);
      clearTimeout(hcHide);
      hcCur = null;
      if (hcEl) hcEl.classList.remove("on");
    }
    __name(hcHideNow, "hcHideNow");
    d.addEventListener("mouseover", (e) => {
      if (!hcOK()) return;
      if (hcEl && hcEl.contains(e.target)) {
        clearTimeout(hcHide);
        return;
      }
      const f = hcFind(e.target);
      if (!f) {
        clearTimeout(hcShow);
        if (hcCur) {
          clearTimeout(hcHide);
          hcHide = setTimeout(hcHideNow, 140);
        }
        return;
      }
      clearTimeout(hcHide);
      if (f.el === hcCur) {
        clearTimeout(hcShow);
        return;
      }
      clearTimeout(hcShow);
      const dl2 = (HC.opt[f.type] || {}).delay;
      hcShow = setTimeout(() => hcDisplay(f), hcCur ? 60 : dl2 == null ? 150 : dl2);
    });
    d.addEventListener("mousedown", (e) => {
      if (!(hcEl && hcEl.contains(e.target))) hcHideNow();
    }, true);
    d.addEventListener("keydown", (e) => {
      if (e.key === "Escape") hcHideNow();
    });
    d.addEventListener("focusin", (e) => {
      const f = hcFind(e.target);
      if (f && (f.type === "tip" || f.type === "thumb")) {
        clearTimeout(hcShow);
        hcDisplay(f);
      }
    });
    d.addEventListener("click", (e) => {
      if (hcOK()) return;
      const tip = e.target.closest("[data-tip]");
      if (tip) hcDisplay({ el: tip, type: "tip" });
    });
    d.addEventListener("focusout", (e) => {
      if (hcCur && hcCur === e.target) hcHideNow();
    });
    w.addEventListener("scroll", hcHideNow, true);
    w.addEventListener("resize", hcHideNow);
    w.addEventListener("srb:update", hcHideNow);
    d.documentElement.addEventListener("mouseleave", () => {
      if (hcCur) {
        clearTimeout(hcHide);
        hcHide = setTimeout(hcHideNow, 140);
      }
    });
    SRB.hc.register("tip", (el) => "<div>" + SRB.esc(el.dataset.tip) + "</div>", { delay: 200 });
    SRB.hc.register("thumb", (el) => {
      const c = el.closest(".pcell"), nm = c && c.querySelector("b"), sm = c && c.querySelector("small");
      return '<img class="hc-img" src="' + SRB.esc(el.getAttribute("src")) + '" alt="">' + (nm ? '<div class="hc-t" style="margin-top:8px">' + SRB.esc(nm.textContent) + "</div>" : "") + (sm ? '<div class="hc-s">' + SRB.esc(sm.textContent) + "</div>" : "");
    }, { delay: 250 });
    SRB.hc.register("bar", (el) => {
      const svg = el.closest("svg"), ch = svg && svg.parentNode && svg.parentNode._chart;
      if (!ch) return "";
      const i = +el.dataset.i, x = ch.data[i], pv = i > 0 ? ch.data[i - 1] : null;
      if (!x) return "";
      let h = '<div class="hc-s">' + SRB.esc(x.sub || x.label) + '</div><div class="hc-big num">' + SRB.esc(ch.fmt(x.value)) + "</div>";
      if (pv && pv.value > 0) {
        const dp = (x.value - pv.value) / pv.value * 100;
        h += '<div class="hc-cmp">' + (dp >= 0 ? "+" : "\u2212") + Math.abs(dp).toFixed(1).replace(".", ",") + "% dibanding " + SRB.esc(pv.label) + "</div>";
      }
      if (x.n != null) h += '<div class="hc-sep"></div><div class="hc-r"><span>Jumlah nota</span><b class="num">' + SRB.num(x.n) + '</b></div><div class="hc-r"><span>Rata-rata per nota</span><b class="num">' + SRB.rp(x.n ? x.value / x.n : 0) + "</b></div>";
      if (x.laba != null) h += '<div class="hc-r"><span>Untung kotor</span><b class="num">' + SRB.rp(x.laba) + "</b></div>";
      if (x.href) h += '<div class="hc-sep"></div><div class="hc-s">Klik batang untuk melihat nota periode ini</div>';
      return h;
    }, { delay: 80, place: "top", anchor: /* @__PURE__ */ __name((el) => el.querySelector(".bar"), "anchor") });
    SRB.hc.register("nota", (el) => {
      const tx = SRB.db.get().tx.find((x) => x.no === el.dataset.no);
      if (!tx) return "";
      const rows2 = tx.items.slice(0, 6).map((l) => {
        const p = SRB.P(l[0]);
        return '<div class="hc-r"><span class="hc-n">' + SRB.esc(l[4] || (p ? p.nama : l[0])) + " <small>\xD7 " + SRB.num(l[1]) + " " + SRB.esc(l[5] || (p ? p.satuan : "")) + '</small></span><b class="num">' + SRB.rp(l[1] * l[2]) + "</b></div>";
      }).join("");
      const sisa = tx.items.length - 6;
      return '<div class="hc-t">' + SRB.esc(tx.no) + '</div><div class="hc-s">' + SRB.fmtDT(tx.t) + " \xB7 " + SRB.esc(tx.pelanggan) + " \xB7 kasir " + SRB.esc(tx.kasir) + (tx.batal ? ' \xB7 <b style="color:#b3261e">BATAL</b>' : "") + '</div><div class="hc-sep"></div>' + rows2 + (sisa > 0 ? '<div class="hc-s">+' + sisa + " barang lainnya</div>" : "") + '<div class="hc-sep"></div>' + (tx.diskon > 0 ? '<div class="hc-r"><span>Diskon</span><b class="num">\u2212' + SRB.rp(tx.diskon) + "</b></div>" : "") + (tx.ongkir > 0 ? '<div class="hc-r"><span>Ongkir</span><b class="num">' + SRB.rp(tx.ongkir) + "</b></div>" : "") + '<div class="hc-r"><span><b>Total</b> \xB7 ' + SRB.esc({ T: "Tunai", B: "Transfer Bank", Q: "QRIS" }[tx.metode] || tx.metode) + '</span><b class="num" style="font-size:15px">' + SRB.rp(tx.total) + "</b></div>";
    }, { delay: 250 });
    const NAV = [
      { k: "index", href: "index.html", ic: "grid", t: "Dashboard", roles: ["owner"] },
      // Mode kasir khusus akun kasir: owner tidak membuka kasir / jualan; kasir hanya melihat fitur kasir.
      { k: "kasir", href: "kasir.html", ic: "cart", t: "Kasir", roles: ["kasir"] },
      { k: "tutup", href: "tutup.html", ic: "lock", t: "Buka / Tutup Kasir", roles: ["kasir"] },
      { k: "pelanggan", href: "pelanggan.html", ic: "people", t: "Pelanggan", roles: ["kepala"] },
      { k: "bon", href: "bon.html", ic: "bon-note", t: "BON Pelanggan", roles: ["kepala"] },
      { k: "operasional", href: "operasional.html", ic: "wallet", t: "Uang Toko & Retur", roles: ["kepala"] },
      // Kepala Toko: semua teknis toko. Owner: memantau (dashboard, laporan, riwayat, daftar barang) dan mengatur akun.
      { k: "stok", href: "stok.html", ic: "box", t: "Barang & Stok", roles: ["kepala"] },
      { k: "produk", href: "produk.html", ic: "box", t: "Daftar Barang", roles: ["owner"] },
      { k: "izin", href: "izin.html", ic: "check", t: "Persetujuan Harga", roles: ["kepala", "owner"] },
      { k: "riwayat", href: "riwayat.html", ic: "file", t: "Riwayat Nota", roles: ["owner", "kepala"] },
      { k: "laporan", href: "laporan.html", ic: "chart", t: "Laporan", roles: ["owner"] },
      { k: "pengaturan", href: "pengaturan.html", ic: "sliders", t: "Pengaturan", roles: ["owner"] }
    ];
    SRB.ok = false;
    SRB.icons = (root) => root.querySelectorAll("[data-ic]").forEach((e) => {
      e.innerHTML = SRB.icon(e.dataset.ic, +e.dataset.s || 18);
    });
    SRB.boot = () => {
      const body = d.body, page = body.dataset.page, roles = (body.dataset.roles || "owner,kepala,kasir").split(",");
      const s = SRB.session();
      if (!s) {
        location.replace("login.html");
        return false;
      }
      if (!roles.includes(s.role)) {
        location.replace(SRB.homeOf(s.role));
        return false;
      }
      const st = SRB.settings(), pc = d.getElementById("page-content");
      const shell2 = d.createElement("div");
      shell2.className = "shell";
      shell2.innerHTML = '<aside class="sidebar" id="sidebar"><div class="brand"><div class="logo" id="sb-pin" role="button" tabindex="0" aria-pressed="false" aria-label="Sematkan bilah sisi" title="Sematkan bilah sisi"><img src="assets/logo/logo-srb.png" alt="Logo TB SRB"></div><div class="brand-t"><strong>' + SRB.esc(/^\s*tb\s*srb\s*$/i.test(st.toko.nama || "") || !st.toko.nama ? "TB Sumber Rezeki Berkah" : st.toko.nama) + "</strong><span>" + SRB.esc(st.toko.subjudul || "Material Bangunan dan Kelistrikan") + '</span></div></div><div class="loc"><label>Lokasi Gudang</label><div>' + SRB.icon("pin", 16) + '<span><small class="warehouse-city" title="' + SRB.esc(st.toko.alamat || "") + '">' + SRB.esc(st.toko.alamat || "Alamat gudang belum diisi") + "</small></span></div></div><nav>" + NAV.filter((n) => n.roles.includes(s.role)).map((n) => '<a href="' + n.href + '" class="' + (n.k === page || n.k === "stok" && ["produk", "foto-produk"].includes(page) ? "active" : "") + '" aria-label="' + n.t + '">' + SRB.icon(n.ic, 19) + "<span>" + n.t + "</span></a>").join("") + '</nav><div class="side-foot"><span class="dot"></span> Data tersimpan otomatis<small>Login: ' + SRB.esc(s.nama) + '</small><div class="side-theme"><span>Tampilan</span>' + (w.srbThemeSwitch ? w.srbThemeSwitch() : "") + '</div></div></aside><div class="main"><header class="topbar"><button class="icon-btn only-mobile" id="menu-btn" aria-label="Menu">' + SRB.icon("menu", 22) + "</button><h1>" + SRB.esc(body.dataset.title || "") + '</h1><div class="grow"></div><span class="clock" id="clock"></span><div class="bell-wrap"><button type="button" class="bell" id="bell" aria-label="Notifikasi toko" aria-expanded="false" aria-controls="bell-pop">' + SRB.icon("bell", 20) + '<b id="bell-n" hidden>0</b></button><div class="bell-pop" id="bell-pop" hidden><div class="bell-card"></div></div></div><div class="who" data-hc="user"><strong>' + SRB.esc(s.nama) + "</strong><span>" + SRB.esc(SRB.roleLabel(s.role).toUpperCase()) + '</span></div><span class="avatar" id="who-av"></span><button class="btn ghost sm" id="logout-btn" aria-label="Keluar" title="Keluar">' + SRB.icon("logout", 16) + '<span class="logout-label">Keluar</span></button></header><main class="content" id="content"></main></div>';
      body.insertBefore(shell2, pc);
      shell2.querySelector("#content").appendChild(pc);
      if (SRB.mountMobileNav) SRB.mountMobileNav(NAV, s.role, page);
      if (SRB.db.get().demo) {
        const own = s.role === "owner", tag = own ? "a" : "span";
        shell2.querySelector(".topbar h1").insertAdjacentHTML("afterend", "<" + tag + ' class="demo-badge"' + (own ? ' href="pengaturan.html#zona"' : "") + ' title="Barang dan nota di aplikasi ini adalah data contoh (fiktif)"><span class="dl">DATA CONTOH</span><span class="ds">DEMO</span></' + tag + ">");
      }
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {
      });
      const wh = d.querySelector(".warehouse-city");
      if (wh) {
        const txt = wh.textContent;
        const fit = /* @__PURE__ */ __name(() => {
          wh.classList.remove("marquee");
          wh.textContent = txt;
          const box = wh.parentElement;
          if (!box.clientWidth || wh.scrollWidth - box.clientWidth <= 4) return;
          wh.innerHTML = '<span class="wh-i">' + SRB.esc(txt) + '</span><span class="wh-i" aria-hidden="true">' + SRB.esc(txt) + "</span>";
          const one = wh.firstElementChild.getBoundingClientRect().width;
          wh.style.setProperty("--wh-t", Math.max(8, Math.round(one / 38)) + "s");
          wh.classList.add("marquee");
        }, "fit");
        fit();
        setTimeout(fit, 600);
        w.addEventListener("resize", fit);
        if (w.ResizeObserver) new ResizeObserver(fit).observe(wh.parentElement);
      }
      d.getElementById("logout-btn").addEventListener("click", async () => {
        if (await SRB.confirm("Keluar dari TB SRB?", "Keluar")) SRB.logout();
      });
      SRB.refreshAvatar();
      d.getElementById("menu-btn").addEventListener("click", () => d.getElementById("sidebar").classList.toggle("open"));
      (() => {
        const root = d.documentElement, bar = d.getElementById("sidebar"), pinBtn = d.getElementById("sb-pin"), KEY = "srb-sidebar-pinned";
        let timer = 0;
        const pinned = /* @__PURE__ */ __name(() => root.classList.contains("sb-pinned"), "pinned");
        const setPinned = /* @__PURE__ */ __name((on) => {
          root.classList.toggle("sb-pinned", on);
          root.classList.toggle("sb-rail", !on);
          const label = on ? "Lepas sematan bilah sisi" : "Sematkan bilah sisi";
          pinBtn.setAttribute("aria-pressed", on ? "true" : "false");
          pinBtn.setAttribute("aria-label", label);
          pinBtn.title = label;
          try {
            w.localStorage.setItem(KEY, on ? "1" : "0");
          } catch (_) {
          }
          if (on) bar.classList.remove("peek");
        }, "setPinned");
        const peek = /* @__PURE__ */ __name((on) => {
          clearTimeout(timer);
          if (pinned()) return;
          timer = setTimeout(() => bar.classList.toggle("peek", on), on ? 90 : 220);
        }, "peek");
        let saved = null;
        try {
          saved = w.localStorage.getItem(KEY);
        } catch (_) {
        }
        setPinned(saved === "1");
        bar.addEventListener("mouseenter", () => peek(true));
        bar.addEventListener("mouseleave", () => peek(false));
        bar.addEventListener("focusin", () => peek(true));
        bar.addEventListener("focusout", (e) => {
          if (!bar.contains(e.relatedTarget)) peek(false);
        });
        const desktop = w.matchMedia("(min-width: 861px)");
        const toggle = /* @__PURE__ */ __name((e) => {
          if (!desktop.matches) return;
          e.preventDefault();
          e.stopPropagation();
          setPinned(!pinned());
          if (!pinned() && bar.matches(":hover")) bar.classList.add("peek");
        }, "toggle");
        pinBtn.addEventListener("click", toggle);
        pinBtn.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") toggle(e);
        });
        requestAnimationFrame(() => {
          if (!pinned() && bar.matches(":hover")) bar.classList.add("peek");
        });
        const touch = w.matchMedia("(hover: none), (pointer: coarse)");
        let lastTouch = 0;
        bar.addEventListener("touchstart", () => {
          lastTouch = Date2.now();
        }, { passive: true });
        bar.addEventListener("click", (e) => {
          if (!desktop.matches || pinned()) return;
          const isTouch = touch.matches || Date2.now() - lastTouch < 800;
          if (!isTouch) return;
          if (!bar.classList.contains("peek")) {
            e.preventDefault();
            e.stopPropagation();
            clearTimeout(timer);
            bar.classList.add("peek");
          }
        }, true);
        d.addEventListener("click", (e) => {
          if (bar.classList.contains("peek") && !bar.contains(e.target) && (touch.matches || Date2.now() - lastTouch < 800)) bar.classList.remove("peek");
        });
        bar.addEventListener("mouseleave", () => {
          if (Date2.now() - lastTouch < 800) clearTimeout(timer);
        });
      })();
      const tick = /* @__PURE__ */ __name(() => {
        const n = new Date2();
        d.getElementById("clock").textContent = HARI[n.getDay()] + ", " + SRB.fmtDate(n) + " \xB7 " + SRB.fmtTime(n) + ":" + p2(n.getSeconds());
      }, "tick");
      const bellButton = d.getElementById("bell");
      const bellPanel = d.getElementById("bell-pop");
      function setNotifications(open) {
        bellPanel.hidden = !open;
        bellButton.setAttribute("aria-expanded", String(open));
      }
      __name(setNotifications, "setNotifications");
      const bellWrap = bellButton.closest(".bell-wrap");
      let peekTimer = 0;
      if (bellWrap && w.matchMedia && w.matchMedia("(hover:hover)").matches) {
        bellWrap.addEventListener("pointerenter", (e) => {
          if (e.pointerType === "touch") return;
          clearTimeout(peekTimer);
          if (bellPanel.hidden) {
            bellWrap.classList.add("peek");
            setNotifications(true);
          }
        });
        bellWrap.addEventListener("pointerleave", () => {
          if (!bellWrap.classList.contains("peek")) return;
          clearTimeout(peekTimer);
          peekTimer = setTimeout(() => {
            bellWrap.classList.remove("peek");
            setNotifications(false);
          }, 140);
        });
      }
      bellButton.addEventListener("click", () => {
        if (bellWrap && bellWrap.classList.contains("peek")) {
          bellWrap.classList.remove("peek");
          return;
        }
        setNotifications(bellPanel.hidden);
      });
      d.addEventListener("click", (e) => {
        if (!e.target.closest(".bell-wrap")) setNotifications(false);
      });
      d.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !bellPanel.hidden) {
          setNotifications(false);
          bellButton.focus();
        }
      });
      const bell = /* @__PURE__ */ __name(() => {
        const role = (SRB.session() || {}).role, db = SRB.db.get();
        const masukTunggu = (db.masuk || []).filter((m) => m.pending && !m.batal).length;
        const rows2 = role === "owner" ? [[SRB.pendingPayments().length, "pembayaran belum dikonfirmasi Kepala Toko", "riwayat.html?status=pending"], [SRB.lowStock().length, "barang habis atau menipis", "produk.html?f=perlu"]] : role === "kepala" ? [[SRB.izinPending ? SRB.izinPending().length : 0, "permintaan harga dari kasir", "izin.html"], [SRB.pendingPayments().length, "pembayaran belum dikonfirmasi", "riwayat.html?status=pending"], [masukTunggu, "barang masuk menunggu approve", "stok.html#in"], [SRB.lowStock().length, "barang habis atau menipis", "produk.html?f=perlu"]] : [[SRB.pendingPayments().length, "pembayaran belum dikonfirmasi", ""]];
        const total = rows2.reduce((t, r) => t + r[0], 0), count = d.getElementById("bell-n");
        count.hidden = !total;
        count.textContent = total;
        const row = /* @__PURE__ */ __name((n, text, href) => {
          const inner = '<span class="bp-c' + (n ? "" : " zero") + '">' + n + '</span><span class="bp-t">' + text + "</span>" + (href ? '<span class="bp-go" aria-hidden="true">' + SRB.icon("chevron-right", 16) + "</span>" : "");
          return href ? '<a class="bp-f" href="' + href + '">' + inner + "</a>" : '<span class="bp-f">' + inner + "</span>";
        }, "row");
        bellPanel.querySelector(".bell-card").innerHTML = '<div class="bp-h"><b>Perlu diperiksa</b><span class="bp-sum">' + (total ? total + " hal" : "Aman") + "</span></div>" + rows2.map((r) => row(r[0], r[1], r[2])).join("");
      }, "bell");
      tick();
      bell();
      setInterval(tick, 1e3);
      w.addEventListener("srb:update", bell);
      SRB.hc.register("user", () => {
        const me = SRB.session();
        if (!me) return "";
        const mins = Math.max(0, Math.round((Date2.now() - (me.t || Date2.now())) / 6e4)), dur = mins >= 60 ? Math.floor(mins / 60) + " jam " + mins % 60 + " menit" : mins + " menit";
        const menus = NAV.filter((n) => n.roles.includes(me.role)).map((n) => n.t);
        return '<div class="hc-u"><div class="hc-av">' + SRB.esc((me.nama || "?").trim().charAt(0).toUpperCase()) + '</div><div><div class="hc-t">' + SRB.esc(me.nama) + '</div><span class="badge ' + (me.role === "owner" ? "blue" : me.role === "kepala" ? "green" : "gray") + '">' + SRB.esc(SRB.roleLabel(me.role)) + '</span></div></div><div class="hc-r"><span>Username</span><b>' + SRB.esc(me.username) + "</b></div>" + (me.t ? '<div class="hc-r"><span>Login sejak</span><b>' + SRB.fmtTime(me.t) + " \xB7 " + dur + "</b></div>" : "") + '<div class="hc-h">Akses menu</div><div class="hc-s">' + (me.role === "owner" ? "Semua menu (" + menus.length + " halaman)" : SRB.esc(menus.join(" \xB7 "))) + '</div><button type="button" class="btn sm danger" data-hc-act="logout" style="width:100%;margin-top:10px">' + SRB.icon("logout", 15) + " Keluar</button>";
      }, { interactive: true, delay: 120 });
      (() => {
        const av = d.getElementById("who-av");
        if (!av) return;
        av.setAttribute("role", "button");
        av.tabIndex = 0;
        av.setAttribute("aria-haspopup", "true");
        av.setAttribute("aria-expanded", "false");
        av.title = "Profil saya";
        av.style.cursor = "pointer";
        let pop = null;
        const close = /* @__PURE__ */ __name(() => {
          if (pop) {
            pop.remove();
            pop = null;
          }
          av.setAttribute("aria-expanded", "false");
        }, "close");
        const open = /* @__PURE__ */ __name(() => {
          const me = SRB.session(), u = SRB.me();
          if (!me) return;
          const isOwner = me.role === "owner", shift = SRB.activeShift ? SRB.activeShift(me.username) : null;
          const row = /* @__PURE__ */ __name((k, v) => '<div class="pp-r"><span>' + k + "</span><b>" + v + "</b></div>", "row");
          pop = d.createElement("div");
          pop.className = "prof-pop";
          pop.setAttribute("role", "dialog");
          pop.setAttribute("aria-label", "Profil saya");
          pop.innerHTML = '<div class="pp-h"><span class="pp-av">' + (u ? SRB.avatarInner(u) : SRB.esc((me.nama || "?").charAt(0).toUpperCase())) + '</span><div class="pp-id"><b>' + SRB.esc(me.nama) + '</b><span class="badge ' + (isOwner ? "blue" : me.role === "kepala" ? "green" : "gray") + '">' + SRB.esc(SRB.roleLabel(me.role)) + "</span><small>@" + SRB.esc(me.username) + '</small></div></div><div class="pp-rows">' + row("Toko", SRB.esc(SRB.settings().toko.nama)) + (me.t ? row("Login sejak", SRB.fmtTime(me.t)) : "") + (me.role === "kasir" ? row("Status kasir", shift ? "Buka sejak " + SRB.fmtTime(shift.openedAt) : "Belum dibuka") : "") + '</div><div class="pp-links">' + (isOwner ? '<a href="pengaturan.html#profil">' + SRB.icon("user", 16) + " Profil dan foto</a>" : "") + '<a href="akun.html">' + SRB.icon("lock", 16) + ' Ubah password</a></div><button type="button" class="btn sm danger pp-out">' + SRB.icon("logout", 15) + " Keluar</button>";
          d.body.appendChild(pop);
          const r = av.getBoundingClientRect();
          pop.style.top = Math.round(r.bottom + 10) + "px";
          pop.style.right = Math.max(8, Math.round(d.documentElement.clientWidth - r.right)) + "px";
          av.setAttribute("aria-expanded", "true");
          pop.querySelector(".pp-out").addEventListener("click", async () => {
            if (await SRB.confirm("Keluar dari TB SRB?", "Keluar")) SRB.logout();
          });
        }, "open");
        const toggle = /* @__PURE__ */ __name(() => {
          if (pop) close();
          else open();
        }, "toggle");
        av.addEventListener("click", (e) => {
          e.stopPropagation();
          toggle();
        });
        av.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggle();
          }
        });
        d.addEventListener("click", (e) => {
          if (pop && !e.target.closest(".prof-pop") && e.target !== av) close();
        });
        d.addEventListener("keydown", (e) => {
          if (e.key === "Escape" && pop) {
            close();
            av.focus();
          }
        });
        w.addEventListener("resize", close);
      })();
      SRB.icons(d);
      SRB.scrollRegions(d);
      SRB.motion();
      SRB.ok = true;
      return true;
    };
    SRB.motion = () => {
      const html = d.documentElement, body = d.body, sb = d.getElementById("sidebar");
      const vt = !w.SRB_SERVER_MODE && !!w.CSSViewTransitionRule && /^https?:$/.test(location.protocol);
      if (vt) html.classList.add("vt");
      const reveal = /* @__PURE__ */ __name(() => requestAnimationFrame(() => body.classList.add("srb-ready")), "reveal");
      if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", reveal, { once: true });
      else reveal();
      w.addEventListener("pageshow", (e) => {
        if (e.persisted) {
          body.classList.remove("leaving");
          body.classList.add("srb-ready");
        }
      });
      d.addEventListener("click", (e) => {
        const a = e.target.closest && e.target.closest("a[href]");
        if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === "_blank" || a.hasAttribute("download")) return;
        const u = new URL(a.href, location.href);
        if (u.origin !== location.origin || !/\.html$/.test(u.pathname) || u.pathname === location.pathname && u.search === location.search) return;
        if (a.closest("#sidebar nav")) {
          body.classList.add("navigating");
          sb.querySelectorAll("nav a").forEach((x) => x.classList.toggle("active", x === a));
          sb.classList.remove("open");
          body.classList.remove("nav-open");
        }
        if (!vt && !SRB.reduceMotion()) {
          e.preventDefault();
          body.classList.add("leaving");
          setTimeout(() => {
            location.href = a.href;
          }, 180);
        }
      });
      const mb = d.getElementById("menu-btn");
      if (mb) mb.addEventListener("click", () => body.classList.toggle("nav-open", sb.classList.contains("open")));
      d.addEventListener("click", (e) => {
        if (sb.classList.contains("open") && !e.target.closest("#sidebar") && !e.target.closest("#menu-btn")) {
          sb.classList.remove("open");
          body.classList.remove("nav-open");
        }
      });
      d.querySelectorAll(".tabs").forEach((t) => {
        const ind = d.createElement("span");
        ind.className = "tab-ind";
        t.prepend(ind);
        const place = /* @__PURE__ */ __name((anim) => {
          const on = t.querySelector("button.on");
          if (!on || !on.offsetWidth) return;
          if (!anim) ind.style.transition = "none";
          ind.style.width = on.offsetWidth + "px";
          ind.style.height = on.offsetHeight + "px";
          ind.style.transform = "translate(" + on.offsetLeft + "px," + on.offsetTop + "px)";
          if (!anim) {
            void ind.offsetWidth;
            ind.style.transition = "";
          }
          if (!t.classList.contains("has-ind")) t.classList.add("has-ind");
        }, "place");
        place(false);
        new MutationObserver(() => place(true)).observe(t, { attributes: true, attributeFilter: ["class"], subtree: true });
        if (w.ResizeObserver) new ResizeObserver(() => place(false)).observe(t);
      });
    };
    if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) w.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {
      });
    });
    SRB.start = () => {
      if (d.body.dataset.page && d.body.dataset.page !== "login") return SRB.boot();
      return true;
    };
  })(window, document);
  (function(w) {
    "use strict";
    const SRB = w.SRB;
    function rng(seed) {
      let s = seed >>> 0;
      return function() {
        s = s + 1831565813 >>> 0;
        let t = s;
        t = Math.imul(t ^ t >>> 15, t | 1);
        t ^= t + Math.imul(t ^ t >>> 7, t | 61);
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
      };
    }
    __name(rng, "rng");
    const rd = /* @__PURE__ */ __name((x, step) => Math.round(x / step) * step, "rd");
    const KAT = {
      "Cat": { cw: 11, qty: [1, 3], lot: [12, 30], pre: "CAT", rak: "Blok A - Rak Cat", sup: "CV Mitra Warna Cirebon" },
      "Thinner": { cw: 6, qty: [1, 3], lot: [12, 30], pre: "THN", rak: "Blok A - Rak Thinner", sup: "CV Mitra Warna Cirebon" },
      "Kuas": { cw: 7, qty: [1, 4], lot: [20, 60], pre: "KUS", rak: "Blok A - Rak Kuas", sup: "CV Mitra Warna Cirebon" },
      "Granit": { cw: 3, qty: [2, 18], lot: [20, 60], pre: "GRN", rak: "Blok B - Rak Granit", sup: "PT Surya Keramik Nusantara" },
      "Keramik": { cw: 5, qty: [3, 24], lot: [30, 100], pre: "KRM", rak: "Blok B - Rak Keramik", sup: "PT Surya Keramik Nusantara" },
      "Roofing": { cw: 3, qty: [4, 30], lot: [60, 200], pre: "RFG", rak: "Blok C - Roofing", sup: "PT Baja Makmur Cirebon" },
      "Kabel": { cw: 8, qty: [1, 3], lot: [8, 20], pre: "KBL", rak: "Blok D - Rak Kabel", sup: "PT Elektrindo Jaya Abadi" },
      "Lampu": { cw: 9, qty: [1, 6], lot: [40, 120], pre: "LMP", rak: "Blok D - Rak Lampu", sup: "PT Elektrindo Jaya Abadi" },
      "Stepnosing": { cw: 1.5, qty: [1, 6], lot: [12, 36], pre: "STP", rak: "Blok B - Rak Stepnosing", sup: "PT Surya Keramik Nusantara" },
      "Lem": { cw: 6, qty: [1, 3], lot: [12, 36], pre: "LEM", rak: "Blok A - Rak Lem", sup: "CV Mitra Warna Cirebon" },
      "Amplas": { cw: 8, qty: [3, 15], lot: [100, 300], pre: "AMP", rak: "Blok A - Rak Amplas", sup: "CV Mitra Warna Cirebon" },
      "Steker & Saklar": { cw: 9, qty: [1, 6], lot: [30, 80], pre: "STK", rak: "Blok D - Rak Saklar", sup: "PT Elektrindo Jaya Abadi" },
      "Kloset": { cw: 1.2, qty: [1, 1], lot: [3, 8], pre: "KLO", rak: "Blok E - Sanitair", sup: "CV Sanitari Prima" },
      "Semen & Besi": { cw: 10, qty: [2, 20], lot: [100, 300], pre: "SMN", rak: "Blok F - Material", sup: "PT Baja Makmur Cirebon" },
      "Pipa & Kran": { cw: 6, qty: [1, 8], lot: [20, 60], pre: "PIP", rak: "Blok E - Pipa & Kran", sup: "CV Sanitari Prima" }
    };
    function buildCatalog() {
      const P = [], cnt = {};
      const add = /* @__PURE__ */ __name((kategori, nama, merk, o) => {
        const k = KAT[kategori];
        cnt[kategori] = (cnt[kategori] || 0) + 1;
        const jual = rd(o.jual, o.jual < 2e4 ? 500 : 1e3), margin = o.margin || 0.18;
        const lot = o.lot || k.lot, hb = rd(jual / (1 + margin), jual < 2e4 ? 250 : 500);
        P.push({ id: "P" + String(P.length + 1).padStart(3, "0"), sku: k.pre + "-" + String(cnt[kategori]).padStart(3, "0"), nama, kategori, merk: merk || "-", jenis: o.jenis || "", ukuran: o.ukuran || "", motif: o.motif || "", satuan: o.satuan, isi_dus: o.isi || 0, luas_dus: o.luas || 0, ket: o.ket || "", harga_beli: hb, harga_jual: jual, stok: 0, min: 0, rak: k.rak, foto: "", aktif: true, _w: o.w || 1, _qty: o.qty || k.qty, _lot: lot });
      }, "add");
      const merkCat = [["Avian", 1, 1], ["Nippon Paint", 1.12, 0.85], ["Propan", 0.92, 0.7], ["Warna Agung", 0.72, 0.9]];
      const jenisCat = [
        { j: "Interior", nm: "Cat Tembok Interior", w: 1, sz: [["5 kg", 15e4, "galon"], ["25 kg", 68e4, "pail"]], ket: "Cat tembok dalam ruangan, warna putih. Bisa dicampur warna (tinting) sesuai kebutuhan." },
        { j: "Exterior", nm: "Cat Tembok Exterior", w: 0.7, sz: [["5 kg", 235e3, "galon"], ["25 kg", 104e4, "pail"]], ket: "Cat tembok luar ruangan, tahan cuaca dan jamur. Warna putih." },
        { j: "Waterproof", nm: "Cat Waterproof", w: 0.45, sz: [["4 kg", 21e4, "kaleng"], ["20 kg", 93e4, "pail"]], ket: "Pelapis anti bocor untuk dak beton, kamar mandi, dan dinding rembes." },
        { j: "Solvent Base", nm: "Cat Solvent Base (Cat Minyak)", w: 0.5, sz: [["1 kg", 62e3, "kaleng"], ["4 kg", 225e3, "kaleng"]], ket: "Cat berbasis minyak untuk kayu dan besi, hasil mengkilap (glossy)." }
      ];
      jenisCat.forEach((j) => merkCat.forEach(([m, mult, mw]) => j.sz.forEach(([uk, hrg, sat], i) => add("Cat", j.nm + " " + m + " " + uk, m, { jenis: j.j, ukuran: uk, motif: "Putih", satuan: sat, jual: hrg * mult, w: j.w * mw * (i ? 0.35 : 1), ket: j.ket, lot: i ? [5, 12] : [12, 30] }))));
      [
        ["A", "Thinner A (Biasa)", 22e3, 1e5, "Pengencer cat minyak/besi dan pembersih kuas, penggunaan umum.", 1],
        ["PU", "Thinner PU", 38e3, 175e3, "Pengencer untuk cat PU, pernis, dan pelitur kayu.", 0.6],
        ["HG", "Thinner HG", 45e3, 205e3, "Pengencer untuk cat duco/HG, kualitas lebih jernih dan cepat kering.", 0.5]
      ].forEach(([j, nm, h1, h5, ket, w2]) => [["1 Liter", h1, "kaleng", 1], ["5 Liter", h5, "kaleng", 0.3]].forEach(([uk, h, sat, sw]) => add("Thinner", nm + " " + uk, "-", { jenis: j, ukuran: uk, satuan: sat, jual: h, w: w2 * sw, ket })));
      [["Kenmaster", 1, 1], ["Eagle", 0.8, 0.7]].forEach(([m, mult, mw]) => {
        [['1"', 4e3, 0.8], ['1\xBD"', 6e3, 0.9], ['2"', 9e3, 1], ['3"', 14e3, 0.8], ['4"', 19e3, 0.5]].forEach(([uk, h, sw]) => add("Kuas", "Kuas Cat Biasa " + m + " " + uk, m, { jenis: "Biasa", ukuran: uk, satuan: "pcs", jual: h * mult, w: mw * sw, ket: "Kuas cat bulu halus, gagang kayu." }));
        [['4"', 14e3, 1], ['7"', 24e3, 0.8], ['9"', 32e3, 0.6]].forEach(([uk, h, sw]) => add("Kuas", "Kuas Roll Cat " + m + " " + uk, m, { jenis: "Roll", ukuran: uk, satuan: "pcs", jual: h * mult, w: mw * sw, ket: "Roll cat tembok lengkap dengan gagang." }));
      });
      const GR = [["Roman", "60x60", "Carrara White", 205e3, 1], ["Roman", "60x60", "Dark Grey", 195e3, 0.8], ["Roman", "60x60", "Cream Sand", 19e4, 0.7], ["Indogress", "60x60", "Marmer Statuario", 215e3, 0.9], ["Indogress", "60x60", "Motif Kayu Walnut", 225e3, 0.5], ["Indogress", "60x60", "Abu Polos Doff", 185e3, 0.8], ["Arwana", "80x80", "Statuario Gold", 41e4, 0.5], ["Arwana", "80x80", "Carrara Grey", 395e3, 0.5], ["Arwana", "80x80", "Cream Marfil", 38e4, 0.4], ["Roman", "80x80", "Black Galaxy", 43e4, 0.3]];
      GR.forEach(([m, uk, mo, h, w2]) => {
        const isi = uk === "60x60" ? 4 : 3, luas = uk === "60x60" ? 1.44 : 1.92;
        add("Granit", "Granit " + uk + " " + m + " " + mo, m, { jenis: "Granit Tile", ukuran: uk + " cm", motif: mo, satuan: "dus", isi, luas, jual: h, w: w2, margin: 0.16, ket: "Granit polished/doff. 1 dus isi " + isi + " lembar (\xB1" + String(luas).replace(".", ",") + " m\xB2)." });
      });
      const KR = [["Mulia", "40x40", "Abu Batu Alam", 62e3, 1, 6, 0.96, "Lantai"], ["Mulia", "40x40", "Cream Polos", 58e3, 0.9, 6, 0.96, "Lantai"], ["Platinum", "40x40", "Motif Kayu Coklat", 72e3, 0.7, 6, 0.96, "Lantai"], ["Platinum", "40x40", "Abu Granit Doff", 68e3, 0.8, 6, 0.96, "Lantai"], ["Arwana", "30x30", "Kamar Mandi Anti Slip Krem", 54e3, 0.8, 11, 0.99, "Kamar Mandi"], ["Arwana", "30x30", "Kamar Mandi Anti Slip Abu", 54e3, 0.7, 11, 0.99, "Kamar Mandi"], ["Roman", "25x40", "Dinding Putih Glossy", 78e3, 0.9, 10, 1, "Dinding"], ["Roman", "25x40", "Dinding Motif Bata Ekspos", 84e3, 0.5, 10, 1, "Dinding"], ["Mulia", "20x25", "Dinding Dapur Putih", 52e3, 0.5, 20, 1, "Dinding"], ["Platinum", "50x50", "Putih Polos Mengkilap", 98e3, 0.6, 4, 1, "Lantai"]];
      KR.forEach(([m, uk, mo, h, w2, isi, luas, jn]) => add("Keramik", "Keramik " + jn + " " + uk + " " + m + " " + mo, m, { jenis: jn, ukuran: uk + " cm", motif: mo, satuan: "dus", isi, luas, jual: h, w: w2, margin: 0.17, ket: "Keramik " + jn.toLowerCase() + ". 1 dus isi " + isi + " lembar (\xB1" + String(luas).replace(".", ",") + " m\xB2)." }));
      [["Multi Roof", 5e4, 1], ["Sakura Roof", 55e3, 0.8], ["Kencana Roof", 46e3, 0.6]].forEach(([m, pm, mw]) => [2, 3, 4, 6].forEach((pj) => {
        if (pj === 6 && m === "Kencana Roof") return;
        add("Roofing", "Atap Spandek Zincalume 0,30 mm " + m + " " + pj + " m", m, { jenis: "Spandek 0,30 mm", ukuran: pj + " m", satuan: "lembar", jual: pm * pj, w: mw * (pj === 3 ? 1 : pj === 4 ? 0.8 : pj === 2 ? 0.5 : 0.3), margin: 0.14, ket: "Atap spandek zincalume tebal 0,30 mm, panjang " + pj + " meter, lebar efektif \xB176 cm." });
      }));
      [["Eterna", 1, 1], ["Supreme", 0.97, 0.8], ["Kabelindo", 0.9, 0.55]].forEach(([m, mult, mw]) => {
        [["NYM 2x1,5 mm\xB2", "50 m", 36e4, 1], ["NYM 2x1,5 mm\xB2", "100 m", 7e5, 0.4], ["NYM 2x2,5 mm\xB2", "50 m", 56e4, 0.8], ["NYA 1,5 mm\xB2 (Tunggal)", "100 m", 33e4, 0.7], ["NYA 2,5 mm\xB2 (Tunggal)", "100 m", 52e4, 0.5]].forEach(([jn, mt, h, sw]) => add("Kabel", "Kabel " + jn.split(" ")[0] + " " + jn.split(" ")[1] + " " + m + " " + mt, m, { jenis: jn, ukuran: mt + " / roll", satuan: "roll", jual: h * mult, w: mw * sw, margin: 0.12, qty: [1, 2], ket: "Kabel listrik " + jn + ", panjang " + mt + " per roll. Standar SNI." }));
      });
      [["NYM 2x1,5 mm\xB2", 8e3, 1], ["NYM 2x2,5 mm\xB2", 12500, 0.8], ["NYA 1,5 mm\xB2 (Tunggal)", 3600, 0.7]].forEach(([jn, h, sw]) => add("Kabel", "Kabel " + jn.split(" ")[0] + " " + jn.split(" ")[1] + " Eterna (Eceran per Meter)", "Eterna", { jenis: jn, ukuran: "1 m (eceran)", satuan: "meter", jual: h, w: sw * 1.4, margin: 0.2, qty: [5, 40], lot: [150, 400], ket: "Dijual eceran per meter, dipotong dari roll." }));
      [["Philips", [[5, 32e3], [9, 45e3], [13, 7e4], [18, 98e3]], 1], ["Hannochs", [[5, 21e3], [9, 3e4], [12, 44e3], [15, 56e3]], 0.9], ["Panasonic", [[5, 28e3], [9, 4e4], [13, 62e3]], 0.6]].forEach(([m, ws, mw]) => ws.forEach(([wt, h], i) => add("Lampu", "Lampu LED Bulb " + m + " " + wt + " Watt", m, { jenis: "LED Bulb (Putih)", ukuran: wt + " Watt", satuan: "pcs", jual: h, w: mw * (wt === 9 || wt === 12 ? 1 : wt === 5 ? 0.9 : 0.5), margin: 0.22, ket: "Lampu LED hemat energi, cahaya putih 6500K, dudukan E27." })));
      add("Lampu", "Lampu LED Tube T8 Philips 18 Watt 120 cm", "Philips", { jenis: "LED Tube T8", ukuran: "18 Watt", satuan: "pcs", jual: 52e3, w: 0.6, margin: 0.2, ket: "Lampu neon LED panjang 120 cm untuk fitting TL T8." });
      add("Lampu", "Lampu Downlight LED Hannochs 7 Watt", "Hannochs", { jenis: "Downlight LED", ukuran: "7 Watt", satuan: "pcs", jual: 48e3, w: 0.4, margin: 0.22, ket: "Downlight tanam plafon, cahaya putih." });
      [["30x60", 6, "Dark Grey", 245e3, 1], ["30x60", 6, "Cream Sand", 24e4, 0.8], ["30x60", 6, "Carrara White", 255e3, 0.7], ["30x60", 6, "Motif Kayu Walnut", 265e3, 0.4], ["30x120", 3, "Dark Grey", 27e4, 0.5], ["30x120", 3, "Carrara White", 285e3, 0.4], ["30x120", 3, "Cream Sand", 265e3, 0.3]].forEach(([uk, isi, mo, h, w2]) => add("Stepnosing", "Stepnosing Granit " + uk + " " + mo, "Roman", { jenis: "Stepnosing", ukuran: uk + " cm", motif: mo, satuan: "dus", isi, jual: h, w: w2, margin: 0.17, ket: "Stepnosing (list ujung anak tangga) bermotif " + mo + ". 1 dus isi " + isi + " pcs." }));
      [["300 gr", 24e3, 1], ["650 gr", 45e3, 0.9], ["1 kg", 65e3, 0.6]].forEach(([uk, h, w2]) => add("Lem", "Lem Korea Kaleng " + uk, "Lem Korea", { jenis: "Lem Korea (Contact Cement)", ukuran: uk, satuan: "kaleng", jual: h, w: w2, margin: 0.22, ket: "Lem serbaguna untuk kayu, karet, kulit, dan HPL. Direkatkan setelah setengah kering." }));
      [["Lem Kayu Fox 300 gr", "300 gr", "Fox", "Lem Kayu (Putih)", 19e3, 0.8, "tube"], ["Lem Kayu Fox 1 kg", "1 kg", "Fox", "Lem Kayu (Putih)", 52e3, 0.5, "botol"]].forEach(([nm, uk, m, jn, h, w2, sat]) => add("Lem", nm, m, { jenis: jn, ukuran: uk, satuan: sat, jual: h, w: w2, margin: 0.2, ket: "Lem kayu putih siap pakai." }));
      [80, 120, 150, 240, 400].forEach((n) => add("Amplas", "Amplas Lembar Matador No. " + n, "Matador", { jenis: "Lembar", ukuran: "No. " + n, satuan: "lembar", jual: n >= 240 ? 3500 : 3e3, w: n === 120 || n === 150 ? 1 : 0.7, margin: 0.25, qty: [3, 20], ket: "Amplas kertas tahan air, ukuran 23 x 28 cm, nomor " + n + (n <= 120 ? " (kasar)" : n <= 240 ? " (sedang)" : " (halus)") + "." }));
      [80, 120, 240, 400].forEach((n) => add("Amplas", "Amplas Meteran (Roll) Matador No. " + n, "Matador", { jenis: "Meteran", ukuran: "No. " + n, satuan: "meter", jual: n >= 240 ? 16e3 : 14e3, w: 0.5, margin: 0.25, qty: [1, 5], lot: [30, 100], ket: "Amplas kain dijual per meter (lebar 91 cm), nomor " + n + "." }));
      [80, 120, 240].forEach((n) => add("Amplas", 'Amplas Bulat 5" Dongsin No. ' + n + " (isi 5 pcs)", "Dongsin", { jenis: "Bulat (Disc)", ukuran: "No. " + n + " \xB7 5 inci", satuan: "pak", isi: 5, jual: 28e3, w: 0.4, margin: 0.22, qty: [1, 3], lot: [10, 30], ket: "Amplas bulat 5 inci untuk mesin poles, 1 pak isi 5 pcs." }));
      [["Broco", 1, 1], ["Panasonic", 1.35, 0.55]].forEach(([m, mult, mw]) => [["Saklar Tunggal", "Saklar", 13500, 1], ["Saklar Ganda", "Saklar", 21e3, 0.7], ["Saklar Tukar (Tangga)", "Saklar", 2e4, 0.4], ["Stop Kontak 1 Lubang", "Stop Kontak", 14e3, 0.9], ["Stop Kontak 2 Lubang (Arde)", "Stop Kontak", 24e3, 0.8], ["Steker Colok 2 Kaki", "Steker", 8e3, 0.8]].forEach(([nm, jn, h, w2]) => add("Steker & Saklar", nm + " " + m, m, { jenis: jn, ukuran: "", satuan: "pcs", jual: h * mult, w: mw * w2, margin: 0.25, ket: jn + " " + m + ", pemasangan tanam/inbow, warna putih." })));
      [["Kloset Duduk Toto Monoblok CW421 Putih", "Toto", "Duduk", "Putih", 235e4, 0.8, "Kloset duduk monoblok dengan dual flush hemat air."], ["Kloset Duduk Toto Monoblok CW421 Cream", "Toto", "Duduk", "Cream", 245e4, 0.3, "Kloset duduk monoblok warna cream, dual flush."], ["Kloset Duduk Toto Two-Piece Putih", "Toto", "Duduk", "Putih", 165e4, 1, "Kloset duduk dua bagian (tangki terpisah)."], ["Kloset Jongkok Toto Putih", "Toto", "Jongkok", "Putih", 385e3, 0.8, "Kloset jongkok leher angsa, glasir halus."], ["Kloset Jongkok Toto Cream", "Toto", "Jongkok", "Cream", 41e4, 0.3, "Kloset jongkok warna cream."], ["Kloset Jongkok Volk Putih", "Volk", "Jongkok", "Putih", 175e3, 1.5, "Kloset jongkok ekonomis, cocok untuk rumah tinggal."], ["Kloset Jongkok Volk Cream", "Volk", "Jongkok", "Cream", 185e3, 0.6, "Kloset jongkok ekonomis warna cream."]].forEach(([nm, m, jn, wr, h, w2, ket]) => add("Kloset", nm, m, { jenis: jn, ukuran: "", motif: wr, satuan: "unit", jual: h, w: w2, margin: 0.14, ket }));
      [["Semen Tiga Roda 50 kg", "Tiga Roda", 69e3, 1, "sak"], ["Semen Gresik 50 kg", "Gresik", 66e3, 0.9, "sak"], ["Semen Putih TR 5 kg", "Tiga Roda", 24e3, 0.3, "sak"]].forEach(([nm, m, h, w2, sat]) => add("Semen & Besi", nm, m, { jenis: "Semen", ukuran: nm.match(/\d+ kg/)[0], satuan: sat, jual: h, w: w2, margin: 0.1, ket: "Semen portland untuk pondasi, plester, dan acian." }));
      [["Besi Beton Polos 8 mm SNI (12 m)", "8 mm", 58e3, 0.8], ["Besi Beton Ulir 10 mm SNI (12 m)", "10 mm", 86e3, 0.7]].forEach(([nm, uk, h, w2]) => add("Semen & Besi", nm, "Krakatau", { jenis: "Besi Beton", ukuran: uk, satuan: "batang", jual: h, w: w2, margin: 0.1, qty: [5, 30], ket: "Besi beton standar SNI panjang 12 meter." }));
      add("Semen & Besi", "Paku Biasa 5 cm (per kg)", "-", { jenis: "Paku", ukuran: "5 cm", satuan: "kg", jual: 22e3, w: 0.6, margin: 0.2, qty: [1, 5], ket: "Paku kayu 5 cm dijual per kilogram." });
      [['Pipa PVC AW 1/2" Rucika 4 m', '1/2"', 25e3, 0.8], ['Pipa PVC AW 3/4" Rucika 4 m', '3/4"', 38e3, 1], ['Pipa PVC AW 3" Rucika 4 m', '3"', 135e3, 0.6], ['Pipa PVC AW 4" Rucika 4 m', '4"', 215e3, 0.5]].forEach(([nm, uk, h, w2]) => add("Pipa & Kran", nm, "Rucika", { jenis: "Pipa PVC AW", ukuran: uk + " \xB7 4 m", satuan: "batang", jual: h, w: w2, margin: 0.14, ket: "Pipa PVC tipe AW untuk air bersih/air kotor, panjang 4 meter." }));
      [['Kran Air Tembok 1/2" Onda', 28e3, 1], ['Kran Taman 1/2" Onda', 45e3, 0.6]].forEach(([nm, h, w2]) => add("Pipa & Kran", nm, "Onda", { jenis: "Kran", ukuran: '1/2"', satuan: "pcs", jual: h, w: w2, margin: 0.25, qty: [1, 3], ket: "Kran air bahan kuningan/chrome." }));
      return P;
    }
    __name(buildCatalog, "buildCatalog");
    const SUPPLIERS = ["CV Mitra Warna Cirebon", "PT Surya Keramik Nusantara", "PT Baja Makmur Cirebon", "PT Elektrindo Jaya Abadi", "CV Sanitari Prima"];
    const PELANGGAN = ["Pak Slamet", "Bu Rina", "Mandor Hadi", "CV Cirebon Jaya Konstruksi", "Pak Dedi", "Bu Nunung", "Toko Maju Jaya", "Pak Haji Karim", "Mandor Eman", "Bu Yati"];
    const WILAYAH = ["Plered", "Weru", "Sumber", "Kedawung", "Harjamukti", "Kejaksan", "Talun", "Klangenan", "Arjawinangun", "Pabuaran"];
    function simulate(P, rnd, now) {
      const tx = [], masuk = [], koreksi = [];
      const SM = [1, 0.95, 1, 1.05, 1, 0.95, 1, 1.05, 1.05, 1.1, 1.1, 1.15];
      P.forEach((p) => {
        const lot = p._lot;
        p.min = Math.max(2, Math.round(lot[0] * 0.4));
        p.stok = Math.round(lot[0] + rnd() * (lot[1] - lot[0]) * 1.5);
      });
      const sumW = {};
      P.forEach((p) => {
        sumW[p.kategori] = (sumW[p.kategori] || 0) + p._w;
      });
      const cum = [];
      let tot = 0;
      P.forEach((p) => {
        tot += KAT[p.kategori].cw * p._w / sumW[p.kategori];
        cum.push(tot);
      });
      const pick = /* @__PURE__ */ __name(() => {
        const r = rnd() * tot;
        let lo = 0, hi = cum.length - 1;
        while (lo < hi) {
          const m = lo + hi >> 1;
          if (cum[m] < r) lo = m + 1;
          else hi = m;
        }
        return P[lo];
      }, "pick");
      const ri = /* @__PURE__ */ __name((a, b) => a + Math.floor(rnd() * (b - a + 1)), "ri");
      const todayStart = SRB.startOfDay(now), DAYS = 640, start = SRB.addDays(todayStart, -DAYS);
      const telat = new Set(P.map((p, i) => [i, KAT[p.kategori].cw * p._w / sumW[p.kategori]]).sort((a, b) => b[1] - a[1]).slice(0, 9).map((x) => P[x[0]].id));
      const sj = /* @__PURE__ */ __name((t, i) => {
        const x = new Date2(t);
        return "SJ-" + String(x.getFullYear()).slice(2) + SRB.p2(x.getMonth() + 1) + SRB.p2(x.getDate()) + "-" + String(i).padStart(2, "0");
      }, "sj");
      let masukSeq = 0;
      for (let day = start; day <= todayStart; day = SRB.addDays(day, 1)) {
        const dt = new Date2(day), dow = dt.getDay(), isToday = day === todayStart;
        const trend = 1 + (day - start) / (DAYS * 864e5) * 0.25;
        let n = Math.round((6 + rnd() * 5) * (dow === 0 ? 0.5 : dow === 6 ? 1.15 : 1) * SM[dt.getMonth()] * trend);
        const times = [];
        for (let i = 0; i < n; i++) {
          const t = day + (7.5 + rnd() * 9.5) * 36e5;
          if (!isToday || t < now - 6e4) times.push(Math.round(t));
        }
        times.sort((a, b) => a - b);
        let seq = 0;
        for (const t of times) {
          const nl = rnd() < 0.45 ? 1 : rnd() < 0.55 ? 2 : rnd() < 0.7 ? 3 : 4, items = [], used = /* @__PURE__ */ new Set();
          for (let i = 0; i < nl; i++) {
            const p = pick();
            if (used.has(p.id) || p.stok <= 0) continue;
            used.add(p.id);
            let q = ri(p._qty[0], p._qty[1]);
            q = Math.min(q, p.stok);
            if (q <= 0) continue;
            p.stok -= q;
            items.push([p.id, q, p.harga_jual, p.harga_beli]);
          }
          if (!items.length) continue;
          const sub = items.reduce((a, l) => a + l[1] * l[2], 0);
          const diskon = sub > 3e5 && rnd() < 0.08 ? Math.floor(sub * (0.02 + rnd() * 0.03) / 1e3) * 1e3 : 0;
          const kirim = sub > 5e5 && rnd() < 0.25, ongkir = kirim ? [25e3, 5e4, 1e5][ri(0, 2)] : 0;
          const total = sub - diskon + ongkir, r = rnd();
          const metode = total > 3e6 ? r < 0.6 ? "B" : r < 0.8 ? "T" : "Q" : r < 0.62 ? "T" : r < 0.82 ? "B" : "Q";
          let bayar = total, ref = "";
          if (metode === "T") {
            const st = [1e3, 5e3, 1e4, 5e4, 1e5][ri(0, 4)];
            bayar = Math.ceil(total / st) * st;
          } else ref = (metode === "B" ? "TRF-" : "QR-") + ri(1e3, 9999);
          seq++;
          const dd = new Date2(t);
          tx.push({ no: "SRB-" + String(dd.getFullYear()).slice(2) + SRB.p2(dd.getMonth() + 1) + SRB.p2(dd.getDate()) + "-" + String(seq).padStart(4, "0"), t, kasir: rnd() < 0.85 ? "kasir" : "admin", pelanggan: rnd() < 0.72 ? "Umum" : PELANGGAN[ri(0, PELANGGAN.length - 1)], metode, bayar, ref, diskon, ongkir, alamat: kirim ? "Kec. " + WILAYAH[ri(0, WILAYAH.length - 1)] + ", Cirebon" : "", total, items });
        }
        if (!isToday) {
          let k = 0;
          P.forEach((p) => {
            if (p.stok <= p.min && !(telat.has(p.id) && day > SRB.addDays(todayStart, -21))) {
              const q = Math.round(p._lot[0] + rnd() * (p._lot[1] - p._lot[0]) * 1.5), t = SRB.addDays(day, 1) + (6.5 + rnd() * 0.3) * 36e5;
              p.stok += q;
              masuk.push({ id: "M" + (++masukSeq).toString(36), t: Math.round(t), pid: p.id, qty: q, hb: p.harga_beli, supplier: KAT[p.kategori].sup, sj: sj(t, ++k), cat: "", by: "admin" });
            }
          });
        }
      }
      const pecah = P.find((p) => p.kategori === "Keramik" && p.stok > 6);
      if (pecah) {
        pecah.stok -= 3;
        koreksi.push({ id: "K1", t: SRB.addDays(todayStart, -2) + 16 * 36e5, pid: pecah.id, delta: -3, alasan: "Pecah saat bongkar muat", by: "admin" });
      }
      return { tx, masuk, koreksi };
    }
    __name(simulate, "simulate");
    SRB.defaultSettings = () => ({
      toko: { nama: "TB Sumber Rezeki Berkah", subjudul: "Material Bangunan dan Kelistrikan", alamat: "Jl. Tuparev No. 128, Cirebon, Jawa Barat", telp: "0231-555-0128", gudang: "Gudang Utama - Cirebon" },
      nota: { ukuran: "80", footer: "Terima kasih sudah berbelanja di TB Sumber Rezeki Berkah. Barang yang sudah dibeli tidak dapat dikembalikan.", autoCetak: false },
      ongkir: [{ label: "Ambil sendiri (tanpa ongkir)", tarif: 0 }, { label: "Radius 0 \u2013 5 km", tarif: 25e3 }, { label: "Radius 5 \u2013 10 km", tarif: 5e4 }, { label: "Radius 10 \u2013 20 km", tarif: 1e5 }, { label: "Radius > 20 km (isi manual)", tarif: 0 }],
      bank: { nama: "BCA", rek: "1234567890", an: "TB Sumber Rezeki Berkah" }
    });
    SRB.defaultUsers = () => [
      { username: "admin", nama: "JAMBRONG", role: "owner", hash: SRB.hash("admin123") },
      { username: "kepala", nama: "Kepala Toko", role: "kepala", hash: SRB.hash("kepala123") },
      { username: "kasir", nama: "Kasir Pagi (TB-01)", role: "kasir", hash: SRB.hash("kasir123") }
    ];
    SRB.seed = function(mode) {
      if (mode === "bersih") return { v: 3, demo: false, products: [], suppliers: [], tx: [], masuk: [], koreksi: [], shift: [], users: SRB.defaultUsers(), settings: SRB.defaultSettings() };
      const rnd = rng(20260101), P = buildCatalog(), now = Date2.now();
      let tx = [], masuk = [], koreksi = [];
      if (mode === "kosong") P.forEach((p) => {
        p.stok = 0;
        p.min = Math.max(2, Math.round(p._lot[0] * 0.4));
      });
      else ({ tx, masuk, koreksi } = simulate(P, rnd, now));
      {
        const m = SRB.makeSkus(P, []);
        P.forEach((p) => {
          p.sku = m.get(p);
        });
      }
      P.forEach((p) => {
        delete p._w;
        delete p._qty;
        delete p._lot;
      });
      return { v: 1, demo: true, products: P, suppliers: SUPPLIERS.slice(), tx, masuk, koreksi, users: SRB.defaultUsers(), settings: SRB.defaultSettings() };
    };
  })(window);
  (function(S2, w) {
    "use strict";
    const clone2 = /* @__PURE__ */ __name((x) => JSON.parse(JSON.stringify(x)), "clone");
    const id = /* @__PURE__ */ __name((prefix) => prefix + Date2.now().toString(36) + Math.random().toString(36).slice(2, 9), "id");
    const user = /* @__PURE__ */ __name((need) => {
      const s = S2.session();
      if (!s) throw new Error("Login dahulu");
      if (need === "owner" && s.role !== "owner") throw new Error("Hanya owner yang boleh melakukan tindakan ini");
      if (need === true && !["owner", "kepala"].includes(s.role)) throw new Error("Teknis toko dikerjakan oleh Kepala Toko");
      return s;
    }, "user");
    let writer = true, lockReason = "", release;
    S2.writerState = () => ({ allowed: writer, reason: lockReason });
    S2.assertWritable = () => {
      if (!writer) throw new Error(lockReason);
    };
    const signal = /* @__PURE__ */ __name(() => w.dispatchEvent(new Event("srb:writer")), "signal");
    if (!w.SRB_SERVER_MODE && w.navigator && w.navigator.locks) {
      writer = false;
      lockReason = "Tab ini hanya untuk melihat. Tutup tab TB SRB lainnya agar tab ini bisa menyimpan.";
      const acquire = /* @__PURE__ */ __name(() => w.navigator.locks.request("tbsrb.writer", async () => {
        S2.db.reload();
        writer = true;
        signal();
        w.dispatchEvent(new Event("srb:update"));
        await new Promise((resolve) => {
          release = resolve;
        });
        writer = false;
      }).catch(() => {
        writer = false;
        lockReason = "Kunci penyimpanan tidak tersedia. Buka ulang website di browser terbaru.";
        signal();
      }), "acquire");
      acquire();
      w.addEventListener("pagehide", () => {
        writer = false;
        if (release) release();
      });
      w.addEventListener("pageshow", (e) => {
        if (e.persisted) acquire();
      });
    }
    S2.metodeLabel = (m) => ({ T: "Tunai", B: "Transfer", Q: "QRIS", BON: "BON Pelanggan" })[m] || m;
    S2.paymentDescription = (tx) => tx.batal ? "NOTA BATAL" : tx.metode === "BON" ? "BON \xB7 " + S2.bonStatus(tx) : !tx.lunas ? tx.metode === "T" ? "BELUM LUNAS \xB7 Dibayar tunai nanti" : "BELUM LUNAS \xB7 Dana belum dikonfirmasi" : tx.metode === "T" ? "LUNAS \xB7 Pembayaran tunai" : "LUNAS \xB7 Dikonfirmasi kasir " + ((tx.lunasInfo || {}).by || tx.kasir) + " pada " + S2.fmtDT((tx.lunasInfo || {}).t || tx.t) + ". Bukan verifikasi bank otomatis.";
    S2.matchesStatus = (x, status) => !status || { paid: !x.batal && x.lunas, pending: !x.batal && x.metode !== "BON" && !x.lunas, bon: !x.batal && x.metode === "BON", void: !!x.batal, return: S2.db.get().returns.some((r) => r.no === x.no) }[status];
    S2.recordChanges = (old, next) => {
      if (!old) return;
      const changes = [], fields = ["nama", "sku", "harga_beli", "harga_jual", "harga_min", "stok", "satuan", "isi_dus", "aktif"];
      const map = new Map(old.products.map((p) => [p.id, p]));
      next.products.forEach((p) => {
        const b = map.get(p.id);
        if (!b) changes.push({ jenis: "Barang ditambahkan", ref: p.sku, after: { nama: p.nama, stok: p.stok, harga_jual: p.harga_jual } });
        else {
          const before = {}, after = {};
          fields.forEach((k) => {
            if (b[k] !== p[k]) {
              before[k] = b[k] === void 0 ? null : b[k];
              after[k] = p[k] === void 0 ? null : p[k];
            }
          });
          if (Object.keys(after).length) changes.push({ jenis: "Barang diubah", ref: p.sku, before, after });
          map.delete(p.id);
        }
      });
      map.forEach((p) => changes.push({ jenis: "Barang dihapus", ref: p.sku, before: { nama: p.nama, stok: p.stok } }));
      for (const [key, label, ref] of [["tx", "Nota", "no"], ["masuk", "Stok masuk", "id"], ["koreksi", "Koreksi stok", "id"], ["cash", "Kas", "id"], ["returns", "Retur", "id"], ["shift", "Tutup kasir", "id"], ["openShifts", "Buka kasir", "id"]]) {
        const prev = new Map((old[key] || []).map((x) => [x[ref], x]));
        (next[key] || []).forEach((x) => {
          const b = prev.get(x[ref]);
          if (!b) changes.push({ jenis: label + " dibuat", ref: x[ref] });
          else if (JSON.stringify(b) !== JSON.stringify(x)) changes.push({ jenis: label + " diperbarui", ref: x[ref] });
        });
      }
      if (JSON.stringify(old.settings) !== JSON.stringify(next.settings)) changes.push({ jenis: "Pengaturan diubah", ref: "Toko" });
      if (JSON.stringify(old.users) !== JSON.stringify(next.users)) changes.push({ jenis: "Akun diperbarui", ref: "Akun pengguna" });
      if (changes.length) next.audit.push({ id: id("A"), t: Date2.now(), by: (S2.session() || {}).username || "", changes });
    };
    const validate = S2.validateDB;
    S2.validateDB = (o) => {
      const base = validate(o);
      if (base) return base;
      for (const k of ["cash", "returns", "openShifts", "audit", "opname"]) if (o[k] !== void 0 && !Array.isArray(o[k])) return "Bagian " + k + " tidak valid";
      for (const k of ["cash", "returns", "openShifts", "audit", "opname"]) {
        const ids = /* @__PURE__ */ new Set();
        for (const x of o[k] || []) {
          if (!x || typeof x.id !== "string" || ids.has(x.id)) return "ID ganda / rusak pada " + k;
          ids.add(x.id);
        }
      }
      if (o.customers !== void 0) {
        if (!Array.isArray(o.customers)) return "Daftar pelanggan tidak valid";
        const cid = /* @__PURE__ */ new Set(), ckey = /* @__PURE__ */ new Set();
        for (const c of o.customers) {
          if (!c || typeof c.id !== "string" || cid.has(c.id) || typeof c.nama !== "string" || !c.nama.trim() || ckey.has(S2.custKey(c.nama)) || typeof c.telepon !== "string" || typeof c.alamat !== "string") return "Daftar pelanggan rusak atau ada nama ganda";
          cid.add(c.id);
          ckey.add(S2.custKey(c.nama));
        }
      }
      const users = new Set(o.users.map((u) => u.username)), products = new Map(o.products.map((p) => [p.id, p]));
      for (const p of o.products) {
        if (p.stokWarna === void 0) continue;
        if (!S2.hasWarna(p) || !p.stokWarna || typeof p.stokWarna !== "object" || Array.isArray(p.stokWarna)) return "Stok per warna tidak valid: " + p.nama;
        let sum = 0;
        for (const w2 of Object.keys(p.stokWarna)) {
          const v = p.stokWarna[w2];
          if (!p.warna.includes(w2) || !Number.isFinite(v) || v < -1e-5) return "Stok warna tidak valid: " + p.nama + " / " + w2;
          sum += v;
        }
        if (Math.abs(S2.round2(sum) - S2.round2(p.stok)) > 1e-3) return "Jumlah stok per warna tidak sama dengan stok barang: " + p.nama;
      }
      for (const k of ["masuk", "koreksi"]) for (const x of o[k] || []) if (x.warna !== void 0 && (typeof x.warna !== "string" || !x.warna || x.warna.length > 40)) return "Warna pada " + k + " tidak valid";
      const validTime = /* @__PURE__ */ __name((t) => Number.isSafeInteger(t) && t >= 0, "validTime");
      const validQty = /* @__PURE__ */ __name((n, unit) => Number.isFinite(n) && n > 0 && Math.abs(n * 100 - Math.round(n * 100)) < 1e-5 && (["meter", "kg", "liter"].includes(String(unit).toLowerCase()) || Number.isInteger(n)), "validQty");
      for (const k of ["supplierProfiles", "supplierBills"]) if (o[k] !== void 0) {
        if (!Array.isArray(o[k])) return "Daftar " + k + " tidak valid";
        const sid = /* @__PURE__ */ new Set();
        for (const x of o[k]) {
          if (!x || typeof x.id !== "string" || sid.has(x.id) || typeof x.supplier !== "string" && typeof x.nama !== "string") return "Data supplier tidak valid";
          sid.add(x.id);
          if (k === "supplierBills") {
            if (!["tagihan", "titip"].includes(x.jenis) || !Array.isArray(x.pays) || x.pays.some((p) => !Number.isSafeInteger(p.amount) || p.amount <= 0) || x.jenis === "tagihan" && !Number.isSafeInteger(x.total) && !Array.isArray(x.masukIds) && !Array.isArray(x.items) || x.jenis === "titip" && !(x.qty > 0 && x.hb > 0 && x.sold >= 0 && x.returned >= 0 && x.sold + x.returned <= x.qty + 1e-9)) return "Tagihan supplier tidak valid";
          }
        }
      }
      if (o.employees !== void 0) {
        if (!Array.isArray(o.employees)) return "Daftar karyawan tidak valid";
        const eid = /* @__PURE__ */ new Set(), ekey = /* @__PURE__ */ new Set();
        for (const e of o.employees) {
          if (!e || typeof e.id !== "string" || eid.has(e.id) || typeof e.nama !== "string" || !e.nama.trim() || ekey.has(S2.custKey(e.nama)) || !Number.isSafeInteger(e.gaji) || e.gaji < 0 || e.potongan !== void 0 && (!Array.isArray(e.potongan) || e.potongan.some((p) => !p || !Number.isSafeInteger(p.amount) || p.amount <= 0))) return "Daftar karyawan rusak atau ada nama ganda";
          eid.add(e.id);
          ekey.add(S2.custKey(e.nama));
        }
      }
      for (const c of o.cash || []) if (c.pihak !== void 0 && (!["karyawan", "owner"].includes(c.pihak) || c.pihak === "karyawan" && !(o.employees || []).some((e) => e.id === c.karyawanId))) return "Riwayat uang toko: pihak pinjaman tidak valid";
      for (const c of o.cash || []) if (!Number.isSafeInteger(c.amount) || c.amount <= 0 || !["in", "out", "refund"].includes(c.type) || !["T", "B", "Q"].includes(c.method) || !validTime(c.t) || !users.has(c.by) || c.kategori !== void 0 && !S2.CASH_KAT[c.type + ":" + c.kategori] || typeof c.note !== "string" || !c.note.trim() || c.method !== "T" && (typeof c.ref !== "string" || c.ref.trim().length < 4)) return "Riwayat uang toko rusak";
      const noteMap = new Map(o.tx.map((x) => [x.no, x])), used = /* @__PURE__ */ new Map();
      const refunded = /* @__PURE__ */ new Map();
      for (const r of o.returns || []) {
        const tx = noteMap.get(r.no);
        if (!tx || tx.metode === "BON" || tx.batal || tx.lunas === false || !validTime(r.t) || r.t < tx.t || !Number.isSafeInteger(r.amount) || r.amount <= 0 || !Number.isFinite(r.cost) || r.cost < 0 || !Array.isArray(r.lines) || !r.lines.length || !users.has(r.by) || typeof r.reason !== "string" || r.reason.trim().length < 3 || !["T", "B", "Q"].includes(r.method) || r.method !== "T" && (typeof r.ref !== "string" || r.ref.trim().length < 4)) return "Riwayat retur rusak";
        const indexes = /* @__PURE__ */ new Set();
        let cost = 0;
        for (const l of r.lines) {
          const line = l && tx.items[l.index], p = line && products.get(line[0]);
          if (!l || !Number.isInteger(l.index) || indexes.has(l.index) || !p || !validQty(l.qty, line[5] || p.satuan) || !["good", "damaged"].includes(l.condition)) return "Barang retur tidak valid";
          indexes.add(l.index);
          const key = r.no + ":" + l.index;
          used.set(key, (used.get(key) || 0) + l.qty);
          if (used.get(key) > line[1] + 1e-5) return "Jumlah retur melebihi penjualan";
          cost += l.qty * line[3];
        }
        if (Math.abs(cost - r.cost) > 1e-5) return "Harga beli retur tidak sesuai rincian";
        refunded.set(r.no, (refunded.get(r.no) || 0) + r.amount);
        if (refunded.get(r.no) > tx.total - tx.ongkir) return "Dana retur melebihi penjualan barang";
        const cash = (o.cash || []).filter((c) => c.returnId === r.id);
        if (cash.length !== 1 || cash[0].type !== "refund" || cash[0].amount !== r.amount || cash[0].method !== r.method || cash[0].by !== r.by || cash[0].t !== r.t) return "Catatan pengembalian dana tidak sesuai retur";
      }
      const returnIds = new Set((o.returns || []).map((r) => r.id));
      if ((o.cash || []).some((c) => c.type === "refund" && !returnIds.has(c.returnId))) return "Referensi pengembalian dana tidak ditemukan";
      const open = /* @__PURE__ */ new Map(), activeUsers = /* @__PURE__ */ new Set();
      for (const a of o.openShifts || []) {
        if (!Number.isSafeInteger(a.awal) || a.awal < 0 || !validTime(a.from) || !validTime(a.openedAt) || a.from > a.openedAt || !users.has(a.username) || a.closedAt !== void 0 && (!validTime(a.closedAt) || a.closedAt < a.openedAt)) return "Data buka kasir rusak";
        if (!a.closedAt) {
          if (activeUsers.has(a.username)) return "Kasir memiliki lebih dari satu shift aktif";
          activeUsers.add(a.username);
        }
        open.set(a.id, a);
      }
      const linked = /* @__PURE__ */ __name((x, by) => x.shiftId === void 0 || open.has(x.shiftId), "linked");
      for (const x of o.tx) {
        if (!linked(x, x.kasir) || x.lunasInfo && !linked(x.lunasInfo, x.lunasInfo.by) || x.metode === "BON" && x.bon.payments.some((p) => !linked(p, p.by))) return "Referensi shift pembayaran tidak valid";
      }
      if ((o.cash || []).some((c) => !linked(c, c.by)) || (o.shift || []).some((s) => !linked(s, s.kasir))) return "Referensi tutup kasir tidak valid";
      for (const a of o.audit || []) if (!validTime(a.t) || !Array.isArray(a.changes) || !a.changes.every((c) => c && typeof c.jenis === "string" && typeof c.ref === "string") || typeof a.by !== "string" || a.by && !users.has(a.by)) return "Riwayat perubahan rusak";
      return null;
    };
    S2.activeShift = () => S2.db.get().openShifts.find((x) => !x.closedAt);
    const oldState = S2.shiftState;
    S2.shiftState = (username) => {
      const st = oldState(username), active = S2.activeShift(username);
      st.awal = active ? active.awal : null;
      const range = S2.shiftWindow(username), cash = S2.db.get().cash.filter((c) => S2.inShift(c, range));
      st.kasMasuk = cash.filter((c) => c.method === "T" && c.type === "in").reduce((n, c) => n + c.amount, 0);
      st.kasKeluar = cash.filter((c) => c.method === "T" && c.type !== "in").reduce((n, c) => n + c.amount, 0);
      st.penjualanTunai = st.tunai;
      st.tunai += st.kasMasuk - st.kasKeluar;
      return st;
    };
    S2.openShift = (awal) => {
      const s = user(false), db = S2.db.get();
      if (S2.activeShift()) throw new Error("Kasir sudah dibuka; uang awal laci dikunci sampai tutup kasir");
      awal = S2.moneyValue(awal);
      if (!Number.isSafeInteger(awal) || awal < 0) throw new Error("Uang awal laci tidak valid");
      const r = { id: id("O"), username: s.username, awal, openedAt: Date2.now(), from: S2.shiftState(s.username).from };
      db.openShifts.push(r);
      S2.db.save();
      return r;
    };
    const close = S2.closeShift;
    S2.closeShift = (o) => {
      const s = user(false), a = S2.activeShift();
      if (!a) throw new Error("Buka kasir dan catat uang awal laci terlebih dahulu");
      const r = close(Object.assign({}, o, { awal: a.awal }));
      return r;
    };
    S2.CASH_KAT = { "out:biaya": "Biaya toko", "out:prive": "Ambil pribadi (owner)", "out:pinjaman": "Kasbon karyawan", "out:supplier": "Bayar supplier", "in:modal": "Tambah modal (deposit)", "in:pinjaman_kembali": "Kasbon dibayar" };
    S2.cashKat = (c) => c.type === "refund" ? "refund" : c.kategori || (c.type === "in" ? "modal" : "biaya");
    S2.cashLabel = (c) => (c.type === "refund" ? "Pengembalian dana" : c.pihak === "owner" && S2.cashKat(c) === "pinjaman_kembali" ? "Owner mengembalikan uang" : c.pihak === "owner" && S2.cashKat(c) === "pinjaman" ? "Pinjaman owner (catatan lama)" : S2.CASH_KAT[c.type + ":" + S2.cashKat(c)] || c.type) + (c.pihak === "karyawan" ? " \xB7 Karyawan " + ((S2.employees().find((e) => e.id === c.karyawanId) || {}).nama || "-") : "");
    S2.GAJIAN = 28;
    S2.employees = () => S2.db.get().employees || [];
    S2.nextGajian = (now) => {
      const n = now || Date2.now(), d = new Date2(n), at = /* @__PURE__ */ __name((y, m) => new Date2(y, m, Math.min(S2.GAJIAN, new Date2(y, m + 1, 0).getDate()), 23, 59, 59, 999).getTime(), "at");
      let t = at(d.getFullYear(), d.getMonth());
      if (t < n) t = at(d.getFullYear(), d.getMonth() + 1);
      return t;
    };
    S2.kasbonSaldo = (e) => {
      const cash = S2.db.get().cash, sum = /* @__PURE__ */ __name((kat, type) => cash.filter((c) => c.karyawanId === e.id && c.type === type && c.kategori === kat).reduce((a, c) => a + c.amount, 0), "sum");
      return sum("pinjaman", "out") - sum("pinjaman_kembali", "in") - (e.potongan || []).reduce((a, p) => a + p.amount, 0);
    };
    S2.saveEmployee = (o) => {
      const s = user(true), db = S2.db.get();
      if (!Array.isArray(db.employees)) db.employees = [];
      const nama = String(o.nama || "").trim().replace(/\s+/g, " "), key = S2.custKey(nama), gaji = S2.moneyValue(o.gaji);
      if (!nama || nama.length > 80 || !key) throw new Error("Nama karyawan wajib diisi (maksimal 80 karakter)");
      if (!Number.isSafeInteger(gaji) || gaji < 0 || gaji > 1e9) throw new Error("Gaji harus berupa rupiah bulat, 0 sampai 1.000.000.000");
      if (db.employees.some((e2) => S2.custKey(e2.nama) === key && e2.id !== o.id)) throw new Error("Nama karyawan sudah ada. Beri pembeda pada nama.");
      let e = o.id ? db.employees.find((x) => x.id === o.id) : null;
      if (o.id && !e) throw new Error("Karyawan tidak ditemukan");
      const before = e ? JSON.stringify(e) : null;
      if (e) {
        e.nama = nama;
        e.gaji = gaji;
        if (o.aktif !== void 0) e.aktif = !!o.aktif;
        if (e.aktif === false && S2.kasbonSaldo(e) > 0) {
          Object.assign(e, JSON.parse(before));
          throw new Error("Karyawan masih punya kasbon. Lunasi atau potong gaji dulu sebelum dinonaktifkan.");
        }
      } else {
        e = { id: "K" + String(db.employees.reduce((m, x) => Math.max(m, parseInt(String(x.id).slice(1), 10) || 0), 0) + 1).padStart(3, "0"), nama, gaji, aktif: true, potongan: [], dibuat: Date2.now(), by: s.username };
        db.employees.push(e);
      }
      try {
        S2.db.save();
      } catch (err) {
        if (before) Object.assign(e, JSON.parse(before));
        else db.employees.pop();
        throw err;
      }
      return e;
    };
    S2.potongGaji = (o) => {
      const s = user(true), e = S2.employees().find((x) => x.id === o.karyawanId), amount = S2.moneyValue(o.amount);
      if (!e) throw new Error("Karyawan tidak ditemukan");
      if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error("Nominal potongan harus lebih dari Rp 0");
      if (amount > S2.kasbonSaldo(e)) throw new Error("Potongan melebihi sisa kasbon " + S2.rp(S2.kasbonSaldo(e)));
      const p = { id: id("G"), t: Date2.now(), amount, by: s.username, note: String(o.note || "").trim().slice(0, 200) };
      (e.potongan = e.potongan || []).push(p);
      try {
        S2.db.save();
      } catch (err) {
        e.potongan.pop();
        throw err;
      }
      return p;
    };
    S2.addCash = (o) => {
      const s = user(false), amount = S2.moneyValue(o.amount), note = String(o.note || "").trim();
      if (s.role !== "owner" && !S2.activeShift(s.username)) throw new Error("Buka kasir dahulu di menu Buka / Tutup Kasir");
      if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error("Nominal harus lebih dari Rp 0");
      if (!["in", "out"].includes(o.type) || !["T", "B", "Q"].includes(o.method)) throw new Error("Jenis / metode uang tidak valid");
      const kategori = o.kategori || (o.type === "in" ? "modal" : "biaya");
      if (!S2.CASH_KAT[o.type + ":" + kategori] || kategori === "supplier") throw new Error("Kategori uang toko tidak valid. Pembayaran supplier dicatat dari menu Supplier.");
      if (o.type === "in" || kategori !== "biaya") user(true);
      let pihak, karyawanId;
      if (kategori === "pinjaman" || kategori === "pinjaman_kembali") {
        pihak = o.pihak;
        if (!["karyawan", "owner"].includes(pihak)) throw new Error("Pilih pihaknya: karyawan atau owner");
        if (kategori === "pinjaman" && pihak !== "karyawan") throw new Error("Kasbon hanya untuk karyawan. Owner yang mengambil uang toko dicatat lewat Ambil pribadi.");
        if (pihak === "karyawan") {
          const e = S2.employees().find((x) => x.id === o.karyawanId && x.aktif !== false);
          if (!e) throw new Error("Pilih karyawan dari daftar");
          karyawanId = e.id;
          const saldo = S2.kasbonSaldo(e);
          if (kategori === "pinjaman") {
            if (!(e.gaji > 0)) throw new Error("Isi gaji karyawan dahulu di tab Karyawan dan kasbon");
            if (saldo + amount > e.gaji) throw new Error("Kasbon melebihi gaji. Batas kasbon " + S2.rp(Math.max(0, e.gaji - saldo)) + ". Ubah gaji di tab Karyawan bila perlu.");
          } else if (amount > saldo) throw new Error("Melebihi sisa kasbon karyawan (" + S2.rp(saldo) + ")");
        }
      } else if (o.pihak || o.karyawanId) throw new Error("Pihak hanya untuk kasbon karyawan atau pengembalian");
      if (note.length < 3) throw new Error("Keterangan wajib diisi, minimal 3 huruf");
      if (o.method !== "T" && String(o.ref || "").trim().length < 4) throw new Error("Isi referensi transfer / QRIS minimal 4 karakter");
      const shiftNow = S2.activeShift(s.username);
      if (shiftNow && s.role !== "owner" && o.method === "T" && o.type === "out" && amount > shiftNow.awal + S2.shiftState(s.username).tunai) throw new Error("Uang tunai di laci tidak cukup");
      const c = { id: id("C"), t: Date2.now(), by: s.username, type: o.type, kategori, amount, method: o.method, note, ref: String(o.ref || "").trim() };
      if (shiftNow) c.shiftId = shiftNow.id;
      if (pihak) {
        c.pihak = pihak;
        if (karyawanId) c.karyawanId = karyawanId;
      }
      S2.db.get().cash.push(c);
      S2.db.save();
      return c;
    };
    S2.deleteCash = (o) => {
      user(true);
      const list = S2.db.get().cash, i = list.findIndex((c2) => c2.id === o.id);
      if (i < 0) throw new Error("Catatan tidak ditemukan");
      if (list[i].kategori === "supplier") throw new Error("Pembayaran supplier tidak bisa dihapus dari sini");
      if (list[i].type === "refund") throw new Error("Pengembalian dana retur dihapus lewat Pengaturan, Hapus riwayat retur");
      const [c] = list.splice(i, 1);
      try {
        S2.db.save();
      } catch (err) {
        list.splice(i, 0, c);
        throw err;
      }
      return c;
    };
    S2.deletePotongan = (o) => {
      user(true);
      const e = S2.employees().find((x) => x.id === o.karyawanId), i = e ? (e.potongan || []).findIndex((p2) => p2.id === o.id) : -1;
      if (i < 0) throw new Error("Potongan gaji tidak ditemukan");
      const [p] = e.potongan.splice(i, 1);
      try {
        S2.db.save();
      } catch (err) {
        e.potongan.splice(i, 0, p);
        throw err;
      }
      return p;
    };
    S2.returnedQty = (no, index) => S2.db.get().returns.filter((r) => r.no === no).reduce((n, r) => n + r.lines.filter((l) => l.index === index).reduce((a, l) => a + l.qty, 0), 0);
    S2.returnQuote = (no, lines) => {
      const tx = S2.db.get().tx.find((x) => x.no === no);
      if (!tx || tx.batal || !tx.lunas || tx.metode === "BON") throw new Error("Retur hanya untuk nota lunas non-BON yang belum dibatalkan");
      const seen = /* @__PURE__ */ new Set();
      let amount = 0, cost = 0;
      if (!lines.length) throw new Error("Isi jumlah barang yang dikembalikan");
      const subtotal = tx.items.reduce((n, l) => n + Math.round(l[1] * l[2]), 0), ratio = (subtotal - tx.diskon) / subtotal;
      for (const l of lines) {
        if (!Number.isInteger(l.index) || seen.has(l.index)) throw new Error("Baris retur ganda / tidak valid");
        seen.add(l.index);
        const line = tx.items[l.index], p = line && S2.P(line[0]);
        if (!p) throw new Error("Barang retur tidak ditemukan");
        if (!Number.isFinite(l.qty) || l.qty <= 0 || Math.abs(S2.round2(l.qty) - l.qty) > 1e-5 || !S2.isDecimalName(line[5] || p.satuan) && !Number.isInteger(l.qty)) throw new Error("Jumlah retur tidak valid");
        const prev = S2.returnedQty(no, l.index);
        if (prev + l.qty > line[1] + 1e-5) throw new Error("Jumlah retur melebihi sisa pada nota");
        if (!["good", "damaged"].includes(l.condition)) throw new Error("Pilih kondisi barang");
        amount += Math.round((prev + l.qty) * line[2] * ratio) - Math.round(prev * line[2] * ratio);
        cost += l.qty * line[3];
      }
      const paidBack = S2.db.get().returns.filter((r) => r.no === no).reduce((n, r) => n + r.amount, 0);
      amount = Math.min(amount, tx.total - tx.ongkir - paidBack);
      if (amount <= 0) throw new Error("Tidak ada nilai barang yang dapat dikembalikan");
      return { amount, cost };
    };
    S2.returnItems = (o) => {
      const s = user(true), quote = S2.returnQuote(o.no, o.lines), tx = S2.db.get().tx.find((x) => x.no === o.no), db = S2.db.get(), reason = String(o.reason || "").trim();
      if (reason.length < 3) throw new Error("Alasan retur wajib diisi");
      if (!["T", "B", "Q"].includes(o.method)) throw new Error("Metode pengembalian tidak valid");
      if (o.method !== "T" && String(o.ref || "").trim().length < 4) throw new Error("Referensi pengembalian dana wajib diisi");
      if (o.method === "T" && s.role !== "owner" && (!S2.activeShift(s.username) || quote.amount > S2.activeShift(s.username).awal + S2.shiftState(s.username).tunai)) throw new Error("Buka kasir dengan uang tunai yang cukup untuk pengembalian");
      const r = { id: id("R"), no: o.no, t: Date2.now(), by: s.username, lines: clone2(o.lines), amount: quote.amount, cost: quote.cost, reason, method: o.method, ref: String(o.ref || "").trim() };
      o.lines.forEach((l) => {
        if (l.condition !== "good") return;
        const line = tx.items[l.index], p = S2.P(line[0]), isi = S2.lineIsi(line), base = S2.round2(l.qty * isi);
        p.harga_beli = Math.round((p.stok * p.harga_beli + base * (line[3] / isi)) / (p.stok + base));
        p.stok = S2.round2(p.stok + base);
        S2.moveWarna(p, line[9], base);
        const kr = { id: id("K"), t: r.t, pid: p.id, delta: base, alasan: "Retur " + r.id + " / " + o.no + ": " + reason, by: s.username };
        if (S2.hasWarna(p) && line[9]) kr.warna = line[9];
        db.koreksi.push(kr);
      });
      const cash = { id: id("C"), t: r.t, by: s.username, type: "refund", amount: r.amount, method: o.method, note: "Pengembalian dana " + r.id + " / " + o.no, ref: r.ref, returnId: r.id }, active = S2.activeShift(s.username);
      if (active) cash.shiftId = active.id;
      db.returns.push(r);
      db.cash.push(cash);
      S2.db.save();
      return r;
    };
    S2.returnTotals = (from, to) => S2.db.get().returns.filter((r) => r.t >= from && r.t < to).reduce((a, r) => {
      a.amount += r.amount;
      a.cost += r.cost;
      return a;
    }, { amount: 0, cost: 0 });
    S2.supplierProfiles = () => S2.db.get().supplierProfiles || [];
    S2.supplierBills = () => S2.db.get().supplierBills || [];
    S2.RSI = /^Retur (?:Sell In|barang masuk) (\S+)/;
    S2.billLines = (b) => {
      if (b.pesan === "dipesan") return (b.items || []).map((it) => {
        const p = S2.P(it.pid);
        return { m: { id: "", pid: it.pid, warna: it.warna }, p, merk: p && p.merk && p.merk !== "-" ? p.merk : p && p.jenis || "Lainnya", qty: it.qty, ret: 0, hb: it.hb, sub: Math.round(it.qty * it.hb), potong: 0, planned: true };
      });
      if (!b.masukIds) return [];
      const db = S2.db.get(), back = {};
      db.koreksi.forEach((k) => {
        const m = S2.RSI.exec(k.alasan || "");
        if (m) back[m[1]] = (back[m[1]] || 0) - k.delta;
      });
      return b.masukIds.map((id2) => db.masuk.find((x) => x.id === id2)).filter((m) => m && !m.batal).map((m) => {
        const p = S2.P(m.pid), ret = S2.round2(back[m.id] || 0);
        return { m, p, merk: (p && p.merk && p.merk !== "-" ? p.merk : p && p.jenis) || "Lainnya", qty: m.qty, ret, hb: m.hb, sub: Math.round(m.qty * m.hb), potong: Math.round(ret * m.hb), pending: !!m.pending };
      });
    };
    S2.billOfMasuk = (mid) => S2.supplierBills().find((b) => !b.batal && b.masukIds && b.masukIds.includes(mid));
    S2.billTotal = (b) => b.jenis === "titip" ? Math.round((b.sold || 0) * b.hb) : b.masukIds || b.items ? S2.billLines(b).reduce((a, l) => a + l.sub - l.potong, 0) : b.total;
    S2.tagihMasuk = (m, hari) => {
      const db = S2.db.get();
      if (!Array.isArray(db.supplierBills)) db.supplierBills = [];
      if (!m.supplier) throw new Error("Isi nama supplier untuk mencatat utang");
      const day = S2.startOfDay(m.t), same = db.supplierBills.find((b2) => !b2.batal && b2.masukIds && b2.supplier === m.supplier && (m.sj ? b2.no === m.sj : !b2.no && S2.startOfDay(b2.t) === day));
      if (same) {
        same.masukIds.push(m.id);
        m.billId = same.id;
        return same;
      }
      const d = Math.max(0, Math.min(365, Math.floor(Number(hari) || 30)));
      const b = { id: id("B"), jenis: "tagihan", supplier: m.supplier, no: m.sj || "", t: m.t, due: day + d * 864e5 + 864e5 - 1, ket: "Dari Barang Masuk", masukIds: [m.id], pays: [], by: m.by, dibuat: Date2.now() };
      db.supplierBills.push(b);
      m.billId = b.id;
      return b;
    };
    S2.billPaid = (b) => (b.pays || []).reduce((a, p) => a + p.amount, 0);
    S2.billSisa = (b) => b.batal ? 0 : Math.max(0, S2.billTotal(b) - S2.billPaid(b));
    S2.billJadwal = (b, now) => {
      const tm = b.termin;
      if (!tm || tm.jenis !== "tenor" || b.batal) return [];
      const n = now || Date2.now(), total = S2.billTotal(b), dp = tm.dp || 0, rest = Math.max(0, total - dp), k = tm.kali, base = Math.floor(rest / k), paid = S2.billPaid(b);
      let cum = dp, firstOpen = true;
      return Array.from({ length: k }, (_, i) => {
        const plan = i === k - 1 ? rest - base * (k - 1) : base;
        cum += plan;
        const due = S2.startOfDay(b.t) + (i + 1) * tm.interval * 864e5 + 864e5 - 1;
        let state = paid >= cum ? "ok" : due < n ? "telat" : firstOpen ? "next" : "later";
        if (state !== "ok") firstOpen = false;
        return { i: i + 1, due, plan, state };
      });
    };
    S2.billState = (b, now) => {
      const n = now || Date2.now();
      if (b.batal) return "batal";
      if (b.pesan === "dipesan" && !S2.billPaid(b)) return "dipesan";
      if (b.jenis === "tagihan" && S2.billSisa(b) === 0 && b.pesan !== "dipesan") return "lunas";
      if (b.jenis === "titip") {
        const open = b.qty - (b.sold || 0) - (b.returned || 0);
        if (open <= 0 && S2.billSisa(b) === 0) return "lunas";
        return S2.billSisa(b) > 0 && b.due && b.due < n ? "telat" : "buka";
      }
      if (S2.billSisa(b) === 0) return "lunas";
      const js = S2.billJadwal(b, n);
      if (js.length) {
        if (js.some((x) => x.state === "telat")) return "telat";
        const nx = js.find((x) => x.state === "next");
        return nx && nx.due - n <= 3 * 864e5 ? "segera" : "buka";
      }
      if (!b.due) return "buka";
      return b.due < n ? "telat" : b.due - n <= 3 * 864e5 ? "segera" : "buka";
    };
    S2.saveSupplier = (o) => {
      const s = user(true), db = S2.db.get();
      if (!Array.isArray(db.supplierProfiles)) db.supplierProfiles = [];
      const nama = String(o.nama || "").trim().replace(/\s+/g, " "), key = S2.custKey(nama);
      if (!nama || nama.length > 80 || !key) throw new Error("Nama supplier wajib diisi (maksimal 80 karakter)");
      const sales = String(o.sales || "").trim().slice(0, 80), catatan = String(o.catatan || "").trim().slice(0, 200);
      let telepon = String(o.telepon || "").trim();
      if (telepon) {
        const ph = S2.phoneCheck(telepon, { required: true });
        if (!ph.valid) throw new Error(ph.error);
        telepon = ph.national;
      }
      const hari = [...new Set((o.hari || []).map(Number))].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort();
      if (db.supplierProfiles.some((x) => S2.custKey(x.nama) === key && x.id !== o.id)) throw new Error('Supplier "' + nama + '" sudah terdaftar');
      let p = o.id ? db.supplierProfiles.find((x) => x.id === o.id) : null;
      if (o.id && !p) throw new Error("Supplier tidak ditemukan");
      const before = p ? JSON.stringify(p) : null;
      if (p) Object.assign(p, { nama, sales, telepon, hari, catatan });
      else {
        p = { id: "S" + String(db.supplierProfiles.reduce((m, x) => Math.max(m, parseInt(String(x.id).slice(1), 10) || 0), 0) + 1).padStart(3, "0"), nama, sales, telepon, hari, catatan, dibuat: Date2.now(), by: s.username };
        db.supplierProfiles.push(p);
      }
      if (!db.suppliers.includes(nama)) db.suppliers.push(nama);
      try {
        S2.db.save();
      } catch (err) {
        if (before) Object.assign(p, JSON.parse(before));
        else db.supplierProfiles.pop();
        throw err;
      }
      return p;
    };
    S2.addSupplierBill = (o) => {
      const s = user(true), db = S2.db.get();
      if (!Array.isArray(db.supplierBills)) db.supplierBills = [];
      const jenis = o.jenis === "titip" ? "titip" : "tagihan", supplier = String(o.supplier || "").trim().slice(0, 80);
      if (!supplier) throw new Error("Pilih atau isi nama supplier");
      const t = Number.isSafeInteger(o.t) ? o.t : Date2.now(), due = Number.isSafeInteger(o.due) ? o.due : 0;
      if (due && due < S2.startOfDay(t)) throw new Error("Jatuh tempo tidak boleh sebelum tanggal faktur");
      const b = { id: id("B"), jenis, supplier, no: String(o.no || "").trim().slice(0, 60), t, due, ket: String(o.ket || "").trim().slice(0, 200), pays: [], by: s.username, dibuat: Date2.now() };
      if (jenis === "tagihan") {
        const total = S2.moneyValue(o.total);
        if (!Number.isSafeInteger(total) || total <= 0 || total > 1e10) throw new Error("Total tagihan harus lebih dari Rp 0");
        b.total = total;
      } else {
        const p = S2.P(o.pid), qty = Number(o.qty), hb = S2.moneyValue(o.hb);
        if (!p) throw new Error("Pilih barang titipan");
        if (!(qty > 0) || qty > 1e6) throw new Error("Jumlah titipan harus lebih dari 0");
        if (!Number.isSafeInteger(hb) || hb <= 0) throw new Error("Harga setor ke supplier harus lebih dari Rp 0");
        Object.assign(b, { pid: p.id, qty: S2.round2(qty), hb, sold: 0, returned: 0 });
      }
      if (!db.suppliers.includes(supplier)) db.suppliers.push(supplier);
      ensureProfile(db, supplier, s.username);
      db.supplierBills.push(b);
      try {
        S2.db.save();
      } catch (err) {
        db.supplierBills.pop();
        throw err;
      }
      return b;
    };
    const sumberDana = /* @__PURE__ */ __name((s, o, amount, billId, label) => {
      const method = o.method;
      if (!["T", "B", "Q"].includes(method)) throw new Error("Pilih sumber dana pembayaran: tunai, transfer, atau QRIS");
      const ref = String(o.ref || "").trim().slice(0, 80);
      if (method !== "T" && ref.length < 4) throw new Error("Isi referensi transfer / QRIS minimal 4 karakter");
      const c = { id: id("C"), t: Date2.now(), by: s.username, type: "out", kategori: "supplier", amount, method, note: label, ref, billId };
      if (method === "T") {
        const sh = S2.activeShift(s.username);
        if (!sh) throw new Error("Buka kasir dahulu untuk bayar tunai dari laci");
        if (amount > sh.awal + S2.shiftState(s.username).tunai) throw new Error("Uang tunai di laci tidak cukup");
        c.shiftId = sh.id;
      }
      return c;
    }, "sumberDana");
    const catatBayar = /* @__PURE__ */ __name((s, o, b, amount, note, t) => {
      const c = sumberDana(s, o, amount, b.id, (note || "Bayar supplier") + " \xB7 " + b.supplier);
      const p = { id: id("Y"), t: t || Date2.now(), amount, by: s.username, note, method: c.method, ref: c.ref, cashId: c.id };
      c.payId = p.id;
      return { p, c };
    }, "catatBayar");
    S2.paySupplierBill = (o) => {
      const s = user(true), b = S2.supplierBills().find((x) => x.id === o.id), amount = S2.moneyValue(o.amount);
      if (!b || b.batal) throw new Error("Tagihan tidak ditemukan");
      if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error("Nominal bayar harus lebih dari Rp 0");
      if (amount > S2.billSisa(b)) throw new Error("Nominal melebihi sisa tagihan " + S2.rp(S2.billSisa(b)));
      const { p, c } = catatBayar(s, o, b, amount, String(o.note || "").trim().slice(0, 200));
      const cash = S2.db.get().cash;
      b.pays.push(p);
      cash.push(c);
      try {
        S2.db.save();
      } catch (err) {
        b.pays.pop();
        cash.pop();
        throw err;
      }
      return p;
    };
    S2.titipUpdate = (o) => {
      user(true);
      const b = S2.supplierBills().find((x) => x.id === o.id);
      if (!b || b.batal || b.jenis !== "titip") throw new Error("Titip jual tidak ditemukan");
      const sold = Number(o.sold || 0), ret = Number(o.returned || 0);
      if (!(sold >= 0) || !(ret >= 0) || !(sold + ret > 0)) throw new Error("Isi jumlah terjual atau dikembalikan");
      if (S2.round2(b.sold + b.returned + sold + ret) > b.qty) throw new Error("Melebihi jumlah titipan (sisa " + S2.num(S2.round2(b.qty - b.sold - b.returned)) + ")");
      const bs = b.sold, br = b.returned;
      b.sold = S2.round2(b.sold + sold);
      b.returned = S2.round2(b.returned + ret);
      try {
        S2.db.save();
      } catch (err) {
        b.sold = bs;
        b.returned = br;
        throw err;
      }
      return b;
    };
    S2.voidSupplierBill = (o) => {
      user(true);
      const b = S2.supplierBills().find((x) => x.id === o.id);
      if (!b || b.batal) throw new Error("Catatan tidak ditemukan");
      if (b.pays.length) throw new Error("Sudah ada pembayaran, tidak bisa dibatalkan");
      const reason = String(o.reason || "").trim();
      if (reason.length < 3) throw new Error("Alasan pembatalan wajib diisi");
      b.batal = { t: Date2.now(), reason };
      try {
        S2.db.save();
      } catch (err) {
        delete b.batal;
        throw err;
      }
      return b;
    };
    const terimaBarang = /* @__PURE__ */ __name((b) => {
      b.items.forEach((it) => {
        if (it.masukId) return;
        const m = S2.addStockIn({ pid: it.pid, warna: it.warna, qty: it.qty, hb: it.hb, supplier: b.supplier, sj: b.no });
        it.masukId = m.id;
        m.billId = b.id;
        b.masukIds.push(m.id);
      });
      b.pesan = "diterima";
      b.terimaT = Date2.now();
    }, "terimaBarang");
    const ensureProfile = /* @__PURE__ */ __name((db, nama, by) => {
      if (!Array.isArray(db.supplierProfiles)) db.supplierProfiles = [];
      const key = S2.custKey(nama);
      if (!key || db.supplierProfiles.some((x) => S2.custKey(x.nama) === key)) return;
      db.supplierProfiles.push({ id: "S" + String(db.supplierProfiles.reduce((m, x) => Math.max(m, parseInt(String(x.id).slice(1), 10) || 0), 0) + 1).padStart(3, "0"), nama, sales: "", telepon: "", hari: [], catatan: "", dibuat: Date2.now(), by });
    }, "ensureProfile");
    S2.pesanSupplier = (o) => {
      const s = user(true), db = S2.db.get();
      if (!Array.isArray(db.supplierBills)) db.supplierBills = [];
      const supplier = String(o.supplier || "").trim().slice(0, 80);
      if (!supplier) throw new Error("Pilih atau isi nama supplier");
      if (!Array.isArray(o.items) || !o.items.length || o.items.length > 200) throw new Error("Tambahkan minimal satu barang");
      const seen = /* @__PURE__ */ new Set(), items = o.items.map((x) => {
        const p = S2.P(x.pid), qty = Number(x.qty), hb = S2.moneyValue(x.hb), warna = String(x.warna || "").trim();
        if (!p) throw new Error("Barang tidak ditemukan, pilih dari daftar");
        if (S2.hasWarna(p) && !p.warna.includes(warna)) throw new Error("Pilih warna untuk " + p.nama);
        if (!S2.hasWarna(p) && warna) throw new Error(p.nama + " tidak punya pilihan warna");
        const dk = p.id + "|" + warna;
        if (seen.has(dk)) throw new Error(p.nama + (warna ? " (" + warna + ")" : "") + " dobel, gabungkan jumlahnya");
        if (!(qty > 0) || qty > 1e6) throw new Error("Jumlah " + p.nama + " harus lebih dari 0");
        if (!S2.isDecimalUnit(p) && !Number.isInteger(qty)) throw new Error("Jumlah " + p.nama + " harus bilangan bulat");
        if (!Number.isSafeInteger(hb) || hb < 0) throw new Error("Harga beli " + p.nama + " tidak valid");
        seen.add(dk);
        const row = { pid: p.id, qty: S2.round2(qty), hb };
        if (warna) row.warna = warna;
        return row;
      });
      const total = items.reduce((a, it) => a + Math.round(it.qty * it.hb), 0);
      if (total <= 0) throw new Error("Total pesanan harus lebih dari Rp 0");
      const t = Date2.now(), jenis = ["lunas", "tempo", "tenor"].includes(o.bayar) ? o.bayar : "lunas";
      const cashNew = [];
      const b = { id: id("B"), jenis: "tagihan", supplier, no: String(o.no || "").trim().slice(0, 60), t, due: 0, ket: String(o.ket || "").trim().slice(0, 200), items, pesan: "dipesan", masukIds: [], pays: [], termin: { jenis }, by: s.username, dibuat: t };
      const hari = Math.max(0, Math.min(365, Math.floor(Number(o.hari) || 30)));
      if (jenis === "tempo") {
        b.termin.hari = hari;
        b.due = S2.startOfDay(t) + hari * 864e5 + 864e5 - 1;
      }
      if (jenis === "tenor") {
        const kali = Math.floor(Number(o.kali)), interval = Number(o.interval), dp = S2.moneyValue(o.dp || 0);
        if (!(kali >= 2 && kali <= 12)) throw new Error("Jumlah cicilan 2 sampai 12 kali");
        if (![7, 14, 30].includes(interval)) throw new Error("Jarak cicilan 7, 14, atau 30 hari");
        if (!Number.isSafeInteger(dp) || dp < 0 || dp >= total) throw new Error("Uang muka (DP) harus kurang dari total " + S2.rp(total));
        b.termin = { jenis, kali, interval, dp };
        b.due = S2.startOfDay(t) + kali * interval * 864e5 + 864e5 - 1;
        if (dp > 0) {
          const r = catatBayar(s, o, b, dp, "Uang muka (DP)", t);
          b.pays.push(r.p);
          cashNew.push(r.c);
        }
      }
      if (jenis === "lunas") {
        const r = catatBayar(s, o, b, total, "Lunas saat pesan", t);
        b.pays.push(r.p);
        cashNew.push(r.c);
      }
      if (cashNew.length) {
        if (!Array.isArray(db.cash)) db.cash = [];
        db.cash.push(...cashNew);
      }
      db.supplierBills.push(b);
      if (!db.suppliers.includes(supplier)) db.suppliers.push(supplier);
      ensureProfile(db, supplier, s.username);
      if (o.terima) terimaBarang(b);
      S2.db.save();
      return b;
    };
    S2.terimaPesanan = (o) => {
      user(true);
      const b = S2.supplierBills().find((x) => x.id === o.id);
      if (!b || b.batal || b.pesan !== "dipesan") throw new Error("Pesanan tidak ditemukan atau sudah diterima");
      terimaBarang(b);
      S2.db.save();
      return b;
    };
    S2.supplierReminders = (now) => {
      const n = now || Date2.now(), day = new Date2(n).getDay();
      const visits = S2.supplierProfiles().filter((p) => (p.hari || []).includes(day));
      const due = S2.supplierBills().filter((b) => ["telat", "segera"].includes(S2.billState(b, n)) && S2.billSisa(b) > 0);
      return { visits, due };
    };
    const rawSave = S2.db.save;
    let inside = false;
    S2.db.save = function() {
      if (!inside) return rawSave();
    };
    const atom = /* @__PURE__ */ __name((name, owner) => {
      const fn = S2[name];
      S2[name] = function(...args) {
        user(owner);
        S2.assertWritable();
        if (inside) return fn(...args);
        S2.db.get();
        inside = true;
        try {
          const out = fn(...args);
          if (name === "closeShift") {
            S2.db.get().openShifts.forEach((x) => {
              if (!x.closedAt) x.closedAt = out.to;
            });
          }
          inside = false;
          rawSave();
          return out;
        } catch (e) {
          inside = false;
          S2.db.reload();
          S2.db.get();
          throw e;
        }
      };
    }, "atom");
    for (const n of ["checkout", "confirmPayment", "receiveBon", "closeShift", "openShift", "addCash", "addStockIn", "adjustStock", "addProducts"]) if (S2[n]) atom(n, false);
    for (const n of ["addUser", "setUserActive"]) if (S2[n]) atom(n, "owner");
    for (const n of ["approveStockIn", "voidTx", "voidStockIn", "deleteProduct", "returnItems", "saveEmployee", "potongGaji", "deleteCash", "deletePotongan", "saveSupplier", "addSupplierBill", "paySupplierBill", "titipUpdate", "voidSupplierBill", "pesanSupplier", "terimaPesanan"]) if (S2[n]) atom(n, true);
    const voidIn = S2.voidStockIn;
    S2.voidStockIn = (id2, reason) => {
      const m = S2.db.get().masuk.find((x) => x.id === id2), p = m && S2.P(m.pid);
      if (m && p && !m.pending && m.hb !== p.harga_beli) throw new Error("Harga beli telah dihitung rata-rata. Gunakan Koreksi stok dan periksa harga beli agar pembatalan tidak mengubah nilai stok barang secara keliru.");
      return voidIn(id2, reason);
    };
    const voidTx = S2.voidTx;
    S2.voidTx = (no, reason) => {
      const tx = S2.db.get().tx.find((x) => x.no === no);
      if (tx && (tx.lunas || S2.db.get().returns.some((r) => r.no === no) || tx.metode === "BON" && S2.bonPaid(tx) > 0)) throw new Error("Nota sudah menerima pembayaran. Gunakan Retur barang di Kas & Retur; BON berbayar perlu penyelesaian pengembalian khusus.");
      return voidTx(no, reason);
    };
  })(window.SRB, window);
  const S = window.SRB;
  S.toast = () => {
  };
  S.session = () => actor;
  S.isOwner = () => actor?.role === "owner";
  S.db.get();
  return S;
}
__name(createEngine, "createEngine");

// server/store.mjs
var arrays = /* @__PURE__ */ new Set(["products", "suppliers", "customers", "employees", "supplierProfiles", "supplierBills", "tx", "masuk", "koreksi", "shift", "users", "cash", "returns", "openShifts", "audit", "members", "requests", "opname"]);
async function readAccess(db, subject) {
  const result = await db.batch([db.prepare("SELECT kind,payload FROM app_records WHERE kind IN ('members','users') AND idx>=0")]);
  const values = result[0].results.map((r) => ({ kind: r.kind, value: JSON.parse(r.payload) }));
  const member2 = values.find((r) => r.kind === "members" && r.value.subject === subject && r.value.active !== false)?.value;
  if (!member2) return null;
  const user = values.find((r) => r.kind === "users" && r.value.username === member2.username && r.value.aktif !== false)?.value;
  return user ? { member: member2, user } : null;
}
__name(readAccess, "readAccess");
async function readRevision(db) {
  return (await db.batch([db.prepare("SELECT revision FROM app_meta WHERE id=1")]))[0].results[0]?.revision ?? null;
}
__name(readRevision, "readRevision");
function records(data) {
  const out = /* @__PURE__ */ new Map();
  for (const [kind, value] of Object.entries(data)) {
    if (arrays.has(kind)) out.set(kind + ":array", { key: kind + ":array", kind, idx: -2, payload: "[]" });
    const entries = arrays.has(kind) ? value : [value];
    entries.forEach((v, i) => {
      const key = kind + ":" + i;
      out.set(key, { key, kind, idx: arrays.has(kind) ? i : -1, payload: JSON.stringify(v) });
    });
  }
  return out;
}
__name(records, "records");
var cache = null;
var META = "SELECT revision,nonce,updated_at FROM app_meta WHERE id=1";
var stamp = /* @__PURE__ */ __name((m) => m.revision + ":" + m.nonce + ":" + m.updated_at, "stamp");
/* Supabase: bila server ini sudah memegang revisi lebih lama, ambil hanya baris yang berubah.
   Bila jumlah barisnya tidak pas (ada yang terhapus), kembalikan null supaya semua data dibaca ulang. */
async function susulkan(db, meta) {
  const lama = cache;
  if (!db.perubahan || !lama || lama.asal !== db.asal || lama.revision >= meta.revision) return null;
  const [m, ubah, jumlah] = await db.batch([db.prepare(META), ...db.perubahan(lama.revision)]);
  const kunci = (r) => r.key || r.kind + ":" + (r.idx === -2 ? "array" : Math.max(r.idx, 0));
  const semua = new Map(lama.rows.map((r) => [kunci(r), r]));
  for (const r of ubah.results) semua.set(r.key, r);
  if (!m.results.length || semua.size !== jumlah.results[0].n) return null;
  const baris = [...semua.values()].sort((a, b) => a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : a.idx - b.idx);
  return { key: stamp(m.results[0]), revision: m.results[0].revision, rows: baris, asal: db.asal };
}
__name(susulkan, "susulkan");
async function readStore(db) {
  const meta = (await db.batch([db.prepare(META)]))[0].results[0];
  if (!meta) return null;
  let hit = cache?.key === stamp(meta) ? cache : null;
  if (!hit) {
    hit = cache = await susulkan(db, meta) || cache;
    if (hit?.key !== stamp(meta)) hit = null;
  }
  if (!hit) {
    const r = await db.batch([db.prepare(META), db.prepare("SELECT kind,idx,payload FROM app_records ORDER BY kind,idx")]);
    if (!r[0].results.length) return null;
    hit = cache = { key: stamp(r[0].results[0]), revision: r[0].results[0].revision, rows: r[1].results, asal: db.asal };
  }
  const data = {};
  for (const row of hit.rows) {
    const v = JSON.parse(row.payload);
    if (row.idx < 0) data[row.kind] = v;
    else (data[row.kind] ??= []).push(v);
  }
  return { revision: hit.revision, data };
}
__name(readStore, "readStore");
async function commitStore(db, before, after, actor, operation, extra = [], auth = null) {
  const nonce = crypto.randomUUID(), revision = (before?.revision || 0) + 1, time = Date.now();
  const old = before ? records(before.data) : /* @__PURE__ */ new Map(), next = records(after);
  const changed = [...next.values()].filter((r) => old.get(r.key)?.payload !== r.payload);
  const deleted = [...old.keys()].filter((k) => !next.has(k));
  const guard = "EXISTS (SELECT 1 FROM app_meta WHERE id=1 AND nonce=?)";
  const statements = [before ? auth ? db.prepare("UPDATE app_meta SET revision=?,nonce=?,updated_at=? WHERE id=1 AND revision=? AND EXISTS(SELECT 1 FROM auth_credentials WHERE username=? AND epoch=?)").bind(revision, nonce, time, before.revision, auth.username, auth.epoch) : db.prepare("UPDATE app_meta SET revision=?,nonce=?,updated_at=? WHERE id=1 AND revision=?").bind(revision, nonce, time, before.revision) : db.prepare("INSERT OR IGNORE INTO app_meta(id,revision,nonce,updated_at) VALUES(1,?,?,?)").bind(revision, nonce, time)];
  if (deleted.length) statements.push(db.prepare(`DELETE FROM app_records WHERE key IN (SELECT value FROM json_each(?)) AND ${guard}`).bind(JSON.stringify(deleted), nonce));
  for (let i = 0; i < changed.length; i += 50) statements.push(db.prepare(`INSERT INTO app_records(key,kind,idx,payload) SELECT json_extract(value,'$.key'),json_extract(value,'$.kind'),json_extract(value,'$.idx'),json_extract(value,'$.payload') FROM json_each(?) WHERE ${guard} ON CONFLICT(key) DO UPDATE SET kind=excluded.kind,idx=excluded.idx,payload=excluded.payload`).bind(JSON.stringify(changed.slice(i, i + 50)), nonce));
  statements.push(db.prepare(`INSERT INTO server_events(at,actor,operation,revision) SELECT ?,?,?,? WHERE ${guard}`).bind(time, actor, operation, revision, nonce));
  statements.push(...extra.map((make) => make(guard, nonce)));
  const result = await db.batch(statements);
  if (result[0].meta.changes !== 1) return null;
  cache = { key: stamp({ revision, nonce, updated_at: time }), revision, rows: [...next.values()], asal: db.asal };
  return revision;
}
__name(commitStore, "commitStore");

// server/auth.mjs
import { randomBytes as randomBytes2, createHash, timingSafeEqual as timingSafeEqual2 } from "node:crypto";

// server/mail.mjs
var b64 = /* @__PURE__ */ __name((s) => Buffer.from(s, "utf8").toString("base64"), "b64");
var wrap = /* @__PURE__ */ __name((s) => s.replace(/.{1,76}/g, "$&\r\n").trimEnd(), "wrap");
var word = /* @__PURE__ */ __name((s) => "=?UTF-8?B?" + b64(s) + "?=", "word");
function mime({ from, name, to, subject, text, html }) {
  const bd = "b" + crypto.randomUUID().replace(/-/g, "");
  return [
    "From: " + (name ? word(name) + " <" + from + ">" : from),
    "To: <" + to + ">",
    "Subject: " + word(subject),
    "Date: " + (/* @__PURE__ */ new Date()).toUTCString(),
    "Message-ID: <" + crypto.randomUUID() + "@" + from.split("@")[1] + ">",
    "MIME-Version: 1.0",
    'Content-Type: multipart/alternative; boundary="' + bd + '"',
    "",
    "--" + bd,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    wrap(b64(text)),
    "--" + bd,
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    wrap(b64(html)),
    "--" + bd + "--",
    ""
  ].join("\r\n");
}
__name(mime, "mime");
var mailReady = /* @__PURE__ */ __name((env) => !!(env.MAIL_OUTBOX || env.BREVO_API_KEY && (env.BREVO_FROM || env.MAIL_FROM) || env.RESEND_API_KEY || env.EMAIL && env.MAIL_FROM), "mailReady");
async function sendMail(env, msg) {
  if (env.MAIL_OUTBOX) {
    env.MAIL_OUTBOX.push(msg);
    return;
  }
  const name = env.MAIL_NAME || "TB SRB";
  if (env.BREVO_API_KEY && (env.BREVO_FROM || env.MAIL_FROM)) {
    const r = await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "api-key": env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" }, body: JSON.stringify({ sender: { name, email: env.BREVO_FROM || env.MAIL_FROM }, to: [{ email: msg.to }], subject: msg.subject, htmlContent: msg.html, textContent: msg.text }) });
    if (!r.ok) throw new Error("Email gagal dikirim (" + r.status + ").");
    return;
  }
  if (env.RESEND_API_KEY && env.MAIL_FROM) {
    const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: "Bearer " + env.RESEND_API_KEY, "content-type": "application/json" }, body: JSON.stringify({ from: name + " <" + env.MAIL_FROM + ">", to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text }) });
    if (!r.ok) throw new Error("Email gagal dikirim (" + r.status + ").");
    return;
  }
  if (env.EMAIL && env.MAIL_FROM) {
    const { EmailMessage } = await import("cloudflare:email");
    await env.EMAIL.send(new EmailMessage(env.MAIL_FROM, msg.to, mime({ from: env.MAIL_FROM, name, ...msg })));
    return;
  }
  throw Object.assign(new Error("Pengiriman email belum diatur."), { status: 503 });
}
__name(sendMail, "sendMail");

// server/mail-template.mjs
var esc = /* @__PURE__ */ __name((v) => String(v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]), "esc");
var BLUE = "#0a68d8";
var NAVY = "#0b1b3a";
var MUTED = "#7a879b";
var BG = "#eef2f8";
var BOX = "#f6f8fc";
var RING = "#e8f1ff";
var FONT = "'DM Sans',Helvetica,Arial,sans-serif";
function shell({ origin, preheader, title, body }) {
  const logo = origin + "/assets/logo/logo-email.png";
  return '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(title) + '</title></head><body style="margin:0;padding:0;background:' + BG + ";font-family:" + FONT + ";color:" + NAVY + '"><div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">' + esc(preheader) + '</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:' + BG + '"><tr><td align="center" style="padding:36px 14px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:32px"><tr><td align="center" style="padding:36px 32px 34px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td width="88" height="88" align="center" bgcolor="' + RING + '" style="width:88px;height:88px;border-radius:44px;background:' + RING + '"><img src="' + esc(logo) + '" width="58" height="58" alt="TB SRB" style="display:block;margin:15px auto;width:58px;height:58px;border:0;border-radius:29px;color:' + BLUE + ';font-size:13px;font-weight:bold;line-height:58px;text-align:center"></td></tr></table>' + body + '</td></tr></table><div style="max-width:480px;padding:16px 8px 0;font-size:12px;line-height:1.6;color:' + MUTED + ';text-align:center">TB SRB \xB7 Material Bangunan dan Kelistrikan<br>Email otomatis, tidak perlu dibalas.</div></td></tr></table></body></html>';
}
__name(shell, "shell");
function resetRequestEmail({ origin, username, when, link }) {
  const row = /* @__PURE__ */ __name((k, v) => '<tr><td style="padding:9px 0;font-size:14px;color:' + MUTED + '">' + k + '</td><td align="right" style="padding:9px 0;font-size:14px;color:' + NAVY + '">' + esc(v) + "</td></tr>", "row");
  const body = '<h1 style="margin:26px 0 10px;font-size:26px;line-height:1.25;font-weight:500;letter-spacing:-.5px;color:' + NAVY + ';text-align:center">Permintaan reset password</h1><p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:' + MUTED + ';text-align:center">Seseorang meminta atur ulang password. Setujui bila Anda mengenalinya, lalu berikan kode yang muncul kepada pemilik akun.</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:' + BOX + ';border-radius:20px"><tr><td style="padding:10px 22px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">' + row("Akun", username) + row("Waktu permintaan", when) + row("Berlaku", "30 menit") + row("Tautan", "Sekali buka") + '</table></td></tr></table><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px"><tr><td align="center" bgcolor="' + BLUE + '" style="background:' + BLUE + ';border-radius:999px"><a href="' + esc(link) + '" style="display:block;padding:17px 20px;font-size:16px;font-weight:500;color:#ffffff;text-decoration:none;border-radius:999px">Setujui dan buat kode</a></td></tr></table><p style="margin:20px 0 0;font-size:12.5px;line-height:1.6;color:' + MUTED + ';text-align:center">Tidak mengenali permintaan ini? Abaikan saja email ini, tidak ada yang berubah.</p><p style="margin:12px 0 0;font-size:11.5px;line-height:1.5;color:' + MUTED + ';text-align:center;word-break:break-all">Tombol tidak jalan? Salin: <a href="' + esc(link) + '" style="color:' + BLUE + '">' + esc(link) + "</a></p>";
  return shell({ origin, preheader: "Akun " + username + " meminta reset password. Setujui dalam 30 menit.", title: "Permintaan reset password TB SRB", body });
}
__name(resetRequestEmail, "resetRequestEmail");

// server/mail-transaksi.mjs
// Pemberitahuan ke email pemilik (ADMIN_EMAIL) setiap ada transaksi kasir yang sudah tersimpan.
var CARA = { T: "Tunai", B: "Transfer", Q: "QRIS", BON: "BON" };
var rupiah = /* @__PURE__ */ __name((n) => (n < 0 ? "-" : "") + "Rp " + Math.abs(Math.round(n || 0)).toLocaleString("id-ID"), "rupiah");
function transaksiEmail({ origin, operation, result, data }) {
  const nama = /* @__PURE__ */ __name((u) => data.users.find((x) => x.username === u)?.nama || u || "-", "nama");
  let judul, subjek, angka, t = Date.now(), baris = [], items = [];
  if (operation === "checkout") {
    const x = result, menunggu = x.metode !== "BON" && x.lunas === false, sub = x.items.reduce((a, l) => a + Math.round(l[1] * l[2]), 0);
    t = x.t;
    angka = x.total;
    judul = menunggu ? "Nota menunggu pembayaran" : x.metode === "BON" ? "Penjualan BON" : "Penjualan baru";
    subjek = judul + " " + rupiah(x.total) + " (" + x.no + ")";
    items = x.items.map((l) => [l[4], Number(l[1]).toLocaleString("id-ID") + " " + l[5] + " x " + rupiah(l[2]), rupiah(l[1] * l[2])]);
    baris = [["No. nota", x.no], ["Pelanggan", x.pelanggan], ["Kasir", nama(x.kasir)], ["Cara bayar", CARA[x.metode]], ["Status", menunggu ? "Belum dibayar" : x.metode === "BON" ? "Belum lunas" : "Lunas"]];
    if (x.diskon || x.ongkir) baris.push(["Subtotal", rupiah(sub)]);
    if (x.diskon) baris.push(["Diskon", "-" + rupiah(x.diskon)]);
    if (x.ongkir) baris.push(["Ongkir", rupiah(x.ongkir)]);
    if (x.metode === "BON") baris.push(["Dibayar di awal", rupiah(x.bayar)], ["Sisa tagihan", rupiah(x.total - x.bayar)]);
    else if (x.metode === "T" && !menunggu) baris.push(["Uang diterima", rupiah(x.bayar)], ["Kembalian", rupiah(x.bayar - x.total)]);
    if (x.ref) baris.push(["Referensi", x.ref]);
  } else if (operation === "confirmPayment") {
    const x = result;
    t = x.lunasInfo.t;
    angka = x.total;
    judul = "Pembayaran diterima";
    subjek = judul + " " + rupiah(x.total) + " (" + x.no + ")";
    baris = [["No. nota", x.no], ["Pelanggan", x.pelanggan], ["Diterima oleh", nama(x.lunasInfo.by)], ["Cara bayar", CARA[x.metode]], ["Status", "Lunas"]];
    if (x.metode === "T") baris.push(["Uang diterima", rupiah(x.bayar)], ["Kembalian", rupiah(x.bayar - x.total)]);
    if (x.ref) baris.push(["Referensi", x.ref]);
  } else if (operation === "receiveBon") {
    const { tx: x, receipt: r, alokasi = [] } = result;
    t = r.t;
    angka = r.diterima || r.amount;
    judul = "Pembayaran BON";
    subjek = judul + " " + rupiah(angka) + " (" + x.no + ")";
    baris = [["No. nota", x.no], ["Pelanggan", x.pelanggan], ["Diterima oleh", nama(r.by)], ["Cara bayar", CARA[r.metode]], ["Sisa tagihan nota ini", r.after ? rupiah(r.after) : "Lunas"]];
    if (r.ref) baris.push(["Referensi", r.ref]);
    for (const a of alokasi) baris.push(["Dialihkan ke " + a.no, rupiah(a.amount)]);
  } else if (operation === "addCash") {
    const c = result, masuk = c.type === "in";
    t = c.t;
    angka = c.amount;
    judul = masuk ? "Uang masuk" : "Uang keluar";
    subjek = judul + " " + rupiah(c.amount) + ": " + c.note;
    baris = [["Jenis", { biaya: "Biaya toko", prive: "Ambil pribadi (owner)", pinjaman: "Kasbon karyawan", modal: "Tambah modal", pinjaman_kembali: "Pinjaman dikembalikan" }[c.kategori] || c.kategori], ["Keterangan", c.note], ["Dicatat oleh", nama(c.by)], ["Cara bayar", CARA[c.method]]];
    if (c.ref) baris.push(["Referensi", c.ref]);
  } else if (operation === "closeShift") {
    const r = result;
    t = r.to;
    angka = r.tunai + r.transfer + r.qris;
    judul = "Tutup kasir";
    subjek = judul + " " + rupiah(angka) + (r.selisih ? " (selisih " + rupiah(r.selisih) + ")" : "");
    baris = [["Kasir", nama(r.kasir)], ["Uang awal laci", rupiah(r.awal)], ["Tunai", rupiah(r.tunai)], ["Transfer", rupiah(r.transfer)], ["QRIS", rupiah(r.qris)], ["Uang fisik dihitung", rupiah(r.hitung)], ["Selisih", r.selisih ? rupiah(r.selisih) : "Tidak ada"]];
    if (r.catatan) baris.push(["Catatan", r.catatan]);
  } else return null;
  const waktu = new Date(t).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" }) + " WIB";
  baris.splice(1, 0, ["Waktu", waktu]);
  const sel = "padding:8px 0;font-size:14px;line-height:1.45;vertical-align:top;";
  const row = /* @__PURE__ */ __name(([k, v]) => '<tr><td style="' + sel + "color:" + MUTED + '">' + esc(k) + '</td><td align="right" style="' + sel + "padding-left:14px;color:" + NAVY + '">' + esc(v) + "</td></tr>", "row");
  const kotak = /* @__PURE__ */ __name((isi) => '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px;background:' + BOX + ';border-radius:20px"><tr><td style="padding:10px 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">' + isi + "</table></td></tr></table>", "kotak");
  const barang = items.map(([n, q, h]) => '<tr><td style="' + sel + "color:" + NAVY + '">' + esc(n) + '<br><span style="font-size:12.5px;color:' + MUTED + '">' + esc(q) + '</span></td><td align="right" style="' + sel + "padding-left:14px;white-space:nowrap;color:" + NAVY + '">' + esc(h) + "</td></tr>").join("");
  const body = '<h1 style="margin:24px 0 6px;font-size:20px;line-height:1.3;font-weight:500;color:' + NAVY + ';text-align:center">' + esc(judul) + '</h1><p style="margin:0 0 20px;font-size:30px;line-height:1.2;font-weight:600;color:' + BLUE + ';text-align:center">' + esc(rupiah(angka)) + "</p>" + kotak(baris.map(row).join("")) + (barang ? kotak(barang) : "") + '<p style="margin:22px 0 0;font-size:14px;text-align:center"><a href="' + esc(origin + "/") + '" style="color:' + BLUE + ';text-decoration:none">Buka aplikasi TB SRB</a></p>';
  const text = judul + " " + rupiah(angka) + "\n\n" + baris.map(([k, v]) => k + ": " + v).join("\n") + (items.length ? "\n\nBarang:\n" + items.map((i) => "- " + i[0] + ", " + i[1] + " = " + i[2]).join("\n") : "") + "\n\n" + origin + "/";
  return { subject: subjek.replace(/[\u0000-\u001f]+/g, " ").slice(0, 150), text, html: shell({ origin, preheader: baris.slice(0, 4).map((b) => b[1]).join(" \xB7 "), title: judul, body }) };
}
__name(transaksiEmail, "transaksiEmail");
// Email yang gagal tidak pernah menggagalkan transaksi: transaksinya sudah tersimpan lebih dulu.
async function kabariPemilik(env, isi) {
  try {
    if (!env.ADMIN_EMAIL || !mailReady(env)) return;
    const msg = transaksiEmail(isi);
    if (!msg) return;
    const kirim = /* @__PURE__ */ __name(() => sendMail(env, { to: env.ADMIN_EMAIL, ...msg }), "kirim");
    try {
      await kirim();
    } catch (e) {
      if (!/\((429|5\d\d)\)/.test(e.message)) throw e;
      await new Promise((r) => setTimeout(r, 1500));
      await kirim();
    }
  } catch (e) {
    console.error("Email transaksi tidak terkirim:", isi.operation, e.message);
  }
}
__name(kabariPemilik, "kabariPemilik");

// server/passwords.mjs
import { randomBytes, timingSafeEqual } from "node:crypto";
var fail = /* @__PURE__ */ __name((status, message) => {
  throw Object.assign(new Error(message), { status });
}, "fail");
var COMMON = /* @__PURE__ */ new Set(["password", "password1", "password123", "admin123", "admin1234", "administrator", "12345678", "123456789", "1234567890", "qwerty123", "qwertyui", "11111111", "00000000", "abc12345", "iloveyou", "tokobangunan", "tbsrb123", "tbsrb1234", "kasir123", "kasir1234", "owner123", "rahasia123"]);
function validatePassword(value, username) {
  if (typeof value !== "string" || [...value].length < 8) fail(422, "Password minimal 8 karakter.");
  const lower = value.toLowerCase();
  if (COMMON.has(lower) || typeof username === "string" && username && lower === username.toLowerCase()) fail(422, "Password terlalu mudah ditebak. Gunakan kombinasi lain.");
  if (Buffer.byteLength(value) > 72) fail(422, "Password maksimal 72 byte sesuai batas layanan login. Gunakan password yang lebih singkat.");
}
__name(validatePassword, "validatePassword");
var ITERATIONS = 1e5;
var enc = new TextEncoder();
var hashing = 0;
async function derive(password, saltHex, iterations) {
  if (hashing >= 2) fail(503, "Layanan masuk sedang sibuk. Coba kembali sebentar lagi.");
  hashing++;
  try {
    const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
    return Buffer.from(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: Buffer.from(saltHex, "hex"), iterations }, key, 256));
  } finally {
    hashing--;
  }
}
__name(derive, "derive");
async function hashPassword(password) {
  validatePassword(password);
  const salt = randomBytes(16).toString("hex");
  return "pbkdf2:sha256:" + ITERATIONS + ":" + salt + ":" + (await derive(password, salt, ITERATIONS)).toString("hex");
}
__name(hashPassword, "hashPassword");
var dummy = "pbkdf2:sha256:" + ITERATIONS + ":00000000000000000000000000000000:" + "00".repeat(32);
async function verifyPassword(password, stored) {
  if (typeof password !== "string" || Buffer.byteLength(password) > 512) return false;
  const match = /^pbkdf2:sha256:(\d{1,6}):([a-f0-9]{32}):([a-f0-9]{64})$/.exec(stored || "");
  const valid = !!match && Number(match[1]) >= 1 && Number(match[1]) <= ITERATIONS;
  const parts = valid ? match : /^pbkdf2:sha256:(\d+):([a-f0-9]{32}):([a-f0-9]{64})$/.exec(dummy);
  const key = await derive(password, parts[2], Number(parts[1]));
  return timingSafeEqual(key, Buffer.from(parts[3], "hex")) && valid;
}
__name(verifyPassword, "verifyPassword");

// server/password-provider.mjs
async function createCredential(password) {
  validatePassword(password);
  return hashPassword(password);
}
__name(createCredential, "createCredential");
async function checkCredential(password, stored) {
  return verifyPassword(password, stored);
}
__name(checkCredential, "checkCredential");
async function changeCredential(stored, password) {
  validatePassword(password);
  return hashPassword(password);
}
__name(changeCredential, "changeCredential");

// server/auth.mjs
var lifetime = 8 * 60 * 60 * 1e3;
var recoveryLifetime = 24 * 60 * 60 * 1e3;
var recoveryAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
async function issueRecovery(db, target, by) {
  const code = recoveryCode(), now = Date.now(), expires = now + recoveryLifetime;
  await run(db, "INSERT INTO auth_recovery(username,code_hash,expires_at,created_by,created_at) VALUES(?,?,?,?,?) ON CONFLICT(username) DO UPDATE SET code_hash=excluded.code_hash,expires_at=excluded.expires_at,created_by=excluded.created_by,created_at=excluded.created_at", target, digest(code.replace(/-/g, "")), expires, by, now);
  return { code, expiresAt: expires };
}
__name(issueRecovery, "issueRecovery");
function recoveryCode() {
  const b = randomBytes2(12);
  let s = "";
  for (const x of b) s += recoveryAlphabet[x % 32];
  return s.slice(0, 4) + "-" + s.slice(4, 8) + "-" + s.slice(8, 12);
}
__name(recoveryCode, "recoveryCode");
var fail2 = /* @__PURE__ */ __name((status, message) => {
  throw Object.assign(new Error(message), { status });
}, "fail");
var localIdentity = /* @__PURE__ */ __name((username) => ({ subject: "local:" + username, email: username + "@tb-srb.invalid" }), "localIdentity");
var digest = /* @__PURE__ */ __name((value) => createHash("sha256").update(value).digest("hex"), "digest");
var token = /* @__PURE__ */ __name(() => randomBytes2(32).toString("base64url"), "token");
var authJson = /* @__PURE__ */ __name((body, status = 200, headers = {}) => Response.json(body, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers } }), "authJson");
async function rows(db, sql, ...args) {
  return (await db.batch([db.prepare(sql).bind(...args)]))[0].results;
}
__name(rows, "rows");
async function run(db, sql, ...args) {
  return (await db.batch([db.prepare(sql).bind(...args)]))[0].meta.changes;
}
__name(run, "run");
function cookieName(env) {
  return env.DEV_HTTP === "1" ? "srb-local-session" : "__Host-srb-session";
}
__name(cookieName, "cookieName");
function sessionToken(request, env) {
  const name = cookieName(env) + "=";
  return (request.headers.get("Cookie") || "").split(";").map((s) => s.trim()).find((s) => s.startsWith(name))?.slice(name.length) || "";
}
__name(sessionToken, "sessionToken");
function cookie(value, env, age = lifetime / 1e3) {
  return cookieName(env) + "=" + value + "; Path=/; HttpOnly; SameSite=Strict" + (age === null ? "" : "; Max-Age=" + age) + (env.DEV_HTTP === "1" ? "" : "; Secure");
}
__name(cookie, "cookie");
function assertOrigin(request, env) {
  const origin = env.APP_ORIGIN;
  if (!origin || new URL(request.url).origin !== origin) fail2(400, "Alamat server tidak sesuai konfigurasi.");
  if (request.headers.get("Origin") !== origin || request.headers.get("X-SRB-Request") !== "app" || !request.headers.get("Content-Type")?.startsWith("application/json")) fail2(403, "Permintaan harus berasal dari aplikasi toko ini.");
}
__name(assertOrigin, "assertOrigin");
async function input(request) {
  const reader = request.body?.getReader(), chunks = [];
  let size = 0;
  if (reader) while (true) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.length;
    if (size > 4096) {
      await reader.cancel();
      fail2(413, "Permintaan terlalu besar.");
    }
    chunks.push(part.value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    fail2(400, "JSON tidak valid.");
  }
}
__name(input, "input");
async function limit(db, key, max, now = Date.now(), span = 15 * 60 * 1e3) {
  const base = span === 15 * 60 * 1e3 ? 0 : 1e9, window = base + Math.floor(now / span);
  const r = await db.batch([
    db.prepare("INSERT INTO auth_attempts(key,window,count) VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN window=excluded.window THEN count+1 ELSE 1 END, window=excluded.window").bind(digest(key), window),
    db.prepare("SELECT count FROM auth_attempts WHERE key=?").bind(digest(key)),
    db.prepare("DELETE FROM auth_attempts WHERE window<? AND window>=?").bind(window - 2, base)
  ]);
  if (r[1].results[0].count > max) fail2(429, "Terlalu banyak percobaan. Coba kembali dalam " + Math.round(span / 6e4) + " menit.");
}
__name(limit, "limit");
async function authenticated(request, env) {
  const raw = sessionToken(request, env);
  if (!/^[A-Za-z0-9_-]{43}$/.test(raw)) return null;
  const found = await rows(env.DB, "SELECT s.username,s.epoch FROM auth_sessions s JOIN auth_credentials c ON c.username=s.username AND c.epoch=s.epoch WHERE s.token_hash=? AND s.expires_at>? AND c.busy_until<=?", digest(raw), Date.now(), Date.now());
  const foundUser = found[0];
  if (!foundUser) return null;
  const access = await readAccess(env.DB, "local:" + foundUser.username);
  if (!access) return null;
  const { user, member: member2 } = access;
  return { ...localIdentity(user.username), username: user.username, role: member2.role, epoch: foundUser.epoch };
}
__name(authenticated, "authenticated");
async function newSession(env, username, epoch) {
  const raw = token(), now = Date.now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM auth_sessions WHERE expires_at<=?").bind(now),
    env.DB.prepare("INSERT INTO auth_sessions(token_hash,username,epoch,created_at,expires_at) VALUES(?,?,?,?,?)").bind(digest(raw), username, epoch, now, now + lifetime)
  ]);
  return cookie(raw, env, null);
}
__name(newSession, "newSession");
async function handleAuth(request, env, initialize) {
  try {
    const path = new URL(request.url).pathname;
    if (path === "/api/auth/status" && request.method === "GET") {
      const any = (await rows(env.DB, "SELECT username FROM auth_credentials LIMIT 1")).length > 0;
      return authJson({ ready: any, setupAvailable: !any && !!env.SETUP_TOKEN, emailReset: !!env.ADMIN_EMAIL && mailReady(env) });
    }
    if (request.method !== "POST") fail2(404, "API tidak ditemukan.");
    assertOrigin(request, env);
    const body = await input(request);
    const ip = env.CLIENT_IP || request.headers.get("CF-Connecting-IP") || "unknown";
    if (path === "/api/auth/logout") {
      await run(env.DB, "DELETE FROM auth_sessions WHERE token_hash=?", digest(sessionToken(request, env)));
      return authJson({ ok: true }, 200, { "Set-Cookie": cookie("", env, 0) });
    }
    if (path === "/api/auth/setup") {
      await limit(env.DB, "setup:" + ip, 10);
      const supplied = typeof body.token === "string" ? body.token : "";
      if (!env.SETUP_TOKEN || !timingSafeEqual2(Buffer.from(digest(supplied)), Buffer.from(digest(env.SETUP_TOKEN)))) fail2(403, "Tautan aktivasi tidak valid.");
      if ((await rows(env.DB, "SELECT username FROM auth_credentials LIMIT 1")).length) fail2(409, "Aktivasi sudah selesai. Silakan masuk.");
      const passwordHash = await createCredential(body.password, env), epoch = token();
      const changed = await run(env.DB, "INSERT INTO auth_credentials(username,password_hash,epoch,created_at) SELECT 'admin',?,?,? WHERE NOT EXISTS(SELECT 1 FROM auth_credentials)", passwordHash, epoch, Date.now());
      if (!changed) fail2(409, "Aktivasi sudah selesai. Silakan masuk.");
      await initialize(localIdentity("admin"));
      return authJson({ ok: true }, 200, { "Set-Cookie": await newSession(env, "admin", epoch) });
    }
    if (path === "/api/auth/login") {
      const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
      await limit(env.DB, "login-ip:" + ip, 30);
      await limit(env.DB, "login-user:" + username, 10);
      const credential = (await rows(env.DB, "SELECT * FROM auth_credentials WHERE username=?", username))[0];
      if (credential?.busy_until > Date.now()) fail2(503, "Password akun sedang diperbarui. Coba kembali sebentar lagi.");
      const valid = await checkCredential(body.password, credential?.password_hash, env);
      let access = await readAccess(env.DB, "local:" + username);
      if (valid && username === "admin" && !access && !await readStore(env.DB)) {
        await initialize(localIdentity("admin"));
        access = await readAccess(env.DB, "local:" + username);
      }
      if (!valid || !access) fail2(401, "Username atau password tidak sesuai, atau akun tidak aktif.");
      const role = access.member.role || access.user.role;
      const label = { owner: "Owner", kepala: "Kepala Toko", kasir: "Kasir" };
      if (Object.hasOwn(label, body.as) && body.as !== role) fail2(403, "Akun ini akun " + (label[role] || role) + '. Pilih "Masuk sebagai ' + (label[role] || role) + '".');
      return authJson({ ok: true }, 200, { "Set-Cookie": await newSession(env, username, credential.epoch) });
    }
    if (path === "/api/auth/password") {
      const actor = await authenticated(request, env);
      if (!actor) fail2(401, "Masuk terlebih dahulu.");
      await limit(env.DB, "password:" + actor.username, 10);
      const target = typeof body.username === "string" ? body.username.trim().toLowerCase() : actor.username;
      if (target !== actor.username && actor.role !== "owner") fail2(403, "Hanya owner yang boleh mengganti password akun lain.");
      const current = (await rows(env.DB, "SELECT password_hash,epoch FROM auth_credentials WHERE username=?", actor.username))[0];
      if (!await checkCredential(body.currentPassword, current?.password_hash, env)) fail2(401, "Password akun Anda tidak sesuai.");
      const targetCredential = (await rows(env.DB, "SELECT username,password_hash FROM auth_credentials WHERE username=?", target))[0];
      if (!targetCredential) fail2(422, "Akun belum memiliki login.");
      validatePassword(body.password, target);
      const hash = targetCredential.password_hash, epoch = token();
      const r = await env.DB.batch([
        env.DB.prepare("UPDATE auth_credentials SET epoch=?,busy_until=? WHERE username=? AND busy_until<=? AND EXISTS(SELECT 1 FROM auth_credentials WHERE username=? AND epoch=?)").bind(epoch, Date.now() + 6e4, target, Date.now(), actor.username, actor.epoch),
        env.DB.prepare("DELETE FROM auth_sessions WHERE username=? AND EXISTS(SELECT 1 FROM auth_credentials WHERE username=? AND epoch=?)").bind(target, target, epoch)
      ]);
      if (!r[0].meta.changes) fail2(409, "Akses berubah. Masuk kembali.");
      try {
        const replacement = await changeCredential(hash, body.password, env);
        const changed = await run(env.DB, "UPDATE auth_credentials SET password_hash=?,busy_until=0 WHERE username=? AND epoch=?", replacement, target, epoch);
        if (!changed) fail2(409, "Akses berubah. Periksa login sebelum mencoba kembali.");
      } finally {
        await run(env.DB, "UPDATE auth_credentials SET busy_until=0 WHERE username=? AND epoch=?", target, epoch);
      }
      return authJson({ ok: true, signInAgain: target === actor.username }, 200, target === actor.username ? { "Set-Cookie": cookie("", env, 0) } : {});
    }
    if (path === "/api/auth/recovery/create") {
      const actor = await authenticated(request, env);
      if (!actor) fail2(401, "Masuk terlebih dahulu.");
      if (actor.role !== "owner") fail2(403, "Hanya owner yang boleh membuat kode pemulihan.");
      await limit(env.DB, "recovery-create:" + actor.username, 10);
      const current = (await rows(env.DB, "SELECT password_hash FROM auth_credentials WHERE username=?", actor.username))[0];
      if (!await checkCredential(body.currentPassword, current?.password_hash, env)) fail2(401, "Password akun Anda tidak sesuai.");
      const target = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
      if (!(await rows(env.DB, "SELECT username FROM auth_credentials WHERE username=?", target)).length) fail2(422, "Akun belum memiliki login.");
      const code = recoveryCode(), now = Date.now(), expires = now + recoveryLifetime;
      await run(env.DB, "INSERT INTO auth_recovery(username,code_hash,expires_at,created_by,created_at) VALUES(?,?,?,?,?) ON CONFLICT(username) DO UPDATE SET code_hash=excluded.code_hash,expires_at=excluded.expires_at,created_by=excluded.created_by,created_at=excluded.created_at", target, digest(code.replace(/-/g, "")), expires, actor.username, now);
      return authJson({ ok: true, code, expiresAt: expires, username: target });
    }
    if (path === "/api/auth/recovery/request") {
      const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
      await limit(env.DB, "reqreset-ip:" + ip, 6, Date.now(), 60 * 1e3);
      await limit(env.DB, "reqreset-user:" + username, 3, Date.now(), 60 * 1e3);
      if (!env.ADMIN_EMAIL || !mailReady(env)) fail2(503, "Pengiriman email ke admin belum diatur. Hubungi owner toko.");
      const generic = { ok: true, message: "Permintaan terkirim. Minta kodenya ke admin setelah disetujui." };
      if (!/^[a-z0-9._-]{3,20}$/.test(username)) return authJson(generic);
      const exists = (await rows(env.DB, "SELECT username FROM auth_credentials WHERE username=?", username)).length > 0;
      const recent = (await rows(env.DB, "SELECT 1 FROM auth_reset_requests WHERE username=? AND created_at>?", username, Date.now() - 60 * 1e3)).length > 0;
      if (!exists || recent) return authJson(generic);
      const raw = token(), now = Date.now(), expires = now + 30 * 60 * 1e3;
      await run(env.DB, "DELETE FROM auth_reset_requests WHERE expires_at<?", now - 24 * 60 * 60 * 1e3);
      await run(env.DB, "INSERT INTO auth_reset_requests(token_hash,username,created_at,expires_at) VALUES(?,?,?,?)", digest(raw), username, now, expires);
      const link = env.APP_ORIGIN + "/reset-admin.html#t=" + raw;
      const when = new Date(now).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" }) + " WIB";
      const text = "Akun " + username + " meminta reset password di TB SRB pada " + when + ".\n\nKalau Anda mengenali permintaan ini, buka tautan berikut untuk menyetujui dan membuat kode pemulihan (berlaku 30 menit, sekali buka):\n" + link + "\n\nBerikan kode yang muncul kepada pemilik akun. Kalau Anda tidak mengenali permintaan ini, abaikan email ini.";
      const html = resetRequestEmail({ origin: env.APP_ORIGIN, username, when, link });
      try {
        await sendMail(env, { to: env.ADMIN_EMAIL, subject: "Permintaan reset password TB SRB: " + username, text, html });
      } catch (e) {
        await run(env.DB, "DELETE FROM auth_reset_requests WHERE token_hash=?", digest(raw));
        throw e;
      }
      return authJson(generic);
    }
    if (path === "/api/auth/recovery/approve") {
      await limit(env.DB, "approve-ip:" + ip, 20);
      const raw = typeof body.token === "string" ? body.token : "";
      if (!/^[A-Za-z0-9_-]{43}$/.test(raw)) fail2(401, "Tautan tidak valid atau sudah kedaluwarsa.");
      const found = (await rows(env.DB, "SELECT username FROM auth_reset_requests WHERE token_hash=? AND used=0 AND expires_at>?", digest(raw), Date.now()))[0];
      if (!found) fail2(401, "Tautan tidak valid atau sudah kedaluwarsa.");
      if (!await run(env.DB, "UPDATE auth_reset_requests SET used=1 WHERE token_hash=? AND used=0", digest(raw))) fail2(401, "Tautan tidak valid atau sudah kedaluwarsa.");
      const issued = await issueRecovery(env.DB, found.username, "email-admin");
      return authJson({ ok: true, username: found.username, code: issued.code, expiresAt: issued.expiresAt });
    }
    if (path === "/api/auth/recovery/reset") {
      const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
      await limit(env.DB, "recovery-ip:" + ip, 20);
      await limit(env.DB, "recovery-user:" + username, 5);
      const code = typeof body.code === "string" ? body.code.toUpperCase().replace(/[^A-Z0-9]/g, "") : "";
      validatePassword(body.password, username);
      const bad = "Kode pemulihan tidak valid atau sudah kedaluwarsa.";
      const row = (await rows(env.DB, "SELECT code_hash,expires_at FROM auth_recovery WHERE username=?", username))[0];
      const given = Buffer.from(digest(code)), stored = Buffer.from(row?.code_hash || digest("x"));
      if (!row || code.length !== 12 || !timingSafeEqual2(given, stored) || row.expires_at <= Date.now()) fail2(401, bad);
      const hash = await createCredential(body.password, env);
      if (!await run(env.DB, "DELETE FROM auth_recovery WHERE username=? AND code_hash=? AND expires_at>?", username, row.code_hash, Date.now())) fail2(401, bad);
      const epoch = token();
      await env.DB.batch([
        env.DB.prepare("UPDATE auth_credentials SET password_hash=?,epoch=?,busy_until=0 WHERE username=?").bind(hash, epoch, username),
        env.DB.prepare("DELETE FROM auth_sessions WHERE username=?").bind(username)
      ]);
      return authJson({ ok: true });
    }
    fail2(404, "API tidak ditemukan.");
  } catch (error) {
    return authJson({ error: error.status ? error.message : "Layanan masuk belum dapat memproses permintaan." }, error.status || 500);
  }
}
__name(handleAuth, "handleAuth");

// server/api.mjs
var clone = /* @__PURE__ */ __name((x) => JSON.parse(JSON.stringify(x)), "clone");
var fail3 = /* @__PURE__ */ __name((status, message) => {
  throw Object.assign(new Error(message), { status });
}, "fail");
var ownOps = /* @__PURE__ */ new Set(["setUserActive", "addUser", "reset", "restore", "restoreSnapshot"]);
var kepalaOps = /* @__PURE__ */ new Set(["putuskanIzin", "addStockIn", "adjustStock", "stokOpname", "addProducts", "approveStockIn", "voidTx", "voidStockIn", "deleteProduct", "returnItems", "saveEmployee", "potongGaji", "deleteCash", "deletePotongan", "saveSupplier", "addSupplierBill", "paySupplierBill", "titipUpdate", "voidSupplierBill", "pesanSupplier", "terimaPesanan", "beriKesempatanBon", "cabutKesempatanBon"]);
var kasirOps = /* @__PURE__ */ new Set(["mintaIzinHarga", "batalIzin", "checkout", "closeShift", "openShift"]);
var tokoOps = /* @__PURE__ */ new Set(["confirmPayment", "receiveBon", "saveCustomer", "addCash"]);
var productFields = ["nama", "sku", "kategori", "merk", "jenis", "ukuran", "motif", "satuan", "isi_dus", "luas_dus", "ket", "harga_beli", "harga_jual", "harga_min", "min", "rak", "foto", "aktif", "jual", "warna"];
var userFields = ["username", "nama", "role", "aktif", "foto"];
function json(body, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
__name(json, "json");
function member(data, id) {
  return data.members.find((m) => m.active !== false && (m.subject === id.subject || !m.subject && m.email === id.email));
}
__name(member, "member");
function actorFor(data, m) {
  const u = data.users.find((u2) => u2.username === m.username);
  if (!u || u.aktif === false) fail3(403, "Akun tidak aktif.");
  return { username: m.username, nama: u.nama, role: m.role, t: Date.now() };
}
__name(actorFor, "actorFor");
function visible(data, actor) {
  const out = clone(data);
  delete out.members;
  delete out.requests;
  delete out.serverSnapshot;
  out.users = out.users.map((u) => Object.fromEntries(userFields.filter((k) => u[k] !== void 0).map((k) => [k, u[k]])));
  if (actor.role === "kepala") {
    out.audit = [];
    out.tx.forEach((t) => t.items.forEach((l) => l[3] = 0));
  } else if (actor.role !== "owner") {
    out.employees = [];
    out.supplierProfiles = [];
    out.supplierBills = [];
    out.products.forEach((p) => {
      p.harga_beli = 0;
    });
    out.tx.forEach((t) => t.items.forEach((l) => l[3] = 0));
    out.masuk = out.masuk.map((m) => ({ ...m, hb: 0 }));
    out.koreksi = [];
    out.audit = [];
    out.opname = [];
  }
  return out;
}
__name(visible, "visible");
function payload(row, actor, result) {
  return { revision: row.revision, session: actor, data: visible(row.data, actor), result };
}
__name(payload, "payload");
function safePhoto(v) {
  if (typeof v !== "string" || v.length > 22e4 || !/^(?:$|data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$|(?:FOTO-PRODUK|foto-produk|assets)\/[A-Za-z0-9_./-]+$)/.test(v) || v.includes("..")) fail3(422, "Gunakan foto PNG/JPEG/WebP berukuran kecil atau berkas foto proyek.");
  return v;
}
__name(safePhoto, "safePhoto");
function validSettings(s) {
  if (!s || !s.toko || !s.nota || !s.bank || !Array.isArray(s.ongkir) || s.ongkir.length > 30) fail3(422, "Pengaturan tidak lengkap.");
  for (const o of [s.toko, s.nota, s.bank]) for (const v of Object.values(o)) if (typeof v === "string" && v.length > 1e3) fail3(422, "Teks pengaturan terlalu panjang.");
  if (!["58", "80", "a5", 58, 80].includes(s.nota.ukuran)) fail3(422, "Ukuran nota tidak valid.");
  if (!s.ongkir.every((o) => typeof o.label === "string" && o.label.length < 150 && Number.isSafeInteger(o.tarif) && o.tarif >= 0)) fail3(422, "Tarif ongkir tidak valid.");
  if (s.qris) safePhoto(s.qris);
}
__name(validSettings, "validSettings");
function prepareRestore(S, txt, controlled) {
  let data;
  try {
    data = JSON.parse(txt);
  } catch {
    fail3(422, "Cadangan bukan JSON valid.");
  }
  if (data.data && /^tbsrb-server(?:-v\d+)?$/.test(data.format || "")) data = data.data;
  delete data.members;
  delete data.requests;
  delete data.serverSnapshot;
  if (Array.isArray(data.users)) data.users.forEach((u) => u.hash = "credential-managed");
  for (const u of controlled) {
    if (!data.users?.some((x) => x.username === u.username)) data.users?.push({ ...u, hash: "credential-managed" });
    else Object.assign(data.users.find((x) => x.username === u.username), { role: u.role, aktif: u.aktif, hash: "credential-managed" });
  }
  const why = S.validateDB(data);
  if (why) fail3(422, "Cadangan ditolak: " + why);
  data.products.forEach((p) => safePhoto(p.foto || ""));
  validSettings(data.settings);
  return data;
}
__name(prepareRestore, "prepareRestore");
var TABEL_BUKTI = "CREATE TABLE IF NOT EXISTS payment_proofs (no TEXT PRIMARY KEY, image TEXT NOT NULL, uploaded_by TEXT NOT NULL, uploaded_at INTEGER NOT NULL)";
async function fotoBukti(db, no) {
  let foto;
  try {
    foto = (await db.batch([db.prepare("SELECT image FROM payment_proofs WHERE no=?").bind(no)]))[0].results[0]?.image;
  } catch {
  }
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(foto || "");
  if (!m) fail3(404, "Foto bukti tidak ditemukan.");
  return new Response(Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0)), { headers: { "Content-Type": m[1], "Content-Disposition": "inline" } });
}
__name(fotoBukti, "fotoBukti");
async function handleApi(request, env, trustedIdentity) {
  try {
    if (!trustedIdentity) fail3(401, "Masuk dengan akun TB SRB untuk mengakses toko.");
    const id = trustedIdentity, url = new URL(request.url), db = env.DB?.withSession ? env.DB.withSession("first-primary") : env.DB;
    if (!db) fail3(503, "Database belum terhubung.");
    if (request.method === "GET" && url.pathname === "/api/revision") {
      if (!await readAccess(db, id.subject)) fail3(403, "Akun tidak aktif atau belum diberi akses.");
      return json({ revision: await readRevision(db) });
    }
    if (request.method !== "GET") {
      if (request.headers.get("Origin") !== url.origin || request.headers.get("X-SRB-Request") !== "app" || !request.headers.get("Content-Type")?.startsWith("application/json")) fail3(403, "Permintaan harus berasal dari aplikasi toko ini.");
      if (Number(request.headers.get("Content-Length") || 0) > 8e6) fail3(413, "Berkas terlalu besar (maksimal 8 MB).");
    }
    if (request.method === "GET" && url.pathname.startsWith("/api/bukti/")) {
      if (!await readAccess(db, id.subject)) fail3(403, "Akun tidak aktif atau belum diberi akses.");
      return await fotoBukti(db, decodeURIComponent(url.pathname.slice(11)));
    }
    let row = await readStore(db);
    if (!row) {
      if (id.subject !== "local:admin") fail3(503, "Aktivasi toko belum selesai.");
      const owner = { username: "admin", nama: "M.S Ardiansyah. Y", role: "owner", aktif: true, hash: "credential-managed" };
      const engine = createEngine({ v: 4, demo: false, products: [], suppliers: [], customers: [], employees: [], tx: [], masuk: [], koreksi: [], shift: [], users: [owner], settings: {} }, { ...owner, t: Date.now() });
      const data2 = engine.db.get();
      data2.settings = engine.defaultSettings();
      data2.settings.toko = { nama: "TB SRB", subjudul: "Material Bangunan dan Kelistrikan", alamat: "", telp: "", gudang: "Gudang Utama" };
      data2.settings.bank = { nama: "", rek: "", an: "" };
      data2.settings.nota.footer = "Terima kasih sudah berbelanja di TB SRB.";
      data2.members = [{ subject: id.subject, email: id.email, username: "admin", role: "owner", active: true }];
      data2.requests = [];
      await commitStore(db, null, data2, "admin", "initialize");
      row = await readStore(db);
    }
    let m = member(row.data, id);
    if (!m) fail3(403, "Akun Anda belum diberi akses oleh owner toko.");
    const actor = actorFor(row.data, m);
    if (!m.subject) {
      const next2 = clone(row.data);
      next2.members.find((x) => x.username === m.username).subject = id.subject;
      const rev2 = await commitStore(db, row, next2, actor.username, "bindIdentity");
      if (!rev2) fail3(409, "Data berubah. Muat ulang halaman.");
      row = { revision: rev2, data: next2 };
    }
    if (request.method === "GET") {
      if (url.pathname === "/api/bootstrap") return json(payload(row, actor));
      if (url.pathname === "/api/revision") return json({ revision: row.revision });
      if (url.pathname === "/api/backup") {
        if (actor.role !== "owner") fail3(403, "Hanya owner yang boleh mencadangkan seluruh toko.");
        return json({ format: "tbsrb-server", exportedAt: (/* @__PURE__ */ new Date()).toISOString(), revision: row.revision, data: visible(row.data, actor) });
      }
      if (url.pathname === "/api/snapshot-info") return json({ snapshot: actor.role === "owner" && row.data.serverSnapshot ? { t: row.data.serverSnapshot.t } : null });
      fail3(404, "API tidak ditemukan.");
    }
    if (request.method !== "POST" || url.pathname !== "/api/operation") fail3(404, "API tidak ditemukan.");
    const raw = await request.text();
    if (raw.length > 8e6) fail3(413, "Berkas terlalu besar.");
    let input2;
    try {
      input2 = JSON.parse(raw);
    } catch {
      fail3(400, "JSON tidak valid.");
    }
    const { operation, args = [], revision, requestId } = input2;
    if (!ownOps.has(operation) && !kepalaOps.has(operation) && !kasirOps.has(operation) && !tokoOps.has(operation) && operation !== "patch" && operation !== "profile") fail3(400, "Operasi tidak didukung.");
    if (ownOps.has(operation) && actor.role !== "owner") fail3(403, "Akun dan data cadangan hanya diatur owner.");
    if (kepalaOps.has(operation) && actor.role !== "kepala") fail3(403, operation === "putuskanIzin" ? "Persetujuan harga kasir dilakukan oleh Kepala Toko." : "Teknis toko dikerjakan oleh Kepala Toko." + (actor.role === "owner" ? " Owner hanya memantau." : ""));
    if (kasirOps.has(operation) && actor.role !== "kasir") fail3(403, "Penjualan dan laci kas dikerjakan oleh kasir.");
    if (tokoOps.has(operation) && !["kasir", "kepala"].includes(actor.role)) fail3(403, "Tindakan ini dikerjakan oleh kasir atau Kepala Toko. Owner hanya memantau.");
    if (!Array.isArray(args) || args.length > 4 || typeof requestId !== "string" || !/^[a-zA-Z0-9-]{16,80}$/.test(requestId)) fail3(400, "Identitas permintaan tidak valid.");
    const digest2 = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([actor.username, operation, args]))))).map((b) => b.toString(16).padStart(2, "0")).join("");
    const prior = row.data.requests.find((x) => x.id === requestId);
    if (prior) {
      if (prior.digest !== digest2) fail3(409, "Identitas permintaan telah dipakai untuk data berbeda.");
      return json(payload(row, actor, prior.result));
    }
    if (revision !== row.revision) return json({ ...payload(row, actor), error: "Data berubah di perangkat lain. Periksa data terbaru sebelum mengulangi." }, 409);
    const next = clone(row.data), S = createEngine(next, actor);
    let result = null, authWrites = [];
    if (operation === "patch") {
      const p = args[0] || {};
      if (Object.keys(p).some((k) => !["products", "settings"].includes(k))) fail3(422, "Perubahan di luar izin.");
      if (actor.role === "kepala" && p.settings) fail3(403, "Pengaturan toko hanya diubah owner.");
      if (actor.role === "owner" && p.products) fail3(403, "Data barang diurus oleh Kepala Toko. Owner hanya memantau.");
      if (actor.role === "kasir") fail3(403, "Kasir tidak mengubah data barang.");
      if (p.settings) {
        validSettings(p.settings);
        S.db.get().settings = clone(p.settings);
      }
      for (const patch of p.products || []) {
        const old = S.P(patch.id);
        if (!old) fail3(422, "Barang tidak ditemukan.");
        if (Object.keys(patch).some((k) => k !== "id" && !productFields.includes(k))) fail3(422, "Kolom barang tidak boleh diubah langsung.");
        const value = { ...old, ...patch };
        try {
          S.syncStokWarna(value);
        } catch (e) {
          fail3(422, e.message);
        }
        const why = S.validateProduct(value, { id: old.id });
        if (why) fail3(422, why);
        safePhoto(value.foto || "");
        Object.assign(old, value);
      }
      S.db.save();
    } else if (operation === "addProducts") {
      if (!Array.isArray(args[0]) || !args[0].length || args[0].length > 5e3) fail3(422, "Daftar barang tidak valid.");
      for (const p of args[0]) {
        const why = S.validateProduct(p);
        if (why) fail3(422, why);
        safePhoto(p.foto || "");
      }
      const keys = /* @__PURE__ */ new Set(), skus = /* @__PURE__ */ new Set();
      for (const p of args[0]) {
        const key = S.productKey(p), sku = (p.sku || "").toLowerCase();
        if (keys.has(key) || sku && skus.has(sku)) fail3(422, "Barang/kode ganda dalam impor.");
        keys.add(key);
        if (sku) skus.add(sku);
      }
      result = S.addProducts(args[0]);
    } else if (operation === "addUser") {
      const u = args[0] || {}, username = String(u.username || "").trim().toLowerCase();
      if (!/^[a-z0-9_.]{3,20}$/.test(username) || typeof u.nama !== "string" || !u.nama.trim() || u.nama.length > 100 || !["owner", "kepala", "kasir"].includes(u.role)) fail3(422, /^[a-z0-9_.]{3,20}$/.test(username) ? "Nama atau peran tidak valid." : "Username 3\u201320 karakter: huruf kecil, angka, titik atau garis bawah, tanpa spasi (contoh: kepala_toko).");
      await limit(db, "add-user:" + actor.username, 10);
      validatePassword(u.password, username);
      const historical = S.db.get().users.find((x) => x.username === username);
      if (historical && !next.members.some((x) => x.username === username)) {
        Object.assign(historical, { nama: u.nama.trim(), role: u.role, aktif: true, hash: "credential-managed" });
        S.db.save();
      } else result = S.addUser({ ...u, username, password: crypto.randomUUID() });
      const passwordHash = await createCredential(u.password, env);
      next.members.push({ ...localIdentity(username), username, role: u.role, active: true });
      authWrites.push((guard, nonce) => db.prepare(`INSERT INTO auth_credentials(username,password_hash,epoch,created_at) SELECT ?,?,?,? WHERE ${guard}`).bind(username, passwordHash, token(), Date.now(), nonce));
    } else if (operation === "setUserActive") {
      result = S.setUserActive(...args);
      const target = next.members.find((x) => x.username === args[0]);
      if (target) target.active = !!args[1];
      authWrites.push((guard, nonce) => db.prepare(`DELETE FROM auth_sessions WHERE username=? AND ${guard}`).bind(args[0], nonce));
    } else if (operation === "profile") {
      const value = args[0], u = S.db.get().users.find((u2) => u2.username === actor.username);
      if (value && typeof value === "object" && !Array.isArray(value)) {
        if (!Object.keys(value).length || Object.keys(value).some((k) => !["nama", "foto"].includes(k))) fail3(422, "Perubahan profil di luar izin.");
        if (Object.hasOwn(value, "nama")) {
          const nama = typeof value.nama === "string" ? value.nama.trim() : "";
          if (!nama || nama.length > 100 || /[\u0000-\u001f]/.test(nama)) fail3(422, "Nama wajib diisi, maksimal 100 karakter.");
          u.nama = nama;
        }
        if (Object.hasOwn(value, "foto")) u.foto = safePhoto(value.foto);
      } else u.foto = safePhoto(value || "");
      S.db.save();
    } else if (operation === "reset" || operation === "restore" || operation === "restoreSnapshot") {
      const old = clone(row.data);
      delete old.serverSnapshot;
      delete old.requests;
      delete old.members;
      const controlled = row.data.users.filter((u) => row.data.members.some((m2) => m2.username === u.username));
      if (operation === "restore" || operation === "restoreSnapshot") {
        const txt = operation === "restore" ? args[0] : row.data.serverSnapshot?.text;
        if (!txt) fail3(422, "Belum ada salinan server sebelum reset/restore.");
        S.db.importJSON(JSON.stringify(prepareRestore(S, txt, controlled)));
      } else {
        if (![void 0, null, "bersih", "kosong"].includes(args[0]) && !(typeof args[0] === "string" && /^part:(shift|tx|masuk|koreksi|cash|returns|audit|suppliers)$/.test(args[0]))) fail3(422, "Mode reset tidak valid.");
        S.db.reset(args[0] ?? void 0);
      }
      S.db.get().serverSnapshot = { t: Date.now(), text: JSON.stringify(old) };
    } else if (operation === "checkout" || operation === "confirmPayment") {
      const jual = operation === "checkout", { bukti: lampiran, ...isi } = jual ? args[0] || {} : {}, bukti = jual ? lampiran : args[2];
      if (bukti && (typeof bukti !== "string" || bukti.length > 22e4 || !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(bukti))) fail3(422, "Foto bukti terlalu besar atau bukan gambar.");
      if (bukti && !["B", "Q"].includes(jual ? isi.metode : S.db.get().tx.find((x) => x.no === args[0])?.metode)) fail3(422, "Foto bukti hanya untuk transfer atau QRIS.");
      result = jual ? S.checkout(isi) : S.confirmPayment(args[0], args[1], void 0, args[3]);
      if (bukti) {
        const no = jual ? result.no : args[0], alamat = "/api/bukti/" + encodeURIComponent(no);
        S.db.get().tx.find((x) => x.no === no).bukti = alamat;
        if (result && typeof result === "object") result.bukti = alamat;
        S.db.save();
        await db.batch([db.prepare(TABEL_BUKTI)]);
        authWrites.push((guard, nonce) => db.prepare(`INSERT OR REPLACE INTO payment_proofs(no,image,uploaded_by,uploaded_at) SELECT ?,?,?,? WHERE ${guard}`).bind(no, bukti, actor.username, Date.now(), nonce));
      }
    } else result = S[operation](...args);
    const data = S.db.get();
    data.members = next.members;
    data.requests = next.requests;
    data.users.forEach((u) => u.hash = "credential-managed");
    for (const controlled of row.data.members) {
      const u = data.users.find((u2) => u2.username === controlled.username);
      if (!u) {
        const old = row.data.users.find((u2) => u2.username === controlled.username);
        data.users.push({ ...old });
      } else {
        u.role = controlled.role;
        u.aktif = controlled.active !== false;
      }
    }
    if (operation === "setUserActive") {
      const u = data.users.find((u2) => u2.username === args[0]);
      u.aktif = !!args[1];
    }
    const invalid = S.validateDB(data);
    if (invalid) fail3(422, "Perubahan ditolak: " + invalid);
    const resultCopy = result == null ? null : clone(result);
    if (resultCopy && typeof resultCopy === "object" && !Array.isArray(resultCopy)) {
      delete resultCopy.hash;
      if (actor.role !== "owner" && resultCopy.items) resultCopy.items.forEach((l) => l[3] = 0);
    }
    data.requests.push({ id: requestId, digest: digest2, result: resultCopy });
    data.requests = data.requests.slice(-500);
    const rev = await commitStore(db, row, data, actor.username, operation, authWrites, id.epoch ? { username: actor.username, epoch: id.epoch } : null);
    if (!rev) {
      const fresh = await readStore(db);
      return json({ ...payload(fresh, actor), error: "Data berubah di perangkat lain. Periksa lalu ulangi." }, 409);
    }
    const kabar = kabariPemilik(env, { origin: env.APP_ORIGIN, operation, result, data });
    if (env.TUNDA) env.TUNDA(kabar);
    else await kabar;
    return json(payload({ revision: rev, data }, actorFor(data, member(data, id)), resultCopy));
  } catch (err) {
    return json({ error: err.status || err.name !== "Error" ? err.message : "Operasi ditolak: " + err.message }, err.status || 422);
  }
}
__name(handleApi, "handleApi");

// server/worker.mjs
/* Alamat ber-?v= hanya boleh disimpan lama bila isinya memang versi itu. Sesaat setelah versi baru ditayangkan,
   sebagian server masih mengirim isi lama; isi seperti itu tidak boleh tersimpan di browser. */
const COCOK = new Map();
async function isiCocok(url, result) {
  const v = url.searchParams.get('v') || '', kunci = url.pathname + v + (result.headers.get('ETag') || '');
  if (!/^[0-9a-f]{10}$/.test(v) || result.status !== 200) return { cocok: false, isi: result.body };
  if (result.headers.get('ETag') && COCOK.has(kunci)) return { cocok: true, isi: result.body };
  const isi = await result.arrayBuffer(), awal = new TextEncoder().encode('srb2:'), data = new Uint8Array(awal.length + isi.byteLength);
  data.set(awal); data.set(new Uint8Array(isi), awal.length);
  const sidik = [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 10);
  if (sidik === v) COCOK.set(kunci, 1);
  return { cocok: sidik === v, isi };
}
/* Letak data toko diatur lewat DATABASE di wrangler.jsonc: "d1" = Cloudflare D1, "supabase" = Supabase (PostgreSQL).
   BEKU "1" = data hanya bisa dilihat, dipakai beberapa menit saat pemindahan. */
function pilihDatabase(bindings) {
  if (bindings.DATABASE !== "supabase") return { DB: bindings.DB.withSession ? bindings.DB.withSession("first-primary") : bindings.DB };
  const alamat = bindings.HYPERDRIVE?.connectionString || bindings.SUPABASE_DB_URL;
  if (!alamat) return { DB: null };
  const DB = pgDatabase(alamat, !!bindings.HYPERDRIVE);
  DB.asal = "supabase";
  return { DB, tutup: DB.tutup };
}
__name(pilihDatabase, "pilihDatabase");
var worker_default = { async fetch(request, bindings, ctx) {
  const url = new URL(request.url);
  const allowed = [bindings.APP_ORIGIN, bindings.STAGING_ORIGIN].filter(Boolean);
  if (!allowed.includes(url.origin)) return authJson({ error: "Alamat server tidak sesuai konfigurasi." }, 400);
  if (bindings.BEKU === "1" && url.pathname.startsWith("/api/") && request.method !== "GET") return authJson({ error: "Data toko sedang dipindahkan. Tunggu beberapa menit, lalu ulangi. Belum ada yang tersimpan." }, 503);
  const { DB, tutup } = pilihDatabase(bindings), tunda = [];
  if (!DB && url.pathname.startsWith("/api/")) return authJson({ error: "Database belum terhubung." }, 503);
  const env = { ...bindings, TUNDA: ctx?.waitUntil ? (p) => {
    tunda.push(p);
    ctx.waitUntil(p);
  } : null, APP_ORIGIN: url.origin, CLIENT_IP: request.headers.get("CF-Connecting-IP") || "unknown", DB };
  const response = /* @__PURE__ */ __name(async () => {
    if (url.pathname.startsWith("/api/auth/")) return handleAuth(request, env, async (id) => {
      const r = await handleApi(new Request(env.APP_ORIGIN + "/api/bootstrap"), env, id);
      if (!r.ok) throw Error("Aktivasi database gagal.");
    });
    if (DB.cekRevisi && url.pathname === "/api/revision" && request.method === "GET") {
      const sesi = sessionToken(request, env), revision = /^[A-Za-z0-9_-]{43}$/.test(sesi) ? await DB.cekRevisi(digest(sesi), Date.now()) : null;
      return revision === null ? json({ error: "Masuk dengan akun TB SRB untuk mengakses toko." }, 401) : json({ revision });
    }
    if (url.pathname.startsWith("/api/")) return handleApi(request, env, await authenticated(request, env));
    if (!["GET", "HEAD"].includes(request.method)) return new Response("Metode tidak didukung", { status: 405 });
    const name = url.pathname === "/" ? "/index.html" : url.pathname;
    if (name.endsWith(".html") && !["/login.html", "/masuk.html", "/aktivasi.html", "/reset-admin.html"].includes(name) && !await authenticated(request, env)) return new Response(null, { status: 302, headers: { Location: "/login.html" } });
    const minta = new Headers(request.headers);
    if (url.searchParams.has("v")) for (const h of ["If-None-Match", "If-Modified-Since", "Range"]) minta.delete(h);
    return env.ASSETS.fetch(new Request(new URL(name, url.origin), { method: request.method, headers: minta }));
  }, "response");
  try {
    const result = await response(), headers = new Headers(result.headers);
    let isi = result.body;
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", "same-origin");
    headers.set("X-Frame-Options", "DENY");
    headers.set("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    if (url.protocol === "https:") headers.set("Strict-Transport-Security", "max-age=31536000");
    const halaman = url.pathname.endsWith(".html") || url.pathname === "/", utuh = result.status === 200 || result.status === 304;
    if (url.pathname.startsWith("/api/") || (halaman && !utuh)) headers.set("Cache-Control", "no-store");
    else if (halaman) headers.set("Cache-Control", "private, no-cache");
    else if (utuh && /\.(css|js)$/.test(url.pathname) && url.searchParams.has("v")) {
      const c = await isiCocok(url, result);
      isi = c.isi;
      headers.set("Cache-Control", c.cocok ? "public, max-age=31536000, immutable" : "no-store");
    }
    else if (utuh && url.pathname.startsWith("/assets/")) headers.set("Cache-Control", "public, max-age=604800");
    else if (utuh && url.pathname.startsWith("/foto-produk/")) headers.set("Cache-Control", "public, max-age=86400");
    return new Response(isi, { status: result.status, statusText: result.statusText, headers });
  } catch {
    return authJson({ error: "Server belum dapat memproses permintaan." }, 500);
  } finally {
    if (tutup) {
      const selesai = Promise.allSettled(tunda).then(tutup).catch(() => {
      });
      if (ctx?.waitUntil) ctx.waitUntil(selesai);
      else await selesai;
    }
  }
} };
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
