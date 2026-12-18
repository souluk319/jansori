'use strict';
// Platform-free sync logic. The Electron side feeds local clipboard reads into onLocal()
// and calls poll() on a timer; this module decides what to upload, apply and delete.
const { EventEmitter } = require('node:events');
const { clipHash } = require('./hash');

// Formats that password managers set to say "don't record this copy".
const CONCEALED_FORMATS = [
  'org.nspasteboard.ConcealedType', // macOS convention (nspasteboard.org)
  'org.nspasteboard.TransientType',
  'ExcludeClipboardContentFromMonitorProcessing', // Windows
  'CanIncludeInClipboardHistory',
];

class SyncEngine extends EventEmitter {
  /**
   * store: DriveStore-like { list, upload, download, remove }
   * applyLocal(clip): writes a remote clip to this machine's clipboard; may return its content key
   */
  constructor({ store, deviceId, applyLocal, keep = 5, autoApply = true, maxImageBytes = 10 * 1024 * 1024 }) {
    super();
    Object.assign(this, { store, deviceId, applyLocal, autoApply, maxImageBytes });
    this.keep = clampKeep(keep);
    this.paused = false;
    this.lastLocalHash = null; // last thing seen on this clipboard
    this.lastAppliedHash = null; // last remote clip written to this clipboard
    this.seen = new Set(); // remote file ids already handled
    this.started = false;
    this.recent = [];
  }

  setKeep(n) { this.keep = clampKeep(n); }

  /** clip: { kind: 'text'|'image', data: string|Buffer, formats?: string[], hash?: string }
   *  hash: optional content key from the caller (the app hashes image pixels, not PNG bytes,
   *  because the same picture re-encodes to different PNG bytes on each machine). */
  async onLocal(clip) {
    if (!clip || clip.data == null) return 'empty';
    if (clip.kind === 'text' && clip.data === '') return 'empty';
    if (clip.kind === 'image' && clip.data.length === 0) return 'empty';
    const hash = clip.hash || clipHash(clip.kind, clip.data);
    if (hash === this.lastLocalHash) return 'unchanged';
    this.lastLocalHash = hash;
    if (this.paused) return 'paused';
    if ((clip.formats || []).some((f) => CONCEALED_FORMATS.includes(f))) return 'concealed';
    if (hash === this.lastAppliedHash) return 'from-remote';
    if (clip.kind === 'image' && clip.data.length > this.maxImageBytes) {
      this.emit('notice', 'image too large to share');
      return 'too-large';
    }
    const preview = clip.kind === 'text' ? clip.data : '';
    const up = await this.store.upload({ kind: clip.kind, data: clip.data, device: this.deviceId, hash, preview });
    if (up?.id) this.seen.add(up.id);
    await this.trim();
    return 'uploaded';
  }

  /** Check the cloud for new clips from other machines. */
  async poll() {
    const files = await this.store.list(Math.max(this.keep + 5, 10));
    this.recent = files.slice(0, this.keep);
    this.emit('recent', this.recent);
    if (!this.started) {
      // First look after start: remember what is there, don't overwrite the clipboard.
      files.forEach((f) => this.seen.add(f.id));
      this.started = true;
      return 'baseline';
    }
    const newest = files[0];
    const isNew = newest && !this.seen.has(newest.id);
    files.forEach((f) => this.seen.add(f.id));
    if (!isNew || this.paused) return 'none';
    if (newest.device === this.deviceId || newest.hash === this.lastLocalHash) return 'none';
    if (!this.autoApply) { this.emit('incoming', newest); return 'held'; }
    await this.apply(newest);
    return 'applied';
  }

  /** Write one cloud clip to this clipboard (auto-apply, or a click in the window). */
  async apply(file) {
    const data = await this.store.download(file);
    // applyLocal may return the key of what the clipboard now holds (after re-encoding).
    const localKey = await this.applyLocal({ kind: file.kind, data });
    const hash = localKey || file.hash || clipHash(file.kind, data);
    this.lastAppliedHash = hash;
    this.lastLocalHash = hash;
  }

  /** Keep only the newest `keep` clips in the cloud. */
  async trim() {
    const files = await this.store.list(this.keep + 20);
    for (const f of files.slice(this.keep)) await this.store.remove(f.id);
  }
}

function clampKeep(n) {
  const v = Math.round(Number(n) || 5);
  return Math.min(10, Math.max(1, v));
}

module.exports = { SyncEngine, CONCEALED_FORMATS, clampKeep };
