import assert from 'node:assert/strict';
import test from 'node:test';
import { createOrder, getOrder, getOrderTracking, rememberOrderAccess } from './orders.js';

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
  assert.equal(requestOptions.options.credentials, 'include');
  assert.ok(requestOptions.url.endsWith('/api/v1/orders'));
  assert.deepEqual(JSON.parse(requestOptions.options.body), { paymentMethod: 'COD', items: [] });
  assert.equal(result.orderNumber, 'NSF-20261201-ABCDEF0123456789');
});

test('loads an order with its private access token', async () => {
  let requestUrl;
  let requestOptions;
  globalThis.fetch = async (url, options) => {
    requestUrl = url;
    requestOptions = options;
    return { ok: true, json: async () => ({ data: { orderNumber: 'NSF-20261201-ABCDEF0123456789' } }) };
  };

  await getOrder('NSF-20261201-ABCDEF0123456789', 'private-order-access-token');
  assert.ok(requestUrl.endsWith('/orders/NSF-20261201-ABCDEF0123456789'));
  assert.equal(requestOptions.headers['X-Order-Access-Token'], 'private-order-access-token');
});

test('uses the shareable credential only for tracking and preserves existing private order access', async () => {
  const orderNumber = 'NSF-20261201-ABCDEF0123456789';
  rememberOrderAccess(orderNumber, 'private-order-access-token');
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url, headers: options.headers });
    return { ok: true, json: async () => ({ data: { orderNumber } }) };
  };

  await getOrderTracking(orderNumber, 'shareable-tracking-token');
  await getOrderTracking(orderNumber);

  assert.ok(requests[0].url.endsWith(`/orders/${orderNumber}/tracking`));
  assert.equal(requests[0].headers['X-Order-Tracking-Token'], 'shareable-tracking-token');
  assert.equal(requests[0].headers['X-Order-Access-Token'], undefined);
  assert.equal(requests[1].headers['X-Order-Access-Token'], 'private-order-access-token');
});

test('surfaces safe API errors and connection failures', async () => {
  globalThis.fetch = async () => ({ ok: false, json: async () => ({ error: { message: 'Online payments are not available.' } }) });
  await assert.rejects(createOrder({}), /Online payments are not available/);

  globalThis.fetch = async () => { throw new Error('socket details should not leak'); };
  await assert.rejects(createOrder({}), /order service is unavailable/i);
});
