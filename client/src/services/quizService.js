import { api, unwrap } from './api.js';

export const quizService = {
  async list(params = {}) {
    return unwrap(await api.get('/quizzes', { params }));
  },
  async getById(id) {
    const res = await api.get(`/quizzes/${id}`);
    return { quiz: unwrap(res), etag: res.headers.etag || res.headers.ETag || null };
  },
  async create(payload) {
    const res = await api.post('/quizzes', payload);
    return { quiz: unwrap(res), etag: res.headers.etag || res.headers.ETag || null };
  },
  async update(id, payload, etag) {
    const headers = etag ? { 'If-Match': etag } : {};
    const res = await api.patch(`/quizzes/${id}`, payload, { headers });
    return { quiz: unwrap(res), etag: res.headers.etag || res.headers.ETag || null };
  },
  async remove(id) {
    return unwrap(await api.delete(`/quizzes/${id}`));
  },
  async duplicate(id, title) {
    return unwrap(await api.post(`/quizzes/${id}/duplicate`, title ? { title } : {}));
  },
  async uploadImage(file) {
    const formData = new FormData();
    formData.append('image', file);
    return unwrap(await api.post('/uploads/images', formData));
  },
  async generateAI({ topic, pdfFile, count, types, difficulty }) {
    const formData = new FormData();
    if (pdfFile) {
      formData.append('pdf', pdfFile);
    } else if (topic) {
      formData.append('topic', topic);
    }
    formData.append('count', String(count));
    formData.append('types', JSON.stringify(types));
    formData.append('difficulty', difficulty);
    return unwrap(await api.post('/ai/generate', formData, { timeout: 60000 }));
  },
  async listAIJobs(params = {}) {
    return unwrap(await api.get('/ai/jobs', { params }));
  },
  async getAIJob(jobId) {
    return unwrap(await api.get(`/ai/jobs/${jobId}`));
  },
  async regenerateAI(jobId, questionIndex, type) {
    return unwrap(await api.post(`/ai/jobs/${jobId}/regenerate`, {
      questionIndex,
      ...(type ? { type } : {})
    }, { timeout: 60000 }));
  },
  async listLibrary(params = {}) {
    return unwrap(await api.get('/library', { params }));
  },
  async getLibraryItem(id) {
    return unwrap(await api.get(`/library/${id}`));
  }
};
