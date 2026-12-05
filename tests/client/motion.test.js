const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../../public/js/motion-apple.js'), 'utf8');
function setup() {
  const events = {}, windowEvents = {}, motions = [];
  const preference = { matches: false, addEventListener(_, fn) { this.change = fn; } };
  const viewport = { matches: true };
  const panel = { animate(frames, options) { const motion = { frames, options, cancelled: false, cancel() { this.cancelled = true; this.oncancel?.(); } }; motions.push(motion); return motion; } };
  const doc = { addEventListener(name, fn) { events[name] = fn; }, getElementById() { return panel; }, querySelector() { return panel; } };
  const win = { SRB: {}, matchMedia(query) { return query.includes('reduced') ? preference : viewport; }, addEventListener(name, fn) { windowEvents[name] = fn; } };
  vm.runInNewContext(source, { window: win, document: doc });
  const attrs = new Map();
  const button = { disabled: false, closest() { return this; }, getAttribute(n) { return attrs.get(n); }, setAttribute(n, v) { attrs.set(n, v); }, removeAttribute(n) { attrs.delete(n); } };
  return { events, windowEvents, preference, viewport, motions, win, button, attrs };
}
test('stage animation follows navigation direction and duration', () => {
  const s = setup(); s.win.SRB.motionStage('barang', 'keranjang');
  assert.equal(s.motions[0].options.duration, 320);
  assert.match(s.motions[0].frames[0].transform, /22px/);
  s.win.SRB.motionStage('keranjang', 'barang');
  assert.equal(s.motions[1].options.duration, 270);
  assert.match(s.motions[1].frames[0].transform, /-18px/);
});
test('same stage, invalid stage and desktop do not animate', () => {
  const s = setup(); s.win.SRB.motionStage('barang', 'barang'); s.win.SRB.motionStage('unknown', 'bayar');
  s.viewport.matches = false; s.win.SRB.motionStage('barang', 'keranjang'); assert.equal(s.motions.length, 0);
});
test('repeated navigation interrupts the previous panel animation', () => {
  const s = setup(); s.win.SRB.motionStage('barang', 'keranjang'); s.win.SRB.motionStage('keranjang', 'bayar');
  assert.equal(s.motions[0].cancelled, true); assert.equal(s.motions[1].cancelled, false);
});
test('drag and pointer cancellation release press feedback', () => {
  const s = setup(), event = { target: s.button, button: 0, clientX: 0, clientY: 0 };
  s.events.pointerdown(event); assert.equal(s.attrs.has('data-motion-pressed'), true);
  s.events.pointermove({ clientX: 11, clientY: 0 }); assert.equal(s.attrs.has('data-motion-pressed'), false);
  s.events.pointerdown(event); s.events.pointercancel(); assert.equal(s.attrs.has('data-motion-pressed'), false);
});
test('disabled buttons and secondary clicks have no press feedback', () => {
  const s = setup(); s.button.disabled = true; s.events.pointerdown({ target: s.button, button: 0 });
  assert.equal(s.attrs.size, 0); s.button.disabled = false; s.events.pointerdown({ target: s.button, button: 2 }); assert.equal(s.attrs.size, 0);
});
test('keyboard feedback clears on key release and window blur', () => {
  const s = setup(), event = { target: s.button, key: 'Enter' };
  s.events.keydown(event); assert.equal(s.attrs.size, 1); s.events.keyup(); assert.equal(s.attrs.size, 0);
  s.events.keydown(event); s.windowEvents.blur(); assert.equal(s.attrs.size, 0);
});
test('reduced motion cancels active feedback and prevents new animation', () => {
  const s = setup(); s.win.SRB.motionStage('barang', 'keranjang'); s.events.keydown({ target: s.button, key: ' ' });
  s.preference.matches = true; s.preference.change(); assert.equal(s.motions[0].cancelled, true); assert.equal(s.attrs.size, 0);
  s.win.SRB.motionStage('keranjang', 'bayar'); s.events.keydown({ target: s.button, key: 'Enter' });
  assert.equal(s.motions.length, 1); assert.equal(s.attrs.size, 0);
});
