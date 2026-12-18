'use strict';
// Google sign-in for a desktop app: system browser + loopback redirect + PKCE.
// Google's guide for desktop apps: loopback IP redirect is the recommended way, PKCE always,
// and a desktop client's secret is not treated as confidential.
const http = require('node:http');
const { createPkce, randomState } = require('./pkce');

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPES = ['openid', 'email', 'https://www.googleapis.com/auth/drive.appdata'];

function buildAuthUrl({ clientId, redirectUri, codeChallenge, state }) {
  const q = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: SCOPES.join(' '),
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    state,
    access_type: 'offline', // ask for a refresh token
    prompt: 'consent', // Google only returns a refresh token on consent
  });
  return `${AUTH_URL}?${q}`;
}

/** Starts a one-shot server on 127.0.0.1 at a free port. Resolves { redirectUri, waitForCode }. */
function startLoopback({ expectedState, timeoutMs = 5 * 60 * 1000 }) {
  return new Promise((resolveStart, rejectStart) => {
    let settle;
    const codePromise = new Promise((res, rej) => { settle = { res, rej }; });
    codePromise.catch(() => {}); // the caller sees the error through waitForCode()
    const server = http.createServer((req, res) => {
      const url = new URL(req.url, 'http://127.0.0.1');
      if (url.pathname !== '/') { res.writeHead(404).end(); return; }
      const code = url.searchParams.get('code');
      const state = url.searchParams.get('state');
      const err = url.searchParams.get('error');
      const ok = code && state === expectedState && !err;
      res.writeHead(ok ? 200 : 400, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(ok
        ? '<p>로그인 완료. 이 탭은 닫아도 돼요. / Signed in. You can close this tab.</p>'
        : '<p>로그인 실패. 앱에서 다시 시도해 주세요. / Sign-in failed. Try again from the app.</p>');
      finish(ok ? null : new Error(err || 'state mismatch or missing code'), code);
    });
    const timer = setTimeout(() => finish(new Error('sign-in timed out')), timeoutMs);
    function finish(error, code) {
      clearTimeout(timer);
      server.close();
      if (error) settle.rej(error); else settle.res(code);
    }
    server.on('error', rejectStart);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolveStart({ redirectUri: `http://127.0.0.1:${port}`, waitForCode: () => codePromise });
    });
  });
}

async function postForm(fetchImpl, body) {
  const res = await fetchImpl(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body).toString(),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error(`token endpoint: ${json.error || res.status}`);
    e.code = json.error || `http_${res.status}`;
    throw e;
  }
  return json;
}

function exchangeCode(fetchImpl, { clientId, clientSecret, code, codeVerifier, redirectUri }) {
  const body = { code, client_id: clientId, code_verifier: codeVerifier, redirect_uri: redirectUri, grant_type: 'authorization_code' };
  if (clientSecret) body.client_secret = clientSecret;
  return postForm(fetchImpl, body);
}

function refreshToken(fetchImpl, { clientId, clientSecret, refreshToken: rt }) {
  const body = { refresh_token: rt, client_id: clientId, grant_type: 'refresh_token' };
  if (clientSecret) body.client_secret = clientSecret;
  return postForm(fetchImpl, body);
}

/** Email from an id_token, for display only (not a security check). */
function emailFromIdToken(idToken) {
  try {
    const payload = JSON.parse(Buffer.from(idToken.split('.')[1], 'base64url').toString('utf8'));
    return payload.email || null;
  } catch { return null; }
}

/** Full interactive sign-in. openBrowser(url) opens the system browser. */
async function signIn({ clientId, clientSecret, openBrowser, fetchImpl = fetch }) {
  const pkce = createPkce();
  const state = randomState();
  const { redirectUri, waitForCode } = await startLoopback({ expectedState: state });
  await openBrowser(buildAuthUrl({ clientId, redirectUri, codeChallenge: pkce.challenge, state }));
  const code = await waitForCode();
  const tok = await exchangeCode(fetchImpl, { clientId, clientSecret, code, codeVerifier: pkce.verifier, redirectUri });
  if (!tok.refresh_token) throw new Error('no refresh token returned');
  return {
    refreshToken: tok.refresh_token,
    accessToken: tok.access_token,
    expiresAt: Date.now() + (tok.expires_in || 3600) * 1000,
    email: tok.id_token ? emailFromIdToken(tok.id_token) : null,
  };
}

/** Keeps a valid access token. onSignedOut fires when Google rejects the refresh token
 *  (revoked, or the 7-day limit while the consent screen is in Testing). */
class TokenManager {
  constructor({ clientId, clientSecret, session, fetchImpl = fetch, onSignedOut = () => {}, now = Date.now }) {
    Object.assign(this, { clientId, clientSecret, session, fetchImpl, onSignedOut, now });
  }
  async getAccessToken() {
    if (!this.session) throw new Error('not signed in');
    if (this.session.accessToken && this.session.expiresAt - 60_000 > this.now()) return this.session.accessToken;
    try {
      const tok = await refreshToken(this.fetchImpl, { clientId: this.clientId, clientSecret: this.clientSecret, refreshToken: this.session.refreshToken });
      this.session = { ...this.session, accessToken: tok.access_token, expiresAt: this.now() + (tok.expires_in || 3600) * 1000 };
      return this.session.accessToken;
    } catch (e) {
      if (e.code === 'invalid_grant') { this.session = null; this.onSignedOut(); }
      throw e;
    }
  }
}

module.exports = { SCOPES, buildAuthUrl, startLoopback, exchangeCode, refreshToken, emailFromIdToken, signIn, TokenManager };
