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
    throw new Error('Unable to connect to the local product service. Please try again.');
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error('The product service returned an invalid response.');
  }

  if (!response.ok) {
    throw new Error(
      typeof payload?.error?.message === 'string'
        ? payload.error.message
        : 'The product request could not be completed.'
    );
  }
  if (!Object.prototype.hasOwnProperty.call(payload || {}, 'data')) {
    throw new Error('The product service returned an invalid response.');
  }
  return payload.data;
}

export function listAdminProducts(filters = {}) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value) query.set(key, value);
  });
  const suffix = query.toString();
  return request(`/admin/products${suffix ? `?${suffix}` : ''}`);
}

export function listAdminProductCategories() {
  return request('/admin/products/categories');
}

export function createAdminProduct(product) {
  return request('/admin/products', {
    method: 'POST',
    body: JSON.stringify(product)
  });
}

export function updateAdminProduct(id, product) {
  return request(`/admin/products/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(product)
  });
}

export function deleteAdminProduct(id, product) {
  return request(`/admin/products/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    body: JSON.stringify(product)
  });
}

export function renameAdminProductCategory(category, name) {
  return request(`/admin/products/categories/${encodeURIComponent(category)}`, {
    method: 'PATCH',
    body: JSON.stringify({ name })
  });
}

export function removeAdminProductCategory(category, replacement) {
  return request(`/admin/products/categories/${encodeURIComponent(category)}`, {
    method: 'DELETE',
    body: JSON.stringify({ replacement })
  });
}
