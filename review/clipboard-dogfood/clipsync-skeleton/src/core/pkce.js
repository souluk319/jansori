'use strict';
const crypto = require('node:crypto');

const b64url = (buf) => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** PKCE pair with the S256 method (RFC 7636). */
function createPkce() {
  const verifier = b64url(crypto.randomBytes(48)); // 64 chars, inside the 43-128 range
  const challenge = b64url(crypto.createHash('sha256').update(verifier).digest());
  return { verifier, challenge, method: 'S256' };
}

function randomState() {
  return b64url(crypto.randomBytes(16));
}

module.exports = { createPkce, randomState, b64url };
