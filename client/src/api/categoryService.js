import api from './axios.js'

export async function listCategories() {
  const { data } = await api.get('/categories')
  return data.categories
}
