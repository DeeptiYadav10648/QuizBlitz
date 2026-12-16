import { api, unwrap } from './api.js';

export const gameService = {
  async launch(quizId, idempotencyKey) {
    const headers = idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {};
    return unwrap(await api.post('/games', { quizId }, { headers }));
  },
  async join(pin, nickname, avatar) {
    return unwrap(await api.post(`/games/${pin}/join`, { nickname, avatar }));
  },
  async list(params = {}) {
    return unwrap(await api.get('/games', { params }));
  },
  async getById(id) {
    return unwrap(await api.get(`/games/${id}`));
  },
  async getReport(id, params, signal) {
    return unwrap(await api.get(`/games/${id}/report`, { params, signal }));
  },
  async downloadReportCsv(id) {
    const res = await api.get(`/games/${id}/report.csv`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = `quizblitz-${id}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }
};
