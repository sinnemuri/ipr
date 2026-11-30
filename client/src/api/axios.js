import axios from 'axios'

const TOKEN_KEY = 'memehub.accessToken'
const AUTH_PATHS_WITHOUT_REFRESH = ['/auth/login', '/auth/register', '/auth/refresh']

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const accessToken = sessionStorage.getItem(TOKEN_KEY)
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  return config
})

let refreshRequest

api.interceptors.response.use(undefined, async (error) => {
  const request = error.config
  const excludedPath = AUTH_PATHS_WITHOUT_REFRESH.some((path) => request?.url?.startsWith(path))

  if (error.response?.status !== 401 || !request || request._retry || excludedPath) {
    return Promise.reject(error)
  }

  request._retry = true
  try {
    refreshRequest ||= axios
      .post(`${api.defaults.baseURL}/auth/refresh`, {}, { withCredentials: true })
      .then(({ data }) => data.accessToken)
      .finally(() => {
        refreshRequest = null
      })

    const accessToken = await refreshRequest
    sessionStorage.setItem(TOKEN_KEY, accessToken)
    request.headers.Authorization = `Bearer ${accessToken}`
    return api(request)
  } catch (refreshError) {
    sessionStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem('memehub.user')
    window.dispatchEvent(new Event('memehub:auth-expired'))
    return Promise.reject(refreshError)
  }
})

export default api
