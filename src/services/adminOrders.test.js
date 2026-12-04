import assert from 'node:assert/strict';
import test from 'node:test';
import { getAdminOrderStats } from './adminOrders.js';

const originalFetch = globalThis.fetch;

test.afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('loads order statistics from the authenticated backend endpoint', async () => {
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return { ok: true, json: async () => ({ data: { totalOrders: 0, pendingOrders: 0 } }) };
  };

  const result = await getAdminOrderStats();
  assert.ok(request.url.endsWith('/api/v1/admin/orders/stats'));
  assert.equal(request.options.credentials, 'include');
  assert.deepEqual(result, { totalOrders: 0, pendingOrders: 0 });
});
