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
    throw new Error('Unable to connect to the admin order service. Please try again.');
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error('The admin order service returned an invalid response.');
  }

  if (!response.ok) {
    throw new Error(
      typeof payload?.error?.message === 'string'
        ? payload.error.message
        : 'The admin order request could not be completed.'
    );
  }
  if (!payload?.data) throw new Error('The admin order service returned an invalid response.');
  return payload.data;
}

export function listAdminOrders(filters = {}) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value) query.set(key, value);
  });
  const suffix = query.toString();
  return request(`/admin/orders${suffix ? `?${suffix}` : ''}`);
}

export function getAdminOrderStats() {
  return request('/admin/orders/stats');
}

export function getAdminOrder(orderNumber) {
  return request(`/admin/orders/${encodeURIComponent(orderNumber)}`);
}

export function updateAdminOrderStatus(orderNumber, status, note) {
  return request(`/admin/orders/${encodeURIComponent(orderNumber)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status, ...(note ? { note } : {}) })
  });
}

export function updateAdminPaymentStatus(orderNumber, paymentStatus, note) {
  return request(`/admin/orders/${encodeURIComponent(orderNumber)}/payment`, {
    method: 'PATCH',
    body: JSON.stringify({ paymentStatus, ...(note ? { note } : {}) })
  });
}

export function updateAdminOrderNote(orderNumber, note) {
  return request(`/admin/orders/${encodeURIComponent(orderNumber)}/note`, {
    method: 'PATCH',
    body: JSON.stringify({ note })
  });
}

export function updateAdminOrderTracking(orderNumber, tracking) {
  return request(`/admin/orders/${encodeURIComponent(orderNumber)}/tracking`, {
    method: 'PATCH',
    body: JSON.stringify(tracking)
  });
}
