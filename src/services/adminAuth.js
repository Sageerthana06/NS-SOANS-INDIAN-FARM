const apiBaseUrl = String(
  import.meta.env?.VITE_API_BASE_URL || '/api/v1'
).replace(/\/+$/, '');

export async function loginAdmin({ email, password }) {
  let response;
  try {
    response = await fetch(`${apiBaseUrl}/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email, password })
    });
  } catch {
    throw new Error('Unable to connect to the admin service. Please try again.');
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error('The admin service returned an invalid response. Please try again.');
  }

  if (!response.ok) {
    const message = typeof payload?.error?.message === 'string'
      ? payload.error.message
      : 'Unable to sign in. Check your details and try again.';
    throw new Error(message);
  }

  if (payload?.data?.authenticated !== true) {
    throw new Error('The admin service returned an invalid authentication response.');
  }

  return payload.data;
}

export async function getAdminSession() {
  let response;
  try {
    response = await fetch(`${apiBaseUrl}/admin/session`, {
      method: 'GET',
      credentials: 'include'
    });
  } catch {
    throw new Error('Unable to verify the admin session. Please try again.');
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error('The admin service returned an invalid session response.');
  }

  if (!response.ok || typeof payload?.data?.authenticated !== 'boolean') {
    throw new Error('The admin service could not verify the current session.');
  }

  return payload.data.authenticated;
}

export async function logoutAdmin() {
  let response;
  try {
    response = await fetch(`${apiBaseUrl}/admin/logout`, {
      method: 'POST',
      credentials: 'include'
    });
  } catch {
    throw new Error('Unable to connect to the admin service. Please try again.');
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error('The admin service returned an invalid logout response.');
  }

  if (!response.ok || payload?.data?.authenticated !== false) {
    throw new Error('The admin service could not end the current session.');
  }
}
