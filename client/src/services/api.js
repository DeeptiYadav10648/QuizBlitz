import axios from 'axios';

const rawApiUrl = (import.meta.env.VITE_API_URL || '').trim();
export const API_BASE = (rawApiUrl || (import.meta.env.DEV ? 'http://localhost:5000' : '')).replace(/\/+$/, '');
export const TOKEN_KEY = 'qb_access_token';
export const PLAYER_SESSION_KEY = 'qb_player_session';

let unauthorizedHandler = null;

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export const api = axios.create({
  baseURL: `${API_BASE}/api/v1`,
  timeout: 45000
});

api.interceptors.request.use(config => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  response => response,
  error => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const isAuthAttempt = url.includes('/auth/login') || url.includes('/auth/register');
    if (status === 401 && !isAuthAttempt && unauthorizedHandler) {
      unauthorizedHandler();
    }
    const payload = error.response?.data?.error;
    const normalized = new Error(payload?.message || error.message || 'Request failed');
    normalized.status = status || 0;
    normalized.code = payload?.code || 'NETWORK_ERROR';
    normalized.details = payload?.details || [];
    return Promise.reject(normalized);
  }
);

export function unwrap(response) {
  return response.data?.data;
}
