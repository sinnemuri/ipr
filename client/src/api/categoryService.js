import api from './axios.js'

export async function listCategories() {
  const { data } = await api.get('/categories')
  return data.categories
}

export async function createCategory(category) {
  const { data } = await api.post('/categories', category)
  return data.category
}

export async function updateCategory(id, changes) {
  const { data } = await api.patch(`/categories/${id}`, changes)
  return data.category
}

export async function deleteCategory(id) {
  await api.delete(`/categories/${id}`)
}
