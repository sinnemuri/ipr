import api from './axios.js'

export async function listMemes(params = {}, options = {}) {
  const { data } = await api.get('/memes', { ...options, params })
  return data
}

export async function listMemesForModeration(params = {}, options = {}) {
  const { data } = await api.get('/memes/moderation', { ...options, params })
  return data
}

export async function getMeme(id, options = {}) {
  const { data } = await api.get(`/memes/${id}`, options)
  return data
}

export async function getMemeStats() {
  const { data } = await api.get('/memes/stats')
  return data
}

export async function createMeme(meme) {
  const { data } = await api.post('/memes', meme)
  return data.meme
}

export async function updateMeme(id, changes) {
  const { data } = await api.put(`/memes/${id}`, changes)
  return data.meme
}

export async function deleteMeme(id) {
  const { data } = await api.delete(`/memes/${id}`)
  return data
}

export async function likeMeme(id) {
  const { data } = await api.post(`/memes/${id}/like`)
  return data
}

export async function unlikeMeme(id) {
  const { data } = await api.delete(`/memes/${id}/like`)
  return data
}

export async function reportMeme(id, report) {
  const { data } = await api.post(`/memes/${id}/reports`, report)
  return data.report
}
