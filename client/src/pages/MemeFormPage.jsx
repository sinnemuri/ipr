import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { listCategories } from '../api/categoryService.js'
import { createMeme, getMeme, updateMeme } from '../api/memeService.js'
import Loader from '../components/Loader.jsx'
import MemeCard from '../components/MemeCard.jsx'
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

function hasDraftContent(form) {
  return Boolean(form.title.trim() || form.imageUrl.trim() || form.description.trim())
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
  const [categoryError, setCategoryError] = useState('')
  const [busy, setBusy] = useState(false)
  const [draftSaved, setDraftSaved] = useState(
    () => !editing && Boolean(localStorage.getItem(DRAFT_KEY))
  )
  const [meme, setMeme] = useState(null)
  const [categoryLoadKey, setCategoryLoadKey] = useState(0)
  const [memeLoadKey, setMemeLoadKey] = useState(0)

  const categoryOptions = useMemo(
    () => categories.map(({ id: categoryId, name }) => ({ id: String(categoryId), name })),
    [categories]
  )
  const previewMeme = useMemo(() => ({
    ...form,
    id: id || 'preview',
    authorId: user.id,
    author: user,
    category: categories.find((category) => String(category.id) === form.categoryId),
    likesCount: 0,
    liked: false,
  }), [form, user, categories, id])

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
        if (active) setCategoryError(getErrorMessage(requestError))
      })
    return () => {
      active = false
    }
  }, [editing, categoryLoadKey])

  useEffect(() => {
    if (!editing) return undefined

    let active = true
    const controller = new AbortController()
    getMeme(id, { signal: controller.signal })
      .then(({ meme: currentMeme }) => {
        if (!active) return
        const canEdit = Number(currentMeme.authorId) === Number(user.id) || user.role === 'admin'
        if (!canEdit) {
          setError('Редактировать этот мем может только его автор или администратор.')
          setStatus('forbidden')
          return
        }
        setMeme(currentMeme)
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
        if (!active || requestError.name === 'CanceledError') return
        setError(getErrorMessage(requestError))
        setStatus('error')
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [editing, id, user, memeLoadKey])

  useEffect(() => {
    if (editing) return
    if (hasDraftContent(form)) {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(form))
    } else {
      localStorage.removeItem(DRAFT_KEY)
    }
  }, [editing, form])

  function updateField(event) {
    const { name, value } = event.target
    const nextForm = { ...form, [name]: value }
    setForm(nextForm)
    setDraftSaved(!editing && hasDraftContent(nextForm))
    setError('')
  }

  function clearDraft() {
    localStorage.removeItem(DRAFT_KEY)
    setForm(EMPTY_FORM)
    setDraftSaved(false)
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
    if (editing && user.role === 'admin') payload.status = form.status

    try {
      if (editing) {
        await updateMeme(id, payload)
        navigate(`/memes/${id}`, { replace: true, state: { notice: 'Изменения сохранены.' } })
      } else {
        const createdMeme = await createMeme(payload)
        localStorage.removeItem(DRAFT_KEY)
        setDraftSaved(false)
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
    <main className="content-page form-content-page">
      <Link className="back-link" to={editing && meme ? `/memes/${meme.id}` : '/'}>
        ← Назад к ленте
      </Link>
      <div className="form-page-heading">
        <div>
          <span className="eyebrow">{editing ? 'РЕДАКТИРОВАНИЕ ПУБЛИКАЦИИ' : 'НОВАЯ ПУБЛИКАЦИЯ'}</span>
          <h1>{editing ? 'Редактировать мем' : 'Создать новый мем'}</h1>
        </div>
        {!editing && draftSaved && (
          <span className="draft-saved">
            <img src="/figma/saved-dot.svg" alt="" width="6" height="6" />
            Черновик сохранён
          </span>
        )}
      </div>

      <div className="form-layout">
        <section className="form-page">
          <ErrorBanner
            message={categoryError}
            onRetry={() => {
              setCategoryError('')
              setCategoryLoadKey((key) => key + 1)
            }}
          />
          <ErrorBanner
            message={error}
            onRetry={status === 'error'
              ? () => {
                  setError('')
                  setStatus('loading')
                  setMemeLoadKey((key) => key + 1)
                }
              : undefined}
          />
          {status !== 'forbidden' && status !== 'error' && (
            <form className="meme-form meme-form-page" onSubmit={handleSubmit}>
              <label>
                Название мема *
                <input
                  autoComplete="off"
                  name="title"
                  required
                  minLength={2}
                  maxLength={120}
                  placeholder="Например: Когда код заработал с первого раза"
                  value={form.title}
                  onChange={updateField}
                />
              </label>
              <label>
                Ссылка на изображение (URL) *
                <input
                  autoComplete="url"
                  name="imageUrl"
                  type="url"
                  required
                  maxLength={500}
                  placeholder="https://images.unsplash.com/..."
                  value={form.imageUrl}
                  onChange={updateField}
                />
                <small>Поддерживаются прямые ссылки на PNG, JPG, GIF и WebP</small>
              </label>
              <label>
                Категория *
                <select
                  name="categoryId"
                  required
                  value={form.categoryId}
                  onChange={updateField}
                >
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
                <span className="character-count">{form.description.length} / 500</span>
              </label>
              {editing && user.role === 'admin' && (
                <label>
                  Статус публикации
                  <select name="status" value={form.status} onChange={updateField}>
                    <option value="published">Опубликован</option>
                    <option value="hidden">Скрыт</option>
                  </select>
                </label>
              )}
              <div className="form-actions">
                <button
                  className="button button-primary"
                  disabled={busy || categories.length === 0}
                  type="submit"
                >
                  {busy ? 'Сохраняем...' : editing ? 'Сохранить изменения' : 'Опубликовать мем'}
                </button>
                {!editing && (
                  <button className="button button-quiet" onClick={clearDraft} type="button">
                    <img src="/figma/clear-draft.svg" alt="" width="17" height="17" />
                    Очистить черновик
                  </button>
                )}
              </div>
            </form>
          )}
        </section>

        <aside className="form-preview">
          <span className="eyebrow">ПРЕДПРОСМОТР КАРТОЧКИ</span>
          <MemeCard meme={previewMeme} preview />
          <div className="publish-tip">
            <strong>Совет перед публикацией</strong>
            <p>Проверьте, что картинка открывается по ссылке. Черновик сохраняется автоматически — вы не потеряете текст при обновлении страницы.</p>
          </div>
        </aside>
      </div>
    </main>
  )
}
