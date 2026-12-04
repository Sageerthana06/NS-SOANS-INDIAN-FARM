import assert from 'node:assert/strict';
import test from 'node:test';
import { getAdminSession, loginAdmin, logoutAdmin } from './adminAuth.js';

const originalFetch = globalThis.fetch;

test.afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('posts credentials to the backend and accepts only its authenticated response', async () => {
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return {
      ok: true,
      json: async () => ({ data: { authenticated: true } })
    };
  };

  const result = await loginAdmin({ email: 'admin@example.com', password: 'a secret' });

  assert.match(request.url, /\/api\/v1\/admin\/login$/);
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.credentials, 'include');
  assert.equal(request.options.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(request.options.body), {
    email: 'admin@example.com',
    password: 'a secret'
  });
  assert.deepEqual(result, { authenticated: true });
});

test('checks the backend admin session with cookies included', async () => {
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return {
      ok: true,
      json: async () => ({ data: { authenticated: true } })
    };
  };

  assert.equal(await getAdminSession(), true);
  assert.match(request.url, /\/api\/v1\/admin\/session$/);
  assert.equal(request.options.method, 'GET');
  assert.equal(request.options.credentials, 'include');
});

test('logs out through the backend and clears the cookie-backed admin session', async () => {
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return { ok: true, json: async () => ({ data: { authenticated: false } }) };
  };

  await logoutAdmin();
  assert.match(request.url, /\/api\/v1\/admin\/logout$/);
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.credentials, 'include');
});

test('surfaces the backend invalid-credentials message', async () => {
  globalThis.fetch = async () => ({
    ok: false,
    json: async () => ({
      error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' }
    })
  });

  await assert.rejects(
    loginAdmin({ email: 'admin@example.com', password: 'wrong' }),
    /Invalid email or password/,
  );
});

test('does not treat a successful HTTP response without authentication as a login', async () => {
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({ data: { authenticated: false } })
  });

  await assert.rejects(
    loginAdmin({ email: 'admin@example.com', password: 'secret' }),
    /invalid authentication response/i,
  );
});

test('surfaces a safe connection error without exposing network details', async () => {
  globalThis.fetch = async () => {
    throw new Error('socket details should not leak');
  };

  await assert.rejects(
    loginAdmin({ email: 'admin@example.com', password: 'secret' }),
    /Unable to connect to the admin service/,
  );
});
