import { api, unwrap } from './api.js';

export const adminService = {
  async getMetrics() {
    return unwrap(await api.get('/admin/metrics'));
  },
  async listUsers(params = {}) {
    return unwrap(await api.get('/admin/users', { params }));
  },
  async setUserActive(id, isActive) {
    return unwrap(await api.patch(`/admin/users/${id}`, { isActive }));
  },
  async setUserRole(id, role) {
    return unwrap(await api.patch(`/admin/users/${id}`, { role }));
  },
  async listModeration(params = {}) {
    return unwrap(await api.get('/admin/moderation', { params }));
  },
  async moderateQuiz(id, status, reason = '') {
    return unwrap(await api.patch(`/admin/quizzes/${id}/moderation`, { status, reason }));
  }
};
