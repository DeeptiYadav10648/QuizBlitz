import { api, unwrap } from './api.js';

export const authService = {
  async register(payload) {
    return unwrap(await api.post('/auth/register', payload));
  },
  async login(payload) {
    return unwrap(await api.post('/auth/login', payload));
  },
  async logout() {
    return unwrap(await api.post('/auth/logout'));
  },
  async getCurrentUser() {
    return unwrap(await api.get('/auth/me'));
  },
  async me() {
    return unwrap(await api.get('/auth/me'));
  }
};
