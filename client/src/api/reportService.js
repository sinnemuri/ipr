import api from './axios.js'

export async function listReports(params = {}, options = {}) {
  const { data } = await api.get('/reports', { ...options, params })
  return data
}

export async function resolveReport(id, changes) {
  const { data } = await api.patch(`/reports/${id}`, changes)
  return data.report
}
