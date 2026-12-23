/* Skeleton loading: kerangka halaman yang menyerupai tata letak asli, tampil sampai data dan halaman siap. */
(function () {
  'use strict';
  var b = document.body; if (!b) return;
  var page = b.getAttribute('data-page'); if (!page || page === 'login' || page === 'foto-produk-x') return; /* tanpa data-page (Password akun): halaman langsung tampil */
  var tujuan = function (ev) { /* tautan biasa ke halaman lain di aplikasi ini */
    if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return null;
    var a = ev.target.closest && ev.target.closest('a[href]'); if (!a || a.target === '_blank' || a.hasAttribute('download')) return null;
    var u; try { u = new URL(a.href, location.href); } catch (e) { return null; }
    if (u.origin !== location.origin || !/\.html$|\/$/.test(u.pathname) || (u.pathname === location.pathname && u.search === location.search)) return null;
    return u;
  };
  /* HP: putaran loading di tengah layar, dari kartu diketuk sampai halaman tujuan siap. */
  if (window.matchMedia && matchMedia('(max-width:860px)').matches) {
    var gaya = document.createElement('style');
    gaya.textContent = '#srb-muat{position:fixed;inset:0;z-index:9990;visibility:visible;display:grid;place-content:center;justify-items:center;gap:14px;background:#f0f8ff;color:#0b4a94;font:600 15px/1.4 Poppins,sans-serif;transition:opacity .18s ease}' +
      '#srb-muat:not(.tipis)::before{content:"";position:absolute;inset:0 0 auto;height:calc(68px + env(safe-area-inset-top,0px));border-radius:0 0 24px 24px;background:linear-gradient(180deg,#0b74e8,#0053b0)}html[data-theme="black"] #srb-muat:not(.tipis)::before{background:linear-gradient(180deg,#9dcaff,#bcdaff)}' +
      '#srb-muat.tipis{background:rgba(240,248,255,.86)}#srb-muat.out{opacity:0;pointer-events:none}' +
      '#srb-muat i{width:46px;height:46px;box-sizing:border-box;border-radius:50%;border:4px solid #cfe3fb;border-top-color:#007FFF;animation:srb-putar .8s linear infinite}@keyframes srb-putar{to{transform:rotate(360deg)}}@media print{#srb-muat{display:none}}';
    document.head.appendChild(gaya);
    var mu = null, jam = 0, buang = function () { clearTimeout(jam); if (!mu) return; var e = mu; mu = null; e.classList.add('out'); setTimeout(function () { e.remove(); }, 200); };
    var pasang = function (cls) { if (mu) mu.remove(); mu = document.createElement('div'); mu.id = 'srb-muat'; mu.className = cls; mu.setAttribute('role', 'status'); mu.innerHTML = '<i aria-hidden="true"></i><span>Memuat…</span>'; b.insertBefore(mu, b.firstChild); clearTimeout(jam); jam = setTimeout(buang, 12000); };
    if (!b.classList.contains('srb-ready')) { pasang(''); var pm = new MutationObserver(function () { if (b.classList.contains('srb-ready')) { pm.disconnect(); buang(); } }); pm.observe(b, { attributes: true, attributeFilter: ['class'] }); }
    document.addEventListener('click', function (ev) { if (tujuan(ev)) pasang('tipis'); });
    window.addEventListener('pageshow', function (e) { if (e.persisted) buang(); });
    return;
  }
  var st = document.createElement('style');
  st.textContent = [
    '#srb-skel{position:fixed;inset:0;z-index:9990;visibility:visible;background:#f0f8ff;overflow:hidden;transition:opacity .18s ease}',
    '#srb-skel.out{opacity:0;pointer-events:none}',
    '#srb-skel *{box-sizing:border-box}',
    '#srb-skel .sk{display:block;border-radius:6px;background:linear-gradient(90deg,#e6ebf2 25%,#f3f6fa 40%,#e6ebf2 60%);background-size:300% 100%;animation:sk-sh 1.4s ease-in-out infinite}',
    '@keyframes sk-sh{from{background-position:100% 0}to{background-position:0 0}}',
    '#srb-skel .sk-rail{position:absolute;left:0;top:0;bottom:0;width:68px;background:#fff;border-right:1px solid #e3e8f0;padding:12px 10px;display:flex;flex-direction:column;gap:12px;align-items:center}',
    '#srb-skel .sk-top{position:absolute;left:68px;right:0;top:0;height:68px;background:#fff;border-bottom:1px solid #e3e8f0;padding:0 28px;display:flex;align-items:center;gap:14px}',
    '#srb-skel .sk-main{position:absolute;left:68px;right:0;top:68px;bottom:0;padding:24px 28px 48px;overflow:hidden}',
    '#srb-skel .sk-card{background:#fff;border:1px solid #e3e8f0;border-radius:24px;padding:16px 18px 14px;min-width:0}',
    '#srb-skel .sk-row{display:flex;align-items:center;gap:14px}',
    '#srb-skel .sk-g{display:grid;gap:16px}',
    '@media(max-width:860px){#srb-skel .sk-rail{display:none}#srb-skel .sk-top{left:0;padding:0 16px}#srb-skel .sk-main{left:0;padding:16px 14px}}',
    '#srb-skel .sk-putar{position:absolute;top:50%;left:calc(50% + 34px);width:46px;height:46px;margin:-23px;border-radius:50%;border:4px solid #cfe3fb;border-top-color:#007FFF;animation:srb-putar .8s linear infinite}@keyframes srb-putar{to{transform:rotate(360deg)}}',
    '@media(prefers-reduced-motion:reduce){#srb-skel .sk{animation:none}}'
  ].join('');
  document.head.appendChild(st);

  var L = function (w, h, extra) { return '<span class="sk" style="width:' + w + ';height:' + (h || 12) + 'px;' + (extra || '') + '"></span>'; };
  var col = function (inner, gap, extra) { return '<div style="display:flex;flex-direction:column;gap:' + (gap || 8) + 'px;min-width:0;' + (extra || '') + '">' + inner + '</div>'; };
  var rep = function (n, fn) { var s = ''; for (var i = 0; i < n; i++) s += fn(i); return s; };
  var card = function (inner, style) { return '<div class="sk-card" style="' + (style || '') + '">' + inner + '</div>'; };
  var head = function (w, right) { return '<div class="sk-row" style="justify-content:space-between;margin-bottom:16px">' + L(w || '180px', 20) + (right || '') + '</div>'; };
  var search = function () { return card('<div class="sk-row">' + L('100%', 44, 'border-radius:12px;flex:1') + L('120px', 40, 'border-radius:20px') + L('96px', 40, 'border-radius:20px') + '</div>', 'padding:14px'); };
  var table = function (cols, rows) {
    var w = cols.map(function (c) { return c; });
    var tpl = 'display:grid;grid-template-columns:' + w.join(' ') + ';gap:16px;align-items:center;padding:14px 4px;';
    return card('<div style="' + tpl + 'border-bottom:1px solid #e3e8f0;padding-top:4px">' + w.map(function () { return L('60%', 11); }).join('') + '</div>' +
      rep(rows, function () { return '<div style="' + tpl + 'border-bottom:1px solid #eef1f6">' + w.map(function (c, i) { return i === 0 ? col(L('80%', 13) + L('50%', 10), 6) : L(i % 3 === 0 ? '50%' : '70%', 12); }).join('') + '</div>'; }), 'padding:16px 20px');
  };
  var kpi = function () { return card('<div class="sk-row" style="gap:14px;align-items:center">' + L('44px', 44, 'border-radius:10px;flex:none') + col(L('55%', 14) + L('75%', 26) + L('60%', 11), 8, 'flex:1') + '</div>', 'height:157px;display:flex;flex-direction:column;justify-content:center'); };

  var wide = window.innerWidth >= 1100;
  var mob = window.innerWidth <= 860;
  var tpl = {
    index: function () {
      var kpis = '<div class="sk-g" style="grid-template-columns:repeat(' + (window.innerWidth >= 1750 ? 4 : (window.innerWidth >= 560 ? 2 : 1)) + ',minmax(0,1fr))">' + rep(4, kpi) + '</div>';
      var chart = card(head('230px', L('72px', 30, 'border-radius:8px')) + L('100%', 300, 'border-radius:10px') + '<div style="height:8px"></div>' + L('100%', 56, 'border-radius:8px'), 'min-height:638px');
      var cat = card(head('140px', L('84px', 30, 'border-radius:8px')) + rep(10, function () { return '<div class="sk-row" style="margin-bottom:16px">' + L('40px', 40, 'border-radius:10px;flex:none') + L('80px', 12) + L('100%', 12, 'flex:1;border-radius:8px') + L('44px', 12) + '</div>'; }), 'min-height:638px');
      var att = card(head('120px') + rep(3, function () { return L('100%', 56, 'border-radius:12px;margin-bottom:10px'); }), 'height:318px;overflow:hidden');
      var quick = card(head('100px') + rep(6, function () { return L('100%', 60, 'border-radius:12px;margin-bottom:10px'); }), 'height:650px;overflow:hidden');
      var low = function (w) { return card(head(w) + rep(5, function () { return '<div class="sk-row" style="margin-bottom:14px">' + L('36px', 36, 'border-radius:8px;flex:none') + L('40%', 12) + L('20%', 12, 'margin-left:auto') + '</div>'; }), 'height:256px;overflow:hidden'); };
      if (mob) { var mk = '<div class="sk-g" style="grid-template-columns:repeat(2,minmax(0,1fr))">' + rep(4, function () { return card(L('60%', 14) + L('80%', 22, 'margin-top:12px'), 'height:178px'); }) + '</div>'; return L('100%', 124, 'border-radius:14px;margin-bottom:20px') + col(att.replace('height:318px', 'height:272px') + quick.replace('height:650px', 'height:1034px') + mk, 15); }
      if (!wide) return col(att + quick + kpis + chart + cat + low('150px') + low('150px'), 20);
      return '<div class="sk-g" style="grid-template-columns:minmax(0,1fr) 340px;gap:20px"><div style="display:flex;flex-direction:column;gap:20px">' + kpis + '<div class="sk-g" style="grid-template-columns:minmax(0,1.5fr) minmax(0,1fr)">' + chart + cat + '</div></div><div style="display:flex;flex-direction:column;gap:20px">' + att + quick + '</div></div><div class="sk-g" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;margin-top:20px">' + low('150px') + low('150px') + '</div>'
    },
    kasir: function () {
      if (mob) return '<div class="sk-row" style="height:72px;margin-bottom:10px">' + L('100%', 72, 'border-radius:12px') + '</div>' + card(L('100%', 44, 'border-radius:12px;margin-bottom:12px') + rep(5, function () { return L('100%', 120, 'border-radius:10px;margin-bottom:12px'); }), 'height:462px;overflow:hidden');
      var grid = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:14px;margin-top:16px">' + rep(12, function () { return col(L('100%', 110, 'border-radius:10px') + L('80%', 13) + L('55%', 11) + L('45%', 15), 8, 'background:#fff;border:1px solid #e3e8f0;border-radius:12px;padding:12px'); }) + '</div>';
      var cart = card(head('120px') + rep(4, function () { return L('100%', 96, 'border-radius:10px;margin-bottom:10px'); }) + L('100%', 44, 'border-radius:10px;margin-top:16px'), 'height:810px;overflow:hidden');
      return '<div class="sk-row" style="height:34px;margin-bottom:16px">' + L('120px', 34, 'border-radius:17px') + L('140px', 20) + '</div><div class="sk-g" style="gap:20px;grid-template-columns:' + (wide ? 'minmax(0,1fr) 380px' : '1fr') + '">' + card('<div class="sk-row" style="margin-bottom:12px">' + L('100%', 44, 'flex:1;border-radius:12px') + '</div><div class="sk-row" style="flex-wrap:wrap;gap:8px">' + rep(7, function () { return L('84px', 32, 'border-radius:16px'); }) + '</div>' + grid, 'height:634px;overflow:hidden') + (wide ? cart : '') + '</div>';
    },
    laporan: function () {
      if (mob) return L('100%', 52, 'border-radius:12px;margin-bottom:16px') + card(L('100%', 36, 'border-radius:10px;margin-bottom:16px;max-width:100%') + '<div class="sk-g" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-bottom:16px">' + rep(4, function () { return col(L('50%', 11) + L('70%', 24), 8); }) + '</div>' + L('100%', 300, 'border-radius:10px'), 'height:904px;overflow:hidden;width:100%');
      return '<div class="sk-row" style="gap:8px;height:42px;margin-bottom:16px">' + rep(4, function () { return L('130px', 42, 'border-radius:21px'); }) + '</div>' +
        card('<div class="sk-row" style="margin-bottom:16px">' + L('220px', 36, 'border-radius:10px') + L('150px', 36, 'border-radius:10px') + L('110px', 36, 'border-radius:10px;margin-left:auto') + '</div>' +
          '<div class="sk-g" style="grid-template-columns:repeat(4,1fr);margin-bottom:16px">' + rep(4, function () { return col(L('50%', 11) + L('70%', 24), 8); }) + '</div>' + L('100%', 46, 'border-radius:10px;margin-bottom:12px') + L('100%', 330, 'border-radius:10px'), 'height:708px;overflow:hidden') +
        '<div style="height:16px"></div>' + table(['1.4fr', '1fr', '1fr', '1fr', '1fr', '1fr'], 8);
    },
    operasional: function () {
      return card('<div class="sk-row" style="gap:8px;margin-bottom:16px">' + rep(4, function () { return L('110px', 44, 'border-radius:22px'); }) + '</div><div class="sk-g" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr))">' + rep(6, function () { return L('100%', 84, 'border-radius:12px'); }) + '</div><div style="height:16px"></div>' + rep(3, function () { return '<div class="sk-row" style="margin-bottom:14px">' + col(L('50%', 13) + L('35%', 10), 6, 'flex:1') + L('90px', 14) + '</div>'; }), 'height:515px;overflow:hidden');
    },
    pengaturan: function () {
      return col(rep(9, function () { return card('<div class="sk-row">' + L('40px', 40, 'border-radius:10px;flex:none') + col(L('160px', 14) + L('240px', 11), 7, 'flex:1') + L('140px', 12) + '</div>', 'padding:14px 18px'); }), 10);
    },
    tutup: function () {
      return card(head('180px') + rep(4, function () { return L('100%', 48, 'border-radius:10px;margin-bottom:12px'); }) + L('140px', 40, 'border-radius:10px'), 'height:381px;overflow:hidden') + card(head('160px') + rep(3, function () { return L('100%', 36, 'border-radius:8px;margin-bottom:12px'); }), 'height:199px;overflow:hidden;margin-top:0');
    },
    table: function () {
      var cols = ['1.3fr', '1fr', '1.4fr', '.7fr', '1fr', '.8fr', '1fr', '1.2fr'];
      var tpl = 'display:grid;grid-template-columns:' + cols.join(' ') + ';gap:16px;align-items:center;padding:14px 20px;';
      return '<div class="sk-card" style="padding:0;overflow:hidden"><div class="sk-row" style="padding:18px 20px 12px">' + L('100%', 44, 'flex:1;border-radius:22px') + L('150px', 20) + L('96px', 44, 'border-radius:10px') + '</div><div class="sk-row" style="padding:4px 20px 16px;gap:28px">' + col(L('90px', 11) + L('40px', 20), 8) + col(L('150px', 11) + L('110px', 20), 8) + '</div><div style="' + tpl + 'border-bottom:1px solid #e3e8f0;border-top:1px solid #e3e8f0">' + cols.map(function () { return L('60%', 11); }).join('') + '</div>' + rep(9, function () { return '<div style="' + tpl + 'border-bottom:1px solid #eef1f6">' + cols.map(function (c, i) { return i === 0 ? col(L('80%', 13) + L('50%', 10), 6) : L(i % 3 === 0 ? '50%' : '70%', 12); }).join('') + '</div>'; }) + '</div>';
    },
    cards: function () { return col(search() + '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px">' + rep(10, function () { return col(L('100%', 150, 'border-radius:10px') + L('80%', 14) + L('50%', 11), 8, 'background:#fff;border:1px solid #e3e8f0;border-radius:14px;padding:12px'); }) + '</div>', 20); }
  };
  var build = function (pg) {
    var kind = tpl[pg] ? pg : (pg === 'foto-produk' ? 'cards' : 'table');
    var e = document.createElement('div'); e.id = 'srb-skel'; e.setAttribute('aria-hidden', 'true');
    e.innerHTML = '<div class="sk-rail">' + L('44px', 44, 'border-radius:12px;margin-bottom:8px') + rep(9, function () { return L('40px', 40, 'border-radius:12px'); }) + '</div>' +
      '<div class="sk-top">' + L('180px', 22) + '<span style="flex:1"></span>' + L('150px', 14) + L('36px', 36, 'border-radius:50%') + L('120px', 16) + L('70px', 30, 'border-radius:10px') + '</div>' +
      '<div class="sk-main">' + tpl[kind]() + '</div><i class="sk-putar"></i>';
    return e;
  };
  window.SRB_SKEL_BUILD = build;
  var el = build(page);
  b.insertBefore(el, b.firstChild);
  /* Habis login: skeleton hilang begitu halaman siap, tanpa ditahan. */
  var hold = 0; try { if (sessionStorage.getItem('srbSkel')) { sessionStorage.removeItem('srbSkel'); hold = 0; } } catch (e) {}
  var cover = null;
  var gone = false, finish = function () { if (gone) return; gone = true; if (cover) { var c = cover; setTimeout(function () { c.style.opacity = '0'; setTimeout(function () { c.remove(); }, 450); }, 0); } el.classList.add('out'); setTimeout(function () { el.remove(); }, 220); };
  var done = function () { var wait = hold ? Math.max(0, hold - performance.now()) : 0; if (wait) setTimeout(finish, wait); else finish(); };
  if (b.classList.contains('srb-ready')) done();
  else { var mo = new MutationObserver(function () { if (b.classList.contains('srb-ready')) { mo.disconnect(); done(); } }); mo.observe(b, { attributes: true, attributeFilter: ['class'] }); setTimeout(done, 10000); }

  /* Pindah halaman lewat tautan: tampilkan skeleton halaman tujuan seketika (tanpa jeda kosong), baru buka halamannya. */
  document.addEventListener('click', function (ev) {
    var u = tujuan(ev); if (!u) return;
    var name = u.pathname.replace(/^.*\//, '').replace(/\.html$/, '') || 'index';
    if (name === 'login' || name === 'aktivasi') return;
    ev.preventDefault();
    var old = document.getElementById('srb-skel'); if (old) old.remove();
    var ov = build(name); ov.style.transition = 'none'; b.insertBefore(ov, b.firstChild);
    requestAnimationFrame(function () { requestAnimationFrame(function () { location.href = u.href; }); });
  });
  window.addEventListener('pageshow', function (e) { if (e.persisted) { var o = document.getElementById('srb-skel'); if (o) o.remove(); } });
})();
