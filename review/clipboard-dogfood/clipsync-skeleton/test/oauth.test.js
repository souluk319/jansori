'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createPkce } = require('../src/core/pkce');
const { buildAuthUrl, startLoopback, signIn, TokenManager, SCOPES, emailFromIdToken } = require('../src/core/oauth');

test('PKCE challenge is S256 of the verifier', () => {
  const p = createPkce();
  assert.ok(p.verifier.length >= 43 && p.verifier.length <= 128);
  assert.equal(p.challenge, crypto.createHash('sha256').update(p.verifier).digest('base64url'));
});

test('auth URL asks only for openid, email, drive.appdata, with PKCE and loopback', () => {
  const u = new URL(buildAuthUrl({ clientId: 'cid', redirectUri: 'http://127.0.0.1:5555', codeChallenge: 'ch', state: 'st' }));
  assert.equal(u.origin + u.pathname, 'https://accounts.google.com/o/oauth2/v2/auth');
  assert.deepEqual(u.searchParams.get('scope').split(' '), SCOPES);
  assert.equal(u.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(u.searchParams.get('redirect_uri'), 'http://127.0.0.1:5555');
  assert.equal(u.searchParams.get('access_type'), 'offline');
});

test('full sign-in over a real loopback server, token exchange faked', async () => {
  let sentBody;
  const fakeFetch = async (url, opts) => {
    sentBody = new URLSearchParams(opts.body);
    const idToken = `x.${Buffer.from(JSON.stringify({ email: 'me@example.com' })).toString('base64url')}.y`;
    return { ok: true, json: async () => ({ access_token: 'at', refresh_token: 'rt', expires_in: 3600, id_token: idToken }) };
  };
  const session = await signIn({
    clientId: 'cid', clientSecret: 'cs', fetchImpl: fakeFetch,
    openBrowser: async (authUrl) => {
      // Play the browser: Google redirects back to the loopback with code + state.
      const u = new URL(authUrl);
      const back = `${u.searchParams.get('redirect_uri')}/?code=abc&state=${u.searchParams.get('state')}`;
      setImmediate(() => fetch(back).then((r) => r.text()));
    },
  });
  assert.equal(session.refreshToken, 'rt');
  assert.equal(session.email, 'me@example.com');
  assert.equal(sentBody.get('code'), 'abc');
  assert.equal(sentBody.get('grant_type'), 'authorization_code');
  assert.ok(sentBody.get('code_verifier').length >= 43);
});

test('loopback rejects a wrong state', async () => {
  const { redirectUri, waitForCode } = await startLoopback({ expectedState: 'good' });
  const r = await fetch(`${redirectUri}/?code=abc&state=evil`);
  assert.equal(r.status, 400);
  await assert.rejects(waitForCode(), /state mismatch/);
});

test('expired refresh token signs the user out', async () => {
  let signedOut = false;
  const tm = new TokenManager({
    clientId: 'cid', session: { refreshToken: 'rt', accessToken: null, expiresAt: 0 },
    onSignedOut: () => { signedOut = true; },
    fetchImpl: async () => ({ ok: false, status: 400, json: async () => ({ error: 'invalid_grant' }) }),
  });
  await assert.rejects(tm.getAccessToken(), /invalid_grant/);
  assert.equal(signedOut, true);
});

test('access token is reused until near expiry, then refreshed', async () => {
  let calls = 0; let now = 1_000_000;
  const tm = new TokenManager({
    clientId: 'cid', now: () => now, session: { refreshToken: 'rt', accessToken: 'a1', expiresAt: now + 3_600_000 },
    fetchImpl: async () => { calls++; return { ok: true, json: async () => ({ access_token: 'a2', expires_in: 3600 }) }; },
  });
  assert.equal(await tm.getAccessToken(), 'a1');
  now += 3_590_000;
  assert.equal(await tm.getAccessToken(), 'a2');
  assert.equal(calls, 1);
});

test('email from id token, bad token gives null', () => {
  assert.equal(emailFromIdToken('garbage'), null);
});
