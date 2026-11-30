import api from './axios.js'

export async function getProfile(id) {
  const { data } = await api.get(`/users/${id}`)
  return data
}

export async function updateProfile(id, changes) {
  const { data } = await api.patch(`/users/${id}`, changes)
  return data.user
}

export async function listUsers(params = {}) {
  const { data } = await api.get('/users', { params })
  return data
}

export async function updateUserRole(id, role) {
  const { data } = await api.patch(`/users/${id}/role`, { role })
  return data.user
}

export async function updateUserStatus(id, isActive, suspensionReason = '') {
  const { data } = await api.patch(`/users/${id}/status`, { isActive, suspensionReason })
  return data.user
}

export async function deleteUser(id) {
  await api.delete(`/users/${id}`)
}
