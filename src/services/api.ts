import axios from 'axios'
import { recordForegroundApiActivity } from './idleSession'

declare module 'axios' {
  interface AxiosRequestConfig {
    idleActivity?: boolean
  }
}

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ??
  import.meta.env.API_BASE_URL ??
  import.meta.env.REACT_APP_API_BASE_URL ??
  'http://127.0.0.1:8000'

export const api = axios.create({
  baseURL: API_BASE_URL.replace(/\/$/, ''),
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  if (config.idleActivity !== false) recordForegroundApiActivity()
  const access = localStorage.getItem('access_token')
  if (access) config.headers.Authorization = `Bearer ${access}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config
    if (error.response?.status === 401 && original && !original._retry) {
      original._retry = true
      const refresh = localStorage.getItem('refresh_token')
      if (refresh) {
        try {
          const response = await axios.post(
            `${API_BASE_URL.replace(/\/$/, '')}/api/auth/refresh/`,
            { refresh },
          )
          localStorage.setItem('access_token', response.data.access)
          if (response.data.refresh) {
            localStorage.setItem('refresh_token', response.data.refresh)
          }
          original.headers.Authorization = `Bearer ${response.data.access}`
          return api(original)
        } catch {
          localStorage.removeItem('access_token')
          localStorage.removeItem('refresh_token')
          localStorage.removeItem('current_user')
          window.location.href = '/login'
        }
      }
    }
    return Promise.reject(error)
  },
)
