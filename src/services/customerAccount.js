const apiBaseUrl = String(
  import.meta.env?.VITE_API_BASE_URL || (import.meta.env?.DEV ? 'http://localhost:4000/api/v1' : '/api/v1')
).replace(/\/+$/, '');

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...options,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...options.headers }
    });
  } catch {
    throw new Error('Unable to connect to your account. Please try again.');
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error('The account service returned an invalid response.');
  }

  if (!response.ok) {
    throw new Error(
      typeof payload?.error?.message === 'string'
        ? payload.error.message
        : 'Your account request could not be completed.'
    );
  }
  if (!payload?.data || typeof payload.data !== 'object') {
    throw new Error('The account service returned an invalid response.');
  }
  return payload.data;
}

export function getCustomerSession() {
  return request('/customer/session');
}

export function registerCustomer(email, password, order) {
  return request('/customer/register', {
    method: 'POST',
    ...(order ? { headers: { 'X-Order-Access-Token': order.accessToken } } : {}),
    body: JSON.stringify({ email, password, ...(order ? { orderNumber: order.orderNumber } : {}) })
  });
}

export function loginCustomer(email, password, rememberMe = true) {
  return request('/customer/login', {
    method: 'POST',
    body: JSON.stringify({ email, password, rememberMe })
  });
}

export function requestCustomerPasswordReset(email) {
  return request('/customer/password-reset/request', { method: 'POST', body: JSON.stringify({ email }) });
}

export function completeCustomerPasswordReset(token, password) {
  return request('/customer/password-reset/complete', { method: 'POST', body: JSON.stringify({ token, password }) });
}

export function logoutCustomer() {
  return request('/customer/logout', { method: 'POST' });
}

export function listCustomerOrders() {
  return request('/customer/orders');
}

export function getCustomerOrder(orderNumber) {
  return request(`/customer/orders/${encodeURIComponent(orderNumber)}`);
}
