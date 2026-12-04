const apiBaseUrl = String(
  import.meta.env?.VITE_API_BASE_URL || (import.meta.env?.DEV ? 'http://localhost:4000/api/v1' : '/api/v1')
).replace(new RegExp('/+$'), '');

const orderAccessTokens = new Map();

export function rememberOrderAccess(orderNumber, accessToken) {
  orderAccessTokens.set(orderNumber, accessToken);
  try {
    sessionStorage.setItem(`ns_soans_order_access_${orderNumber}`, accessToken);
  } catch {
    // In-memory access still works when browser storage is disabled.
  }
}

export function readOrderAccess(orderNumber) {
  if (orderAccessTokens.has(orderNumber)) return orderAccessTokens.get(orderNumber);
  try {
    return sessionStorage.getItem(`ns_soans_order_access_${orderNumber}`);
  } catch {
    return null;
  }
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(apiBaseUrl + path, {
      ...options,
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...options.headers }
    });
  } catch {
    throw new Error('The order service is unavailable. Please try again in a moment.');
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error('The order service returned an invalid response. Please try again.');
  }

  if (!response.ok) {
    const message = typeof payload?.error?.message === 'string'
      ? payload.error.message
      : 'We could not complete your request. Please check your details and try again.';
    throw new Error(message);
  }

  if (!payload?.data || typeof payload.data !== 'object') {
    throw new Error('The order service returned an invalid response. Please try again.');
  }
  return payload.data;
}

export function createOrder(order) {
  return request('/orders', { method: 'POST', body: JSON.stringify(order) });
}

export function getOrder(orderNumber, accessToken) {
  return request('/orders/' + encodeURIComponent(orderNumber), {
    method: 'GET',
    headers: accessToken ? { 'X-Order-Access-Token': accessToken } : {}
  });
}

export function getOrderTracking(orderNumber, trackingToken) {
  const accessToken = trackingToken ? null : readOrderAccess(orderNumber);
  return request('/orders/' + encodeURIComponent(orderNumber) + '/tracking', {
    headers: {
      ...(accessToken ? { 'X-Order-Access-Token': accessToken } : {}),
      ...(trackingToken ? { 'X-Order-Tracking-Token': trackingToken } : {})
    }
  });
}
