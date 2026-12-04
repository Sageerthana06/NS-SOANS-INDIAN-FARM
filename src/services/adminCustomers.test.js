import assert from 'node:assert/strict';
import test from 'node:test';
import { getAdminCustomer, listAdminCustomers } from './adminCustomers.js';

const originalFetch = globalThis.fetch;
const emptyStats = {
  totalCustomers: 0,
  newCustomers: 0,
  activeCustomers: 0,
  totalCustomerOrders: 0
};

test.afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('lists backend customers with admin cookies and actual-data filters', async () => {
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return { ok: true, status: 200, json: async () => ({ data: { customers: [], stats: emptyStats } }) };
  };

  const result = await listAdminCustomers({
    search: 'Asha Rao',
    from: '2026-12-01T00:00:00.000Z',
    to: '2026-12-02T23:59:59.999Z',
    activity: 'RECENT'
  });

  assert.match(request.url, /\/api\/v1\/admin\/customers\?/);
  assert.match(request.url, /search=Asha\+Rao/);
  assert.match(request.url, /from=2026-12-01T00%3A00%3A00.000Z/);
  assert.match(request.url, /to=2026-12-02T23%3A59%3A59.999Z/);
  assert.match(request.url, /activity=RECENT/);
  assert.equal(request.options.credentials, 'include');
  assert.deepEqual(result, { customers: [], stats: emptyStats });
});

test('loads a private customer profile by its opaque backend identifier', async () => {
  let request;
  const customerId = 'a'.repeat(64);
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return { ok: true, status: 200, json: async () => ({ data: {
      id: customerId,
      email: 'customer@example.com',
      phone: '',
      firstName: '',
      lastName: '',
      address: '',
      city: '',
      state: '',
      postalCode: '',
      country: '',
      totalOrders: 0,
      totalPurchaseAmount: 0,
      firstOrderAt: '2026-12-01T00:00:00.000Z',
      lastOrderAt: null,
      orders: []
    } }) };
  };

  const result = await getAdminCustomer(customerId);
  assert.ok(request.url.endsWith(`/admin/customers/${customerId}`));
  assert.equal(request.options.credentials, 'include');
  assert.equal(result.email, 'customer@example.com');
});

test('describes an expired admin session distinctly', async () => {
  globalThis.fetch = async () => ({
    ok: false,
    status: 401,
    json: async () => ({ error: { code: 'ADMIN_AUTH_REQUIRED', message: 'An authenticated admin session is required.' } })
  });

  await assert.rejects(listAdminCustomers(), /admin session has expired/i);
});

test('describes a failed connection to the local backend', async () => {
  globalThis.fetch = async () => { throw new TypeError('fetch failed'); };

  await assert.rejects(listAdminCustomers(), /local API server is running/i);
});

test('distinguishes database errors, unavailable API responses, and malformed successful responses', async () => {
  globalThis.fetch = async () => ({
    ok: false,
    status: 503,
    json: async () => ({ error: { code: 'DATABASE_UNAVAILABLE' } })
  });
  await assert.rejects(listAdminCustomers(), /database connection failed/i);

  globalThis.fetch = async () => ({
    ok: false,
    status: 502,
    json: async () => { throw new SyntaxError('not json'); }
  });
  await assert.rejects(listAdminCustomers(), /temporarily unavailable/i);

  globalThis.fetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ data: { customers: [], stats: { totalCustomers: 0 } } })
  });
  await assert.rejects(listAdminCustomers(), /invalid response/i);
});
