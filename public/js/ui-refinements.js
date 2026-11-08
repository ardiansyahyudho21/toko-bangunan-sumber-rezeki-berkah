/* Shared input ergonomics: money, phone feedback and keyboard photo previews. */
(function () {
  'use strict';
  const moneySelector = '#bayar,#bon-awal,#diskon,#ongkir,#bp-amount,#e-hb,#e-hj,#f-hb,#awal,#hitung,input[data-k="tarif"]';
  const phoneSelector = '#bon-tel,input[name="telp"]';
  function prepare(root) {
    if (!root.querySelectorAll) return;
    const bind = (selector, fn) => { if (root.matches && root.matches(selector)) fn(root); root.querySelectorAll(selector).forEach(fn); };
    bind(moneySelector, SRB.moneyField);
    bind(phoneSelector, input => {
      if (input._phoneReady) return;
      input._phoneReady = true; input.type = 'tel'; input.inputMode = 'tel'; input.autocomplete = 'tel';
      if (input.id === 'bon-tel') input.required = true;
      input.placeholder = input.id === 'bon-tel' ? '0812 3456 7890' : '0812 3456 7890 / 0231 2345678';
      input.addEventListener('input', () => { input._phoneTouched = true; SRB.validatePhoneField(input); });
      input.addEventListener('blur', () => { input._phoneTouched = true; SRB.validatePhoneField(input, true); });
      // Initially empty required inputs show feedback after interaction / submission.
      SRB.validatePhoneField(input);
    });
    bind('img[data-product-photo],img.thumb', im => {
      if (!im.closest('button,a')) im.tabIndex = 0;
      im.setAttribute('aria-label', (im.alt || 'Foto produk') + '. Fokuskan atau arahkan kursor untuk memperbesar.');
    });
  }
  prepare(document);
  // Capture phase ensures dynamic forms are prepared before their own handlers run.
  document.addEventListener('input', e => {
    const input = e.target;
    if (input.matches(moneySelector) && !e.isComposing) { SRB.moneyField(input); SRB.formatMoneyInput(input); }
  }, true);
  document.addEventListener('focusin', e => { if (e.target.matches(moneySelector + ',' + phoneSelector)) prepare(e.target); }, true);
  document.addEventListener('submit', e => {
    let first = null;
    e.target.querySelectorAll(moneySelector).forEach(input => { if (!SRB.formatMoneyInput(input) && !first) first = input; });
    e.target.querySelectorAll(phoneSelector).forEach(input => { if (!SRB.validatePhoneField(input, true) && !first) first = input; });
    if (first) { e.preventDefault(); e.stopImmediatePropagation(); first.focus(); }
  }, true);
  if (window.MutationObserver) new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) if (node.nodeType === 1) prepare(node);
  }).observe(document.body, { childList: true, subtree: true });
  // Programmatic changes used by reset/draft restore receive the same formatting.
  window.addEventListener('pageshow', () => document.querySelectorAll(moneySelector).forEach(SRB.formatMoneyInput));
})();
