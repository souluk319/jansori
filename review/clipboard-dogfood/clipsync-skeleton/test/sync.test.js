'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { SyncEngine } = require('../src/core/sync');
const { FakeCloud } = require('./fake-store');

function machine(cloud, deviceId, opts = {}) {
  const clipboard = { value: null };
  const engine = new SyncEngine({
    store: cloud.storeFor(), deviceId, keep: 5, ...opts,
    applyLocal: async (clip) => { clipboard.value = clip; },
  });
  return { engine, clipboard };
}

test('text copied on Mac arrives on Windows, and is not sent back', async () => {
  const cloud = new FakeCloud();
  const mac = machine(cloud, 'mac');
  const win = machine(cloud, 'win');
  await mac.engine.poll(); await win.engine.poll(); // baselines
  assert.equal(await mac.engine.onLocal({ kind: 'text', data: '안녕 hello' }), 'uploaded');
  assert.equal(await win.engine.poll(), 'applied');
  assert.deepEqual(win.clipboard.value, { kind: 'text', data: '안녕 hello' });
  // Windows clipboard watcher now sees the applied text: it must not upload it again.
  assert.equal(await win.engine.onLocal({ kind: 'text', data: '안녕 hello' }), 'unchanged');
  assert.equal(cloud.files.length, 1);
  // Mac does not re-apply its own clip.
  assert.equal(await mac.engine.poll(), 'none');
});

test('images travel as bytes', async () => {
  const cloud = new FakeCloud();
  const mac = machine(cloud, 'mac'); const win = machine(cloud, 'win');
  await win.engine.poll();
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
  await mac.engine.onLocal({ kind: 'image', data: png });
  assert.equal(await win.engine.poll(), 'applied');
  assert.ok(png.equals(win.clipboard.value.data));
});

test('only the newest N clips are kept in the cloud', async () => {
  const cloud = new FakeCloud();
  const mac = machine(cloud, 'mac', { keep: 3 });
  for (let i = 0; i < 6; i++) await mac.engine.onLocal({ kind: 'text', data: `clip ${i}` });
  assert.deepEqual(cloud.files.map((f) => f.preview), ['clip 3', 'clip 4', 'clip 5']);
});

test('startup does not overwrite the clipboard with old clips', async () => {
  const cloud = new FakeCloud();
  const mac = machine(cloud, 'mac');
  await mac.engine.onLocal({ kind: 'text', data: 'old' });
  const win = machine(cloud, 'win');
  assert.equal(await win.engine.poll(), 'baseline');
  assert.equal(win.clipboard.value, null);
});

test('password-manager copies, pause and oversized images are not uploaded', async () => {
  const cloud = new FakeCloud();
  const mac = machine(cloud, 'mac', { maxImageBytes: 4 });
  assert.equal(await mac.engine.onLocal({ kind: 'text', data: 'secret', formats: ['org.nspasteboard.ConcealedType'] }), 'concealed');
  assert.equal(await mac.engine.onLocal({ kind: 'image', data: Buffer.alloc(5) }), 'too-large');
  mac.engine.paused = true;
  assert.equal(await mac.engine.onLocal({ kind: 'text', data: 'while paused' }), 'paused');
  assert.equal(cloud.files.length, 0);
});

test('auto-apply off holds the clip for a click', async () => {
  const cloud = new FakeCloud();
  const mac = machine(cloud, 'mac');
  const win = machine(cloud, 'win', { autoApply: false });
  await win.engine.poll();
  await mac.engine.onLocal({ kind: 'text', data: 'later' });
  let held = null; win.engine.on('incoming', (f) => { held = f; });
  assert.equal(await win.engine.poll(), 'held');
  assert.equal(win.clipboard.value, null);
  await win.engine.apply(held);
  assert.equal(win.clipboard.value.data, 'later');
});

test('keep setting is clamped to 1..10', () => {
  const { clampKeep } = require('../src/core/sync');
  assert.equal(clampKeep(-3), 1); assert.equal(clampKeep(50), 10); assert.equal(clampKeep('3'), 3);
});

test('an image that re-encodes differently on this machine is not sent back', async () => {
  const cloud = new FakeCloud();
  const mac = machine(cloud, 'mac');
  const win = new SyncEngine({
    store: cloud.storeFor(), deviceId: 'win',
    applyLocal: async () => 'pixels-key', // clipboard read-back key differs from the PNG hash
  });
  await win.poll();
  await mac.engine.onLocal({ kind: 'image', data: Buffer.from([1, 2, 3]), hash: 'pixels-key' });
  assert.equal(await win.poll(), 'applied');
  // The watcher reads the clipboard back: different PNG bytes, same pixel key.
  assert.equal(await win.onLocal({ kind: 'image', data: Buffer.from([9, 9, 9]), hash: 'pixels-key' }), 'unchanged');
  assert.equal(cloud.files.length, 1);
});
