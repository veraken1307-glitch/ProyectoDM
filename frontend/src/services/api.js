import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true
      const refresh = localStorage.getItem('refresh_token')
      if (refresh) {
        try {
          const { data } = await axios.post(`${API_URL}/auth/refresh`, { refresh_token: refresh })
          localStorage.setItem('access_token', data.access_token)
          localStorage.setItem('refresh_token', data.refresh_token)
          original.headers.Authorization = `Bearer ${data.access_token}`
          return api(original)
        } catch {
          localStorage.clear()
          window.location.href = import.meta.env.MODE === 'desktop' ? '#/login' : '/login'
        }
      }
    }
    return Promise.reject(error)
  }
)

export const authAPI = {
  register:           (data)  => api.post('/auth/register', data),
  verifyEmail:        (data)  => api.post('/auth/verify-email', data),
  resendVerification: (email) => api.post('/auth/resend-verification', { email }),
  forgotPassword:     (email) => api.post('/auth/forgot-password', { email }),
  resetPassword:      (data)  => api.post('/auth/reset-password', data),
  login:              (data)  => api.post('/auth/login', data),
  me:                 ()      => api.get('/auth/me'),
}

export const usersAPI = {
  updateProfile:        (data)  => api.put('/users/me', data),
  changePassword:       (data)  => api.post('/users/me/password', data),
  getStorage:           ()      => api.get('/users/me/storage'),
  requestAccountAction: (action) => api.post('/users/me/request-account-action', { action }),
  confirmDisable:       (code)  => api.post('/users/me/confirm-disable', { code }),
  confirmDelete:        (code)  => api.post('/users/me/confirm-delete', { code }),
  getActivity:          (limit = 50) => api.get('/users/me/activity', { params: { limit } }),
  clearActivity:        ()      => api.delete('/users/me/activity'),
  uploadAvatar:         (file)  => {
    const form = new FormData()
    form.append('file', file)
    return api.post('/users/me/avatar', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
}

export const filesAPI = {
  list:            (params)        => api.get('/files', { params }),
  get:             (id)            => api.get(`/files/${id}`),
  upload:          (formData)      => api.post('/files/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  download:        (id)            => api.get(`/files/${id}/download`, { responseType: 'blob' }),
  delete:          (id)            => api.delete(`/files/${id}`),
  rename:          (id, newName)   => api.patch(`/files/${id}/rename`, { new_name: newName }),
  batchAction:     (fileIds, action) => api.post('/files/batch', { file_ids: fileIds, action }),
  getShares:       (fileId)        => api.get(`/files/${fileId}/shares`),
  createShare:     (fileId, data)  => api.post(`/files/${fileId}/share`, data),
  revokeShare:     (shareId)       => api.delete(`/files/shares/${shareId}`),
  createNote:      (data)          => api.post('/files/notes', data),
  updateNote:      (id, data)      => api.put(`/files/notes/${id}`, data),
  toggleQuick:     (id)            => api.post(`/files/${id}/quick`),
  getQuick:        ()              => api.get('/files/quick'),
  listTrash:       ()              => api.get('/files/trash'),
  restoreFile:     (id)            => api.post(`/files/${id}/restore`),
  deletePermanent: (id)            => api.delete(`/files/${id}/permanent`),
}

export const publicShareAPI = {
  getInfo:  (token)           => api.get(`/public/share/${token}`),
  download: (token, password) => api.post(
    `/public/share/${token}/download`,
    password ? { password } : {},
    { responseType: 'blob' },
  ),
}

export default api
