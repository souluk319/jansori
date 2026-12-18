'use strict';
// In-memory stand-in for DriveStore, shared by several "machines".
class FakeCloud {
  constructor() { this.files = []; this.n = 0; this.t = 0; }
  storeFor() {
    const cloud = this;
    return {
      async list(limit) { return [...cloud.files].sort((a, b) => b.createdTime.localeCompare(a.createdTime)).slice(0, limit); },
      async upload({ kind, data, device, hash, preview }) {
        const id = `f${++cloud.n}`;
        const createdTime = new Date(Date.UTC(2026, 0, 1, 0, 0, ++cloud.t)).toISOString();
        cloud.files.push({ id, createdTime, kind, device, hash, preview, data });
        return { id, createdTime };
      },
      async download(f) { return cloud.files.find((x) => x.id === f.id).data; },
      async remove(id) { cloud.files = cloud.files.filter((x) => x.id !== id); },
    };
  }
}
module.exports = { FakeCloud };
