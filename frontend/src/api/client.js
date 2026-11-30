const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

let authToken = localStorage.getItem('marginalia_token') || null;

export function setAuthToken(token) {
  authToken = token;
  if (token) {
    localStorage.setItem('marginalia_token', token);
  } else {
    localStorage.removeItem('marginalia_token');
  }
}

export function getAuthToken() {
  return authToken;
}

export async function apiRequest(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}
