/* TB SRB - ops-easy.js : Uang Toko & Retur dibuat bisa diisi dengan ketukan (pilihan), tanpa banyak mengetik.
   Isian asli tetap dipakai oleh operations.js; skrip ini hanya mengisinya. */
(function (S) {
  'use strict';
  if (!S.ok || document.body.dataset.page !== 'operasional') return;
  const $ = id => document.getElementById(id), owner = S.isOwner();
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const setVal = (input, v) => { input.value = v; input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })); };
  const chips = (items, onPick, cls) => {
    const box = el('div', 'choice-chips' + (cls ? ' ' + cls : ''));
    items.forEach(it => {
      const b = el('button', 'choice-chip', it.html || S.esc(it.label)); b.type = 'button'; b.dataset.v = it.value;
      b.onclick = () => { box.querySelectorAll('.choice-chip').forEach(x => x.classList.toggle('on', x === b)); onPick(it, b); };
      box.appendChild(b);
    });
    return box;
  };
  const mark = (box, v) => box.querySelectorAll('.choice-chip').forEach(x => x.classList.toggle('on', x.dataset.v === v));
  const step = (n, text) => el('div', 'choice-step', '<span>' + n + '</span>' + text);
  const panel = (n, text, ...nodes) => { const p = el('section', 'easy-panel full'); p.append(step(n, text), ...nodes.filter(Boolean)); return p; };

  /* ---------- Uang masuk / keluar ---------- */
  const form = $('cash-form'), type = $('cash-type'), method = $('cash-method'), amount = $('cash-amount'), note = $('cash-note');
  if (form && type) {
    const KEPERLUAN = {
      out: ['Bayar listrik', 'Beli bensin / solar', 'Makan & minum karyawan'],
      in: ['Tambah uang kembalian ke laci', 'Modal tambahan dari pemilik', 'Pembayaran di luar nota']
    };
    const NOMINAL = [10000, 20000, 50000, 100000, 200000, 500000];
    const wrap = el('div', 'easy-cash full');
    const labelOf = i => i.closest('label');

    // 1. Jenis
    const typeItems = [{ value: 'out', html: '<b>Uang keluar</b><small>Toko membayar sesuatu</small>' }];
    if (type.querySelector('option[value="in"]')) typeItems.push({ value: 'in', html: '<b>Uang masuk</b><small>Menambah uang ke laci</small>' });
    const typeBox = chips(typeItems, it => { setVal(type, it.value); renderNeeds(); }, 'big');
    // 2. Untuk apa
    const needWrap = el('div');
    // 3. Berapa
    const nomBox = chips(NOMINAL.map(n => ({ value: String(n), label: S.rp(n).replace('Rp ', 'Rp') })), it => { setVal(amount, S.num(+it.value)); amount.focus(); });
    // 4. Bayar pakai
    const methodBox = chips([{ value: 'T', label: 'Tunai (laci)' }, { value: 'B', label: 'Transfer' }, { value: 'Q', label: 'QRIS' }], it => { setVal(method, it.value); hintM(); });

    const mHint = el('p', 'choice-hint');
    function hintM() {
      const out = type.value !== 'in', m = method.value, ref = $('cash-ref');
      const H = {
        T: out ? 'Uang diambil dari laci kasir yang sedang buka. Saat Tutup Kasir, uang tunai seharusnya ikut berkurang.' : 'Uang dimasukkan ke laci kasir yang sedang buka. Otomatis tercatat di Buka / Tutup Kasir sebagai "Kas masuk tunai", jadi uang tunai seharusnya di laci ikut bertambah.',
        B: out ? 'Toko mentransfer dari rekening. Tidak mengubah uang di laci. Isi bukti di bawah.' : 'Uang masuk ke rekening toko, tidak masuk laci kasir. Isi bukti di bawah supaya bisa dicocokkan dengan mutasi bank.',
        Q: out ? 'Toko membayar dengan scan QRIS. Tidak mengubah uang di laci. Isi bukti di bawah.' : 'Uang masuk lewat QRIS toko, tidak masuk laci kasir. Isi bukti di bawah dari notifikasi QRIS.'
      };
      mHint.textContent = H[m] || '';
      ref.closest('label').firstChild.textContent = m === 'B' ? 'Bukti transfer (wajib) ' : 'Bukti QRIS (wajib) ';
      ref.placeholder = m === 'B' ? 'Contoh: BCA a.n. Budi, jam 14.20, atau 4 angka terakhir no. referensi' : 'Contoh: 4 angka terakhir no. transaksi di struk / notifikasi QRIS';
    }
    function renderNeeds() {
      const list = KEPERLUAN[type.value] || [];
      needWrap.innerHTML = ''; hintM();
      note.placeholder = type.value === 'in' ? 'Ketik sendiri, misalnya: tambah uang kecil dari pemilik' : 'Contoh: beli kantong plastik';
      note.closest('label').firstChild.textContent = list.length ? 'Keterangan (otomatis terisi, boleh ditambah) ' : 'Keterangan ';
      if (!list.length) { $('cash-step2-q').textContent = 'Uang dari mana? Ketik sendiri'; return; }
      needWrap.appendChild(chips(list.map(t => ({ value: t, label: t })).concat([{ value: '__lain', label: type.value === 'in' ? 'Ketik sendiri' : 'Lainnya (ketik sendiri)' }]), it => {
        if (it.value === '__lain') { setVal(note, ''); note.placeholder = type.value === 'in' ? 'Tulis asal uangnya, misalnya: modal dari pemilik' : 'Tulis keperluannya, misalnya: beli sapu'; note.focus(); }
        else { setVal(note, it.value); if (/laci/i.test(it.value)) { setVal(method, 'T'); mark(methodBox, 'T'); hintM(); } }
      }));
      $('cash-step2-q').textContent = type.value === 'in' ? 'Uang dari mana?' : 'Untuk keperluan apa?';
    }

    labelOf(type).hidden = true; labelOf(method).hidden = true;
    labelOf(amount).firstChild.textContent = 'Nominal (Rp) ';
    labelOf(note).firstChild.textContent = 'Keterangan (otomatis terisi, boleh ditambah) ';
    const shiftNote = el('p', 'choice-hint cash-shift');
    const shiftTick = () => { const a = S.activeShift(S.session().username); shiftNote.innerHTML = a ? S.icon('check', 14) + ' Kasir sedang buka sejak ' + S.esc(S.fmtDT(a.openedAt)) + '. Uang tunai yang dicatat di sini masuk ke laci kasir ini.' : S.icon('alert', 14) + ' Kasir belum dibuka. <a href="tutup.html">Buka kasir dulu</a> sebelum mencatat uang.'; shiftNote.classList.toggle('off', !a); };
    shiftTick(); window.addEventListener('srb:update', shiftTick);
    wrap.append(panel(1, 'Pilih jenisnya', shiftNote, typeBox),
      panel(2, '<span id="cash-step2-q">Untuk keperluan apa?</span>', needWrap, labelOf(note)),
      panel(3, 'Berapa rupiah? Ketuk atau ketik sendiri', nomBox, labelOf(amount)),
      panel(4, 'Dibayar / diterima pakai apa?', methodBox, mHint, labelOf($('cash-ref'))));
    form.prepend(wrap);
    const sync = () => { mark(typeBox, type.value); mark(methodBox, method.value); };
    form.addEventListener('reset', () => setTimeout(() => { sync(); renderNeeds(); nomBox.querySelectorAll('.on').forEach(x => x.classList.remove('on')); }, 0));
    renderNeeds(); sync();
  }

  /* ---------- Retur: pilih nota dari daftar ---------- */
  const find = $('return-find');
  if (owner && find) {
    const box = el('section', 'easy-return easy-panel');
    box.innerHTML = '<div class="choice-step"><span>1</span>Pilih nota yang barangnya dikembalikan</div>' +
      '<input type="search" id="return-pick-q" placeholder="Cari nama pelanggan atau nomor nota" aria-label="Cari nota">' +
      '<div class="return-pick" id="return-pick" role="list"></div>' +
      '<p class="sm-t mut" style="margin:6px 0 0">Hanya nota lunas 30 hari terakhir yang bukan BON. Nota lebih lama: ketik nomornya di bawah.</p>';
    find.before(box); box.append(find);
    const RCPT = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>';
    const CHK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>';
    const renderPick = () => {
      const q = $('return-pick-q').value.trim().toLowerCase(), from = S.addDays(S.startOfDay(Date.now()), -29);
      const list = S.db.get().tx.filter(t => !t.batal && t.lunas && t.metode !== 'BON' && t.t >= from && (!q || t.no.toLowerCase().includes(q) || (t.pelanggan || '').toLowerCase().includes(q))).slice(-40).reverse().slice(0, 12);
      const cur = $('return-no').value;
      $('return-pick').innerHTML = list.map(t => '<button type="button" role="listitem" class="return-pick-i mc-item' + (t.no === cur ? ' on' : '') + '" data-no="' + S.esc(t.no) + '"><span class="mc-ico">' + RCPT + '</span><span class="mc-txt"><b>' + S.esc(t.pelanggan || 'Umum') + '</b><small>' + S.esc(t.no) + ' · ' + S.fmtDT(t.t) + '</small><span class="mc-price">' + S.rp(t.total) + ' <small>· ' + t.items.length + ' barang</small></span></span><span class="mc-check">' + CHK + '</span></button>').join('') || '<p class="empty">Tidak ada nota yang cocok.</p>';
    };
    $('return-pick-q').addEventListener('input', renderPick);
    $('return-pick').addEventListener('click', e => {
      const b = e.target.closest('[data-no]'); if (!b) return;
      $('return-pick').querySelectorAll('.on').forEach(x => x.classList.remove('on')); b.classList.add('on');
      $('return-no').value = b.dataset.no; find.requestSubmit();
      setTimeout(() => $('return-form').scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    });
    $('return-no').closest('label').firstChild.textContent = 'Atau ketik nomor nota ';
    window.addEventListener('srb:update', renderPick); renderPick();

    // Alasan retur: pilihan cepat
    const reason = $('return-reason');
    const rBox = chips(['Ukuran tidak sesuai', 'Barang rusak / cacat', 'Salah warna / motif', 'Salah ambil barang', 'Kelebihan beli'].map(t => ({ value: t, label: t })).concat([{ value: '__lain', label: 'Lainnya' }]), it => {
      if (it.value === '__lain') { setVal(reason, ''); reason.focus(); } else setVal(reason, it.value);
    });
    const mBox = chips([{ value: 'T', label: 'Tunai dari laci' }, { value: 'B', label: 'Transfer' }, { value: 'Q', label: 'QRIS' }], it => { setVal($('return-method'), it.value); hintR(); });
    rBox.classList.add('full'); mBox.classList.add('full');
    const rHint = el('p', 'choice-hint');
    const lines = $('return-lines'), mLabel = $('return-method').closest('label'), rLabel = reason.closest('label'), refLabel = $('return-ref').closest('label');
    mLabel.hidden = true;
    const p2 = el('section', 'easy-panel full'); lines.before(p2); p2.append(step(2, 'Isi jumlah barang yang dikembalikan dan kondisinya'), lines);
    const p3 = panel(3, 'Uang dikembalikan pakai apa?', mBox, rHint, mLabel, refLabel); p2.after(p3);
    p3.after(panel(4, 'Kenapa dikembalikan?', rBox, rLabel));
    function hintR() {
      const m = $('return-method').value, ref = $('return-ref');
      rHint.textContent = { T: 'Uang dikembalikan tunai dari laci kasir. Kolom bukti tidak perlu diisi.', B: 'Uang dikembalikan lewat transfer ke rekening pelanggan. Isi bukti transfernya di bawah supaya bisa dicocokkan dengan mutasi bank.', Q: 'Uang dikembalikan lewat QRIS. Isi bukti dari struk / notifikasi QRIS di bawah.' }[m] || '';
      refLabel.firstChild.textContent = m === 'B' ? 'Bukti transfer pengembalian (wajib) ' : m === 'Q' ? 'Bukti QRIS pengembalian (wajib) ' : 'Bukti pengembalian ';
      ref.placeholder = m === 'B' ? 'Contoh: BCA ke a.n. Budi, jam 14.20, atau 4 angka terakhir no. referensi' : m === 'Q' ? 'Contoh: 4 angka terakhir no. transaksi QRIS' : 'Tidak perlu diisi untuk tunai';
    }
    const syncR = () => { mark(mBox, $('return-method').value); hintR(); };
    $('return-form').addEventListener('reset', () => setTimeout(() => { syncR(); rBox.querySelectorAll('.on').forEach(x => x.classList.remove('on')); }, 0));
    syncR();

    // Gaya kios: jumlah pakai tombol − / +, kondisi pakai dua pilihan besar, total + simpan menempel di bawah
    const enhance = () => lines.querySelectorAll('.return-line:not(.mc-line)').forEach(row => {
      row.classList.add('mc-line');
      const inp = row.querySelector('[data-return-qty]'), i = inp.dataset.returnQty, sel = $('return-condition-' + i);
      const qty = el('div', 'mc-qty'), mk = (t, d) => { const b = el('button', 'mc-qb', t); b.type = 'button'; b.dataset.noIcon = ''; b.setAttribute('aria-label', d > 0 ? 'Tambah' : 'Kurangi'); b.disabled = inp.disabled; b.onclick = () => { const st = Number(inp.step) || 1, mx = Number(inp.max); inp.value = S.round2(Math.min(mx, Math.max(0, (Number(inp.value) || 0) + d * st))); inp.dispatchEvent(new Event('input', { bubbles: true })); }; return b; };
      inp.closest('label').before(qty); qty.append(mk('−', -1), inp, mk('+', 1)); row.querySelector('label').remove();
      const sl = sel.closest('label'); sl.hidden = true;
      const cb = chips([{ value: 'good', label: 'Layak jual' }, { value: 'damaged', label: 'Rusak' }], it => { sel.value = it.value; sel.dispatchEvent(new Event('change', { bubbles: true })); });
      cb.classList.add('mc-cond'); mark(cb, sel.value); sl.after(cb);
    });
    new MutationObserver(enhance).observe(lines, { childList: true }); enhance();
    const rf = $('return-form'), bar = el('div', 'mc-bar');
    bar.append($('return-total'), rf.querySelector('button[type=submit]')); rf.append(bar);
  }

  /* ---------- Pilihan awal: kartu menu halaman ---------- */
  const nav = document.querySelector('.ops-tabs');
  if (nav) {
    const ic = d => '<span class="ic"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg></span>';
    const CARDS = [
      { h: 'kas', t: 'Uang masuk / keluar', d: 'Catat uang toko di luar penjualan: bayar listrik, beli bensin, tambah uang ke laci.', i: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>' },
      { h: 'retur', t: 'Retur penjualan', d: 'Pelanggan mengembalikan barang dari nota yang sudah dibayar.', i: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>', owner: 1 },
      { h: 'jejak', t: 'Riwayat perubahan', d: 'Lihat siapa mengubah apa dan kapan di aplikasi.', i: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', owner: 1 }
    ].filter(c => !c.owner || owner);
    const wrapC = el('section', 'card ops-choice');
    wrapC.innerHTML = '<div class="card-b"><p class="kasir-q">Mau mencatat apa?</p><div class="kasir-cards">' +
      CARDS.map(c => '<a class="kasir-card" href="' + (c.href || '#' + c.h) + '">' + ic(c.i) + '<b>' + c.t + '</b><small>' + c.d + '</small>' + (c.id ? '<em id="' + c.id + '"></em>' : '') + '</a>').join('') + '</div></div>' +
      '<div class="card-b ops-today"><p class="kasir-q">Hari ini</p><div class="ops-stats" id="oc-stats"></div></div>' +
      '<div class="card-b ops-recent"><p class="kasir-q">Catatan terakhir</p><div id="oc-recent"></div></div>';
    nav.before(wrapC);
    const me = S.session().username;
    const today = () => {
      const from = S.startOfDay(Date.now()), cash = S.db.get().cash.filter(c => owner || c.by === me);
      const td = cash.filter(c => c.t >= from), sum = t => td.filter(c => c.type === t).reduce((a, c) => a + c.amount, 0);
      const tile = (l, v, sub, cls) => '<div class="ops-stat ' + (cls || '') + '"><span>' + l + '</span><b>' + v + '</b><small>' + sub + '</small></div>';
      const nIn = td.filter(c => c.type === 'in').length, nOut = td.filter(c => c.type === 'out').length, nRf = td.filter(c => c.type === 'refund').length;
      $('oc-stats').innerHTML = tile('Uang masuk', S.rp(sum('in')), nIn + ' catatan', 'in') + tile('Uang keluar', S.rp(sum('out')), nOut + ' catatan', 'out') + tile('Dana retur', S.rp(sum('refund')), nRf + ' retur', 'rf') + tile('Selisih hari ini', S.rp(sum('in') - sum('out') - sum('refund')), 'Masuk − keluar − retur', 'on');
      const lab = { in: 'Uang masuk', out: 'Uang keluar', refund: 'Dana retur' };
      const rec = cash.slice(-6).reverse();
      $('oc-recent').innerHTML = rec.length ? rec.map(c => '<div class="ops-rec ' + c.type + '"><div><b>' + S.esc(c.note || lab[c.type] || c.type) + '</b><small>' + (lab[c.type] || c.type) + ' · ' + S.metodeLabel(c.method) + ' · ' + S.fmtDT(c.t) + (owner ? ' · ' + S.esc(c.by) : '') + '</small></div><b class="amt">' + (c.type === 'in' ? '+' : '−') + S.rp(c.amount) + '</b></div>').join('') : '<p class="empty">Belum ada catatan uang.</p>';
    };
    window.addEventListener('srb:update', today); today();
    const back = el('a', 'btn kasir-back ops-back', '← Kembali'); back.href = '#';
    nav.after(back);
    const main = nav.closest('main') || document.body;
    const mode = () => { main.dataset.ops = location.hash.length > 1 ? 'isi' : 'pilih'; };
    back.onclick = e => { e.preventDefault(); history.pushState(null, '', location.pathname); mode(); scrollTo(0, 0); };
    window.addEventListener('hashchange', () => { mode(); scrollTo(0, 0); });
    mode();
  }
})(window.SRB);
