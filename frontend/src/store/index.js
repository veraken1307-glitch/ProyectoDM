import { create } from 'zustand'
import { authAPI, filesAPI, usersAPI } from '../services/api'
import { applyUserAppearance } from '../utils/theme'

// ── Auth Store ────────────────────────────────────────────────
export const useAuthStore = create((set, get) => ({
  user: null,
  loading: false,
  error: null,

  init: async () => {
    const token = localStorage.getItem('access_token')
    if (!token) return
    try {
      const { data } = await authAPI.me()
      applyUserAppearance(data)
      set({ user: data })
    } catch {
      localStorage.clear()
    }
  },

  login: async (username, password) => {
    set({ loading: true, error: null })
    try {
      const { data } = await authAPI.login({ username, password })
      localStorage.setItem('access_token', data.access_token)
      localStorage.setItem('refresh_token', data.refresh_token)
      const me = await authAPI.me()
      applyUserAppearance(me.data)
      set({ user: me.data, loading: false })
      return true
    } catch (e) {
      set({ error: e.response?.data?.detail || 'Error al iniciar sesión', loading: false })
      return false
    }
  },

  register: async (formData) => {
    set({ loading: true, error: null })
    try {
      const { data } = await authAPI.register(formData)
      set({ loading: false })
      return data?.verified ? 'verified' : true
    } catch (e) {
      const detail = e.response?.data?.detail
      const msg = Array.isArray(detail)
        ? detail[0]?.msg || 'Error al registrarse'
        : (detail || 'Error al registrarse')
      set({ error: msg, loading: false })
      return false
    }
  },

  verifyEmail: async (email, code) => {
    set({ loading: true, error: null })
    try {
      await authAPI.verifyEmail({ email, code })
      set({ loading: false })
      return true
    } catch (e) {
      set({ error: e.response?.data?.detail || 'Código inválido', loading: false })
      return false
    }
  },

  logout: () => {
    localStorage.clear()
    applyUserAppearance(null)
    set({ user: null })
  },

  updateUser: (data) => set((s) => ({ user: { ...s.user, ...data } })),
}))

// ── Files Store ───────────────────────────────────────────────
export const useFilesStore = create((set, get) => ({
  files: [],
  quickFiles: [],
  storage: null,
  loading: false,
  category: null,
  search: '',

  fetchFiles: async (category = null, search = '') => {
    set({ loading: true, category, search })
    try {
      const params = {}
      if (category) params.category = category
      if (search) params.search = search
      const { data } = await filesAPI.list(params)
      set({ files: data.items, loading: false })
    } catch {
      set({ loading: false })
    }
  },

  fetchQuick: async () => {
    try {
      const { data } = await filesAPI.getQuick()
      set({ quickFiles: data })
    } catch {}
  },

  fetchStorage: async () => {
    try {
      const { data } = await usersAPI.getStorage()
      set({ storage: data })
    } catch {}
  },

  uploadFile: async (file, category) => {
    const form = new FormData()
    form.append('file', file)
    if (category) form.append('category', category)
    const { data } = await filesAPI.upload(form)
    set((s) => ({ files: [data, ...s.files] }))
    return data
  },

  deleteFile: async (id) => {
    await filesAPI.delete(id)
    set((s) => ({ files: s.files.filter((f) => f.id !== id) }))
  },

  renameFile: async (id, newName) => {
    const { data } = await filesAPI.rename(id, newName)
    set((s) => ({
      files: s.files.map((f) => (f.id === id ? data : f)),
      quickFiles: s.quickFiles.map((q) => (q.file?.id === id ? { ...q, file: data } : q)),
    }))
    return data
  },

  batchAction: async (fileIds, action) => {
    await filesAPI.batchAction(fileIds, action)
    if (action === 'delete') {
      const setIds = new Set(fileIds)
      set((s) => ({ files: s.files.filter((f) => !setIds.has(f.id)) }))
    }
    await get().fetchQuick()
    await get().fetchStorage()
  },

  toggleQuick: async (id) => {
    await filesAPI.toggleQuick(id)
    await get().fetchQuick()
  },

  createNote: async (title, content) => {
    const { data } = await filesAPI.createNote({ title, content })
    set((s) => ({ files: [data, ...s.files] }))
    return data
  },

  updateNote: async (id, title, content) => {
    const { data } = await filesAPI.updateNote(id, { title, content })
    set((s) => ({ files: s.files.map((f) => (f.id === id ? data : f)) }))
    return data
  },
}))
