/* TB SRB - opname.js : Stok Opname (pencocokan stok di web dengan stok fisik, biasanya sebulan sekali).
   Kepala Toko mengisi hasil hitung fisik; selisihnya dibukukan sebagai koreksi stok dan riwayat opname disimpan. */
(function (S) {
  'use strict';
  if (!S || !S.ok || document.body.dataset.page !== 'stok' || !S.isKepala()) return;   // opname dihitung & dicatat Kepala Toko
  const $ = id => document.getElementById(id), esc = S.esc;
  const menu = $('stock-menu'), content = $('stock-content');
  if (!menu || !content) return;
  const DRAFT = 'tbsrb.opname.draft.v1';
  let draft = {}; try { draft = JSON.parse(localStorage.getItem(DRAFT) || '{}') || {}; } catch (e) { draft = {}; }
  const saveDraft = () => { try { localStorage.setItem(DRAFT, JSON.stringify(draft)); } catch (e) { } };
  const list = () => (S.db.get().opname || []).slice().sort((a, b) => b.t - a.t);
  const DAY = 864e5;

  // Kartu menu
  const cards = menu.querySelector('.kasir-cards');
  if (cards) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'kasir-card'; b.dataset.stockView = 'opname';
    b.innerHTML = '<span class="ic"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="m9 14 2 2 4-4"/></svg></span><b>Stok Opname</b><small>Cocokkan stok di web dengan hitungan stok fisik di gudang (disarankan sebulan sekali).</small><em id="sc-opname"></em>';
    cards.insertBefore(b, cards.children[1] || null);
  }
  const badge = () => {
    const em = $('sc-opname'); if (!em) return; const last = list()[0];
    if (!last) { em.textContent = 'Belum pernah'; em.className = 'warn'; return; }
    const days = Math.floor((Date.now() - last.t) / DAY); em.textContent = 'Terakhir ' + (days ? days + ' hari lalu' : 'hari ini'); em.className = days > 31 ? 'warn' : '';
  };

  const sec = document.createElement('section');
  sec.className = 'card'; sec.id = 'stock-opname'; sec.hidden = true;
  sec.innerHTML = '<div class="card-h"><h2>Stok Opname</h2><div class="grow"></div><span class="sm-t mut" id="op-last"></span></div>' +
    '<div class="card-b op-wrap"><div class="note" id="op-note"></div>' +
    '<div class="op-tools"><input type="search" id="op-q" placeholder="Cari nama / kode barang" aria-label="Cari barang opname"><select id="op-kat" aria-label="Kategori"><option value="">Semua kategori</option></select><label class="chk-inline"><input type="checkbox" id="op-only"> Hanya yang sudah diisi</label><button type="button" class="btn green" id="op-xlsx" data-no-icon></button></div>' +
    '<div class="tbl-wrap"><table class="op-table"><thead><tr><th>Barang</th><th class="r">Stok di web (terbaru)</th><th class="r">Hitung fisik</th><th class="r">Selisih</th></tr></thead><tbody id="op-rows"></tbody></table></div>' +
    '<div class="op-sum" id="op-sum"></div>' +
    '<label class="f">Catatan opname (opsional)<input id="op-cat" maxlength="300" placeholder="mis. Opname akhir bulan Desember, dihitung oleh Budi"></label>' +
    '<div class="op-act"><button type="button" class="btn ghost" id="op-clear">Kosongkan isian</button><button type="button" class="btn primary" id="op-save">Simpan hasil opname</button></div>' +
    '<h3 class="bon-tl-h" style="margin-top:18px">Riwayat stok opname</h3><div id="op-hist"></div></div>';
  content.appendChild(sec);
  const kat = $('op-kat'); S.KATEGORI.forEach(k => kat.insertAdjacentHTML('beforeend', '<option>' + esc(k) + '</option>'));

  const products = () => S.db.get().products.filter(p => p.aktif !== false).slice().sort((a, b) => (a.kategori || '').localeCompare(b.kategori || '', 'id') || a.nama.localeCompare(b.nama, 'id'));
  /* Barang bercat dihitung per warna: satu baris untuk setiap warna, kunci isian 'id|warna'. */
  const kunci = (p, w) => w ? p.id + '|' + w : p.id;
  const sistem = (p, w) => w ? S.stokW(p, w) : p.stok;
  const entries = () => products().flatMap(p => S.hasWarna(p) ? p.warna.map(w => ({ p, w })) : [{ p, w: '' }]);
  const filledOf = e => { const v = draft[kunci(e.p, e.w)]; return v !== undefined && v !== ''; };
  const selisih = (p, w) => { const v = draft[kunci(p, w)]; if (v === undefined || v === '') return null; return S.round2(+v - sistem(p, w)); };
  function render() {
    const tk = S.tokens($('op-q').value), k = kat.value, only = $('op-only').checked;
    const rows = entries().filter(e => (!k || e.p.kategori === k) && S.matchProduct(e.p, tk) && (!only || filledOf(e)));
    $('op-rows').innerHTML = rows.slice(0, 600).map(({ p, w }) => {
      const d = selisih(p, w), big = S.units(p).filter(u => !u.dasar && u.isi > 1).map(u => '1 ' + u.satuan + ' = ' + S.num(u.isi) + ' ' + p.satuan).join(' · ');
      return '<tr data-pid="' + esc(p.id) + '" data-w="' + esc(w) + '"><td><b>' + esc(p.nama) + '</b>' + (w ? ' <span class="op-w">' + S.swatch(w) + ' ' + esc(w) + '</span>' : '') + '<small class="mut" style="display:block">' + esc(p.sku) + ' · ' + esc(p.kategori || '') + (big ? ' · ' + esc(big) : '') + '</small></td><td class="r num">' + (w ? S.num(sistem(p, w)) + ' ' + esc(p.satuan) : esc(S.stokText(p))) + '</td>' +
        '<td class="r"><input class="op-in" type="number" inputmode="decimal" min="0" step="' + (S.isDecimalUnit(p) ? 'any' : '1') + '" value="' + esc(draft[kunci(p, w)] ?? '') + '" aria-label="Hitung fisik ' + esc(p.nama + (w ? ' warna ' + w : '')) + '" placeholder="' + esc(p.satuan) + '"></td>' +
        '<td class="r num op-d ' + (d > 0 ? 'plus' : d < 0 ? 'minus' : '') + '">' + (d === null ? '–' : d === 0 ? 'Cocok' : (d > 0 ? '+' : '') + S.num(d) + ' ' + esc(p.satuan)) + '</td></tr>';
    }).join('') || '<tr><td colspan="4" class="empty">Barang tidak ditemukan.</td></tr>';
    summary();
  }
  function summary() {
    const filled = entries().filter(filledOf), diff = filled.filter(e => selisih(e.p, e.w));
    const nilai = diff.reduce((a, e) => a + Math.round(selisih(e.p, e.w) * (e.p.harga_beli || 0)), 0);
    $('op-sum').innerHTML = '<span>Sudah dihitung: <b>' + filled.length + '</b> barang</span><span>Ada selisih: <b>' + diff.length + '</b> barang</span><span>Nilai selisih (harga beli): <b class="' + (nilai < 0 ? 'minus' : '') + '">' + S.rp(nilai) + '</b></span>';
  }
  function header() {
    const last = list()[0], days = last ? Math.floor((Date.now() - last.t) / DAY) : null;
    $('op-last').textContent = last ? 'Opname terakhir ' + S.fmtDate(last.t) : 'Belum pernah opname';
    $('op-note').innerHTML = 'Hitung barang di gudang, lalu isi kolom <b>Hitung fisik</b> dalam satuan dasar barang (mis. kabel dalam meter, semen kiloan dalam kg). Stok di web adalah stok terbaru setelah semua penjualan, termasuk penjualan eceran per meter / per kg. Saat disimpan, stok di web disamakan dengan hasil hitung dan selisihnya tercatat sebagai koreksi stok.' +
      (days === null ? '<br><b>Belum pernah dilakukan stok opname.</b>' : days > 31 ? '<br><b>Sudah ' + days + ' hari sejak opname terakhir. Disarankan opname sebulan sekali.</b>' : '');
    $('op-hist').innerHTML = list().slice(0, 24).map(r => '<button type="button" class="bon-tl next hist-row" data-op="' + esc(r.id) + '"><div class="bon-tl-main"><b>' + S.fmtDT(r.t) + '</b><small>' + r.items.length + ' barang dihitung · ' + r.selisihBarang + ' selisih · oleh ' + esc(r.by) + (r.catatan ? ' · ' + esc(r.catatan) : '') + '</small></div><b class="num">' + S.rp(r.nilai) + '</b></button>').join('') || '<p class="empty">Belum ada riwayat stok opname.</p>';
  }
  $('op-rows').addEventListener('input', e => {
    const inp = e.target.closest('.op-in'); if (!inp) return; const tr = inp.closest('tr'), p = S.P(tr.dataset.pid), w = tr.dataset.w || '';
    if (inp.value === '') delete draft[kunci(p, w)]; else draft[kunci(p, w)] = inp.value; saveDraft();
    const d = selisih(p, w), cell = tr.querySelector('.op-d'); cell.className = 'r num op-d ' + (d > 0 ? 'plus' : d < 0 ? 'minus' : '');
    cell.textContent = d === null ? '–' : d === 0 ? 'Cocok' : (d > 0 ? '+' : '') + S.num(d) + ' ' + p.satuan; summary();
  });
  /* Unduh lembar kerja Excel: satu sheet per kategori (atau hanya kategori yang dipilih), siap dicetak untuk dibawa ke gudang. */
  const xlsxLabel = () => { $('op-xlsx').textContent = kat.value ? 'Unduh Excel · ' + kat.value : 'Unduh Excel · semua kategori'; };
  kat.addEventListener('change', xlsxLabel); xlsxLabel();
  $('op-xlsx').addEventListener('click', () => {
    const k = kat.value, byKat = new Map();
    entries().filter(e => !k || e.p.kategori === k).forEach(e => { const key = e.p.kategori || 'Lainnya'; if (!byKat.has(key)) byKat.set(key, []); byKat.get(key).push(e); });
    S.excel.opname([...byKat].map(([kategori, es]) => ({ kategori, entries: es })), { label: k ? 'Kategori: ' + k : 'Semua kategori' });
  });
  ['op-q', 'op-kat', 'op-only'].forEach(id => $(id).addEventListener(id === 'op-q' ? 'input' : 'change', render));
  $('op-clear').addEventListener('click', async () => { if (Object.keys(draft).length && !await S.confirm('Kosongkan semua isian hitung fisik?', 'Kosongkan')) return; draft = {}; saveDraft(); render(); });
  $('op-save').addEventListener('click', async () => {
    const items = Object.keys(draft).filter(k => draft[k] !== '' && S.P(k.split('|')[0])).map(k => { const [pid, ...r] = k.split('|'); const it = { pid, fisik: +draft[k] }; if (r.length) it.warna = r.join('|'); return it; });
    if (!items.length) { S.toast('Isi minimal satu hasil hitung fisik.', 'err'); return; }
    const diff = items.filter(it => Math.abs(it.fisik - sistem(S.P(it.pid), it.warna || '')) > 1e-9).length;
    if (!await S.confirm('Simpan opname untuk ' + items.length + ' barang? ' + (diff ? diff + ' barang ada selisih dan stok di web akan disamakan dengan hitungan fisik.' : 'Semua cocok dengan stok di web.'), 'Simpan opname')) return;
    try { const r = S.stokOpname({ items, catatan: $('op-cat').value }); draft = {}; saveDraft(); $('op-cat').value = ''; S.toast('Stok opname tersimpan: ' + r.items.length + ' barang, ' + r.selisihBarang + ' selisih.', 'ok'); render(); header(); badge(); }
    catch (err) { S.toast(err.message, 'err'); }
  });
  $('op-hist').addEventListener('click', e => {
    const b = e.target.closest('[data-op]'); if (!b) return; const r = list().find(x => x.id === b.dataset.op); if (!r) return;
    const body = document.createElement('div');
    body.innerHTML = '<div class="note">' + S.fmtDT(r.t) + ' · oleh ' + esc(r.by) + (r.catatan ? '<br>' + esc(r.catatan) : '') + '</div><div class="tbl-wrap"><table><thead><tr><th>Barang</th><th class="r">Stok web</th><th class="r">Fisik</th><th class="r">Selisih</th><th class="r">Nilai</th></tr></thead><tbody>' +
      r.items.map(i => '<tr><td>' + esc(i.nama) + (i.warna ? ' <small class="mut">· warna ' + esc(i.warna) + '</small>' : '') + '</td><td class="r num">' + S.num(i.sistem) + ' ' + esc(i.satuan) + '</td><td class="r num">' + S.num(i.fisik) + '</td><td class="r num">' + (i.selisih > 0 ? '+' : '') + S.num(i.selisih) + '</td><td class="r num">' + S.rp(i.nilai) + '</td></tr>').join('') + '</tbody></table></div>';
    S.modal({ title: 'Stok opname ' + S.fmtDate(r.t), wide: true, body, actions: [{ label: 'Tutup', cls: 'ghost' }] });
  });

  const open = () => { menu.hidden = true; content.hidden = false; content.dataset.mode = 'opname'; ['stock-in', 'stock-history', 'stock-retur', 'stock-rekap'].forEach(id => { if ($(id)) $(id).hidden = true; }); sec.hidden = false; header(); render(); $('stock-back').focus({ preventScroll: true }); scrollTo(0, 0); };
  menu.addEventListener('click', e => {
    const b = e.target.closest('[data-stock-view]'); if (!b) return;
    if (b.dataset.stockView !== 'opname') { sec.hidden = true; return; }
    e.stopImmediatePropagation(); open();
  }, true);
  $('stock-back').addEventListener('click', () => { sec.hidden = true; badge(); });
  window.addEventListener('srb:update', () => { badge(); if (!sec.hidden) { header(); render(); } });
  if (location.hash === '#opname') setTimeout(open, 0);
  badge();
})(window.SRB);
