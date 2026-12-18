'use strict';
const crypto = require('node:crypto');

/** Hash of a clip's kind + bytes. Same content on two machines gives the same hash. */
function clipHash(kind, data) {
  const buf = Buffer.isBuffer(data) ? data : Buffer.from(String(data), 'utf8');
  return crypto.createHash('sha256').update(kind).update('\0').update(buf).digest('hex');
}

module.exports = { clipHash };
