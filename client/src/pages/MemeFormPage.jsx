import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { listCategories } from '../api/categoryService.js'
import { createMeme, getMeme, updateMeme } from '../api/memeService.js'
import Loader from '../components/Loader.jsx'
import { ErrorBanner } from '../components/StatusBlocks.jsx'
import useAuth from '../hooks/useAuth.js'

const DRAFT_KEY = 'memehub.memeDraft'
const EMPTY_FORM = { title: '', imageUrl: '', description: '', categoryId: '' }

function getDraft() {
  try {
    const stored = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null')
    return stored && typeof stored === 'object' ? { ...EMPTY_FORM, ...stored } : EMPTY_FORM
  } catch {
    localStorage.removeItem(DRAFT_KEY)
    return EMPTY_FORM
  }
}

function getErrorMessage(error) {
  const details = error.response?.data?.details
  if (Array.isArray(details) && details.length) return details.join('. ')
  return error.response?.data?.error || 'Не удалось сохранить мем.'
}

export default function MemeFormPage() {
  const { id } = useParams()
  const editing = Boolean(id)
  const { user } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState(() => editing ? EMPTY_FORM : getDraft())
  const [categories, setCategories] = useState([])
  const [status, setStatus] = useState(editing ? 'loading' : 'ready')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [meme, setMeme] = useState(null)

  const categoryOptions = useMemo(
    () => categories.map(({ id: categoryId, name }) => ({ id: String(categoryId), name })),
    [categories]
  )

  useEffect(() => {
    let active = true
    listCategories()
      .then((result) => {
        if (!active) return
        setCategories(result)
        if (!editing) {
          setForm((current) => current.categoryId
            ? current
            : { ...current, categoryId: result[0] ? String(result[0].id) : '' })
        }
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError))
      })

    if (editing) {
      getMeme(id)
        .then(({ meme: currentMeme }) => {
          if (!active) return
          const canEdit = Number(currentMeme.authorId) === Number(user.id) || user.role === 'admin'
          if (!canEdit) {
            setError('Редактировать этот мем может только его автор или администратор.')
            setStatus('forbidden')
            return
          }
          setMeme(currentMeme)
          setIsAdmin(user.role === 'admin')
          setForm({
            title: currentMeme.title,
            imageUrl: currentMeme.imageUrl,
            description: currentMeme.description || '',
            categoryId: String(currentMeme.categoryId),
            status: currentMeme.status,
          })
          setStatus('ready')
        })
        .catch((requestError) => {
          if (!active) return
          setError(getErrorMessage(requestError))
          setStatus('error')
        })
    }

    return () => {
      active = false
    }
  }, [editing, id, user])

  useEffect(() => {
    if (!editing) localStorage.setItem(DRAFT_KEY, JSON.stringify(form))
  }, [editing, form])

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const payload = {
      title: form.title.trim(),
      imageUrl: form.imageUrl.trim(),
      description: form.description.trim(),
      categoryId: Number(form.categoryId),
    }
    if (editing && isAdmin) payload.status = form.status

    try {
      if (editing) {
        await updateMeme(id, payload)
        navigate(`/memes/${id}`, { replace: true, state: { notice: 'Изменения сохранены.' } })
      } else {
        const createdMeme = await createMeme(payload)
        localStorage.removeItem(DRAFT_KEY)
        navigate(`/memes/${createdMeme.id}`, { replace: true, state: { notice: 'Мем опубликован.' } })
      }
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  if (status === 'loading') return <Loader label="Загружаем мем для редактирования..." />

  return (
    <main className="content-page">
      <Link className="back-link" to={editing && meme ? `/memes/${meme.id}` : '/'}>← Назад</Link>
      <section className="form-page">
        <div className="form-page-heading">
          <span className="eyebrow">{editing ? 'ОБНОВЛЕНИЕ ПУБЛИКАЦИИ' : 'НОВАЯ ПУБЛИКАЦИЯ'}</span>
          <h1>{editing ? 'Редактировать мем' : 'Поделиться мемом'}</h1>
          <p>{editing ? 'Измените данные публикации и сохраните.' : 'Заполните информацию, чтобы добавить мем в ленту.'}</p>
        </div>
        <ErrorBanner message={error} />
        {status !== 'forbidden' && status !== 'error' && (
          <form className="meme-form meme-form-page" onSubmit={handleSubmit}>
            <label>
              Название
              <input
                name="title"
                required
                minLength={2}
                maxLength={120}
                value={form.title}
                onChange={updateField}
              />
            </label>
            <label>
              Ссылка на изображение
              <input
                name="imageUrl"
                type="url"
                required
                maxLength={500}
                placeholder="https://example.com/meme.jpg"
                value={form.imageUrl}
                onChange={updateField}
              />
            </label>
            <label>
              Категория
              <select name="categoryId" required value={form.categoryId} onChange={updateField}>
                <option value="" disabled>Выберите категорию</option>
                {categoryOptions.map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
            </label>
            <label>
              Описание
              <textarea
                name="description"
                maxLength={500}
                rows={4}
                value={form.description}
                onChange={updateField}
              />
            </label>
            {editing && isAdmin && (
              <label>
                Статус публикации
                <select name="status" value={form.status} onChange={updateField}>
                  <option value="published">Опубликован</option>
                  <option value="hidden">Скрыт</option>
                </select>
              </label>
            )}
            <button className="button button-primary" disabled={busy || categories.length === 0} type="submit">
              {busy ? 'Сохраняем...' : editing ? 'Сохранить изменения' : 'Опубликовать мем'}
            </button>
          </form>
        )}
      </section>
    </main>
  )
}
