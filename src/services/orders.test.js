import assert from 'node:assert/strict';
import test from 'node:test';
import { createOrder, getOrder } from './orders.js';

const originalFetch = globalThis.fetch;

test.afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('POSTs checkout data to the order API and returns the saved order', async () => {
  let requestOptions;
  globalThis.fetch = async (url, options) => {
    requestOptions = { url, options };
    return { ok: true, json: async () => ({ data: { orderNumber: 'NSF-20261201-ABCDEF0123456789' } }) };
  };

  const result = await createOrder({ paymentMethod: 'COD', items: [] });
  assert.equal(requestOptions.options.method, 'POST');
  assert.ok(requestOptions.url.endsWith('/api/v1/orders'));
  assert.deepEqual(JSON.parse(requestOptions.options.body), { paymentMethod: 'COD', items: [] });
  assert.equal(result.orderNumber, 'NSF-20261201-ABCDEF0123456789');
});

test('loads an order by its backend-generated number', async () => {
  let requestUrl;
  globalThis.fetch = async (url) => {
    requestUrl = url;
    return { ok: true, json: async () => ({ data: { orderNumber: 'NSF-20261201-ABCDEF0123456789' } }) };
  };

  await getOrder('NSF-20261201-ABCDEF0123456789');
  assert.ok(requestUrl.endsWith('/orders/NSF-20261201-ABCDEF0123456789'));
});

test('surfaces safe API errors and connection failures', async () => {
  globalThis.fetch = async () => ({ ok: false, json: async () => ({ error: { message: 'Online payments are not available.' } }) });
  await assert.rejects(createOrder({}), /Online payments are not available/);

  globalThis.fetch = async () => { throw new Error('socket details should not leak'); };
  await assert.rejects(createOrder({}), /order service is unavailable/i);
});