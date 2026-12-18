'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { DriveStore, truncateBytes } = require('../src/core/drive');

function recorder(responses) {
  const calls = [];
  const fetchImpl = async (url, opts = {}) => {
    calls.push({ url, opts });
    const r = responses.shift() || {};
    return { ok: r.status ? r.status < 400 : true, status: r.status || 200, json: async () => r.json, arrayBuffer: async () => r.bytes };
  };
  return { calls, fetchImpl };
}

test('list asks the appDataFolder space, newest first, with a bearer token', async () => {
  const { calls, fetchImpl } = recorder([{ json: { files: [{ id: '1', createdTime: 't', mimeType: 'image/png', size: '9', appProperties: { kind: 'image', device: 'mac', hash: 'h' } }] } }]);
  const store = new DriveStore({ getToken: async () => 'tok', fetchImpl });
  const files = await store.list(5);
  const u = new URL(calls[0].url);
  assert.equal(u.searchParams.get('spaces'), 'appDataFolder');
  assert.equal(u.searchParams.get('orderBy'), 'createdTime desc');
  assert.equal(calls[0].opts.headers.Authorization, 'Bearer tok');
  assert.deepEqual(files[0], { id: '1', createdTime: 't', mimeType: 'image/png', size: 9, kind: 'image', device: 'mac', hash: 'h', preview: '' });
});

test('upload is multipart with appDataFolder parent and the raw bytes', async () => {
  const { calls, fetchImpl } = recorder([{ json: { id: 'new' } }]);
  const store = new DriveStore({ getToken: async () => 'tok', fetchImpl });
  const png = Buffer.from([1, 2, 3, 250]);
  await store.upload({ kind: 'image', data: png, device: 'win', hash: 'h' });
  const { url, opts } = calls[0];
  assert.match(url, /upload\/drive\/v3\/files\?uploadType=multipart/);
  const boundary = opts.headers['Content-Type'].split('boundary=')[1];
  const body = opts.body;
  assert.ok(body.includes(Buffer.from('"parents":["appDataFolder"]')));
  assert.ok(body.includes(png));
  assert.ok(body.toString('latin1').endsWith(`--${boundary}--`));
});

test('delete ignores 404 (the other machine already trimmed it)', async () => {
  const { fetchImpl } = recorder([{ status: 404 }]);
  const store = new DriveStore({ getToken: async () => 'tok', fetchImpl });
  await store.remove('gone');
});

test('preview stays under the appProperties byte limit', () => {
  const s = truncateBytes('가'.repeat(200), 100);
  assert.ok(Buffer.byteLength(s) <= 100);
});
