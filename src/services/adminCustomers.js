const apiBaseUrl = String(
  import.meta.env?.VITE_API_BASE_URL || (import.meta.env?.DEV ? 'http://localhost:4000/api/v1' : '/api/v1')
).replace(/\/+$/, '');

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasStatsShape(stats) {
  return isRecord(stats) &&
    ['totalCustomers', 'newCustomers', 'activeCustomers', 'totalCustomerOrders']
      .every((key) => Number.isFinite(stats[key]) && stats[key] >= 0);
}

function hasCustomerListShape(data) {
  return isRecord(data) &&
    Array.isArray(data.customers) &&
    hasStatsShape(data.stats) &&
    data.customers.every((customer) =>
      isRecord(customer) &&
      typeof customer.id === 'string' &&
      typeof customer.email === 'string' &&
      typeof customer.firstName === 'string' &&
      typeof customer.lastName === 'string' &&
      typeof customer.firstOrderAt === 'string' &&
      Number.isFinite(customer.totalOrders) &&
      Number.isFinite(customer.totalPurchaseAmount)
    );
}

function hasCustomerDetailsShape(data) {
  return isRecord(data) &&
    typeof data.id === 'string' &&
    typeof data.email === 'string' &&
    typeof data.phone === 'string' &&
    typeof data.firstName === 'string' &&
    typeof data.lastName === 'string' &&
    typeof data.address === 'string' &&
    typeof data.city === 'string' &&
    typeof data.state === 'string' &&
    typeof data.postalCode === 'string' &&
    typeof data.country === 'string' &&
    Number.isFinite(data.totalOrders) &&
    Number.isFinite(data.totalPurchaseAmount) &&
    typeof data.firstOrderAt === 'string' &&
    (data.lastOrderAt === null || typeof data.lastOrderAt === 'string') &&
    Array.isArray(data.orders) &&
    data.orders.every((order) =>
      isRecord(order) &&
      typeof order.orderNumber === 'string' &&
      typeof order.status === 'string' &&
      typeof order.createdAt === 'string' &&
      Number.isFinite(order.totalAmount) &&
      Array.isArray(order.items) &&
      order.items.every((item) =>
        isRecord(item) &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        typeof item.weight === 'string' &&
        Number.isFinite(item.quantity) &&
        Number.isFinite(item.unitPrice)
      )
    );
}

function errorMessage(response, payload) {
  const code = payload?.error?.code;
  if (response.status === 401 || code === 'ADMIN_AUTH_REQUIRED') {
    return 'Your admin session has expired. Sign in again to continue.';
  }
  if (code === 'DATABASE_UNAVAILABLE') {
    return 'Customer records are unavailable because the database connection failed. Please try again later.';
  }
  if (response.status >= 500) {
    return 'The customer service is temporarily unavailable. Please try again later.';
  }
  return typeof payload?.error?.message === 'string'
    ? payload.error.message
    : 'The customer request could not be completed.';
}

async function request(path, isValidData) {
  let response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' }
    });
  } catch {
    throw new Error('Unable to reach the backend. Check that the local API server is running.');
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    if (response.status === 401) {
      throw new Error(errorMessage(response));
    }
    if (response.status >= 500) {
      throw new Error(errorMessage(response));
    }
    throw new Error('The admin customer service returned an invalid response.');
  }

  if (!response.ok) {
    throw new Error(errorMessage(response, payload));
  }
  if (!isValidData(payload?.data)) {
    throw new Error('The admin customer service returned an invalid response.');
  }
  return payload.data;
}

export function listAdminCustomers(filters = {}) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value) query.set(key, value);
  });
  const suffix = query.toString();
  return request(`/admin/customers${suffix ? `?${suffix}` : ''}`, hasCustomerListShape);
}

export function getAdminCustomer(customerId) {
  return request(`/admin/customers/${encodeURIComponent(customerId)}`, hasCustomerDetailsShape);
}
