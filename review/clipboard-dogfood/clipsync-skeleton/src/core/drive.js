'use strict';
// Recent clips in the user's own Google Drive "appDataFolder": hidden from the Drive UI,
// visible only to this app (same OAuth client). Scope: drive.appdata. No server of our own.
const crypto = require('node:crypto');

const API = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const FIELDS = 'files(id,name,mimeType,createdTime,size,appProperties)';

class DriveStore {
  /** getToken(): Promise<string> access token. */
  constructor({ getToken, fetchImpl = fetch }) {
    this.getToken = getToken;
    this.fetchImpl = fetchImpl;
  }

  async req(url, opts = {}) {
    const token = await this.getToken();
    const res = await this.fetchImpl(url, { ...opts, headers: { ...(opts.headers || {}), Authorization: `Bearer ${token}` } });
    if (!res.ok) {
      const e = new Error(`drive ${opts.method || 'GET'} ${res.status}`);
      e.status = res.status;
      throw e;
    }
    return res;
  }

  /** Newest first. Each: { id, createdTime, kind, device, hash, size, mimeType }. */
  async list(limit = 20) {
    const q = new URLSearchParams({ spaces: 'appDataFolder', orderBy: 'createdTime desc', pageSize: String(limit), fields: FIELDS });
    const res = await this.req(`${API}?${q}`);
    const { files = [] } = await res.json();
    return files.map((f) => ({
      id: f.id,
      createdTime: f.createdTime,
      mimeType: f.mimeType,
      size: Number(f.size || 0),
      kind: f.appProperties?.kind || (f.mimeType === 'image/png' ? 'image' : 'text'),
      device: f.appProperties?.device || '',
      hash: f.appProperties?.hash || '',
      preview: f.appProperties?.preview || '',
    }));
  }

  /** Upload one clip. data: string (text) or Buffer (PNG). */
  async upload({ kind, data, device, hash, preview = '' }) {
    const mimeType = kind === 'image' ? 'image/png' : 'text/plain; charset=utf-8';
    const meta = {
      name: `clip-${Date.now()}.${kind === 'image' ? 'png' : 'txt'}`,
      parents: ['appDataFolder'],
      mimeType: kind === 'image' ? 'image/png' : 'text/plain',
      // appProperties: key + value must stay under 124 bytes each.
      appProperties: { kind, device, hash, preview: truncateBytes(preview, 100) },
    };
    const boundary = `clipsync-${crypto.randomBytes(8).toString('hex')}`;
    const body = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n`),
      Buffer.from(`--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`),
      Buffer.isBuffer(data) ? data : Buffer.from(String(data), 'utf8'),
      Buffer.from(`\r\n--${boundary}--`),
    ]);
    const res = await this.req(`${UPLOAD}?uploadType=multipart&fields=id,createdTime`, {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    });
    return res.json();
  }

  /** Returns string for text, Buffer for image. */
  async download(file) {
    const res = await this.req(`${API}/${encodeURIComponent(file.id)}?alt=media`);
    const buf = Buffer.from(await res.arrayBuffer());
    return file.kind === 'image' ? buf : buf.toString('utf8');
  }

  async remove(id) {
    try {
      await this.req(`${API}/${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch (e) {
      if (e.status !== 404) throw e; // the other machine may have deleted it first
    }
  }
}

function truncateBytes(s, max) {
  let out = String(s).replace(/\s+/g, ' ').trim();
  while (Buffer.byteLength(out, 'utf8') > max) out = out.slice(0, -1);
  return out;
}

module.exports = { DriveStore, truncateBytes };
