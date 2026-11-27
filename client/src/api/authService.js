import api from './axios.js'

export async function register(credentials) {
  const { data } = await api.post('/auth/register', credentials)
  return data.user
}

export async function login(credentials) {
  const { data } = await api.post('/auth/login', credentials)
  return data
}

export async function getCurrentUser() {
  const { data } = await api.get('/auth/me')
  return data.user
}

export async function refreshAccessToken() {
  const { data } = await api.post('/auth/refresh')
  return data.accessToken
}

export async function logout() {
  const { data } = await api.post('/auth/logout')
  return data
}
