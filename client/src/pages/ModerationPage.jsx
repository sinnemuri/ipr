import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from '../api/categoryService.js'
import { listMemesForModeration, updateMeme } from '../api/memeService.js'
import { EmptyState, ErrorBanner } from '../components/StatusBlocks.jsx'
import Loader from '../components/Loader.jsx'
import ModerationReportsPanel from '../components/ModerationReportsPanel.jsx'
import useDebounce from '../hooks/useDebounce.js'
import useAuth from '../hooks/useAuth.js'

const PAGE_SIZE = 12
const EMPTY_CATEGORY = { id: null, name: '', slug: '', description: '' }

function getErrorMessage(error) {
  return error.response?.data?.error || 'Не удалось выполнить запрос. Попробуйте ещё раз.'
}

export default function ModerationPage() {
  const { user } = useAuth()
  const [memes, setMemes] = useState([])
  const [total, setTotal] = useState(0)
  const [pages, setPages] = useState(1)
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('all')
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search.trim(), 450)
  const [requestError, setRequestError] = useState({ key: '', message: '' })
  const [settledKey, setSettledKey] = useState('')
  const [retryVersion, setRetryVersion] = useState(0)
  const [busyMemeId, setBusyMemeId] = useState(null)
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const requestKey = JSON.stringify([page, statusFilter, debouncedSearch, retryVersion])
  const loading = settledKey !== requestKey
  const error = requestError.key === requestKey ? requestError.message : ''

  const [categories, setCategories] = useState([])
  const [category, setCategory] = useState(EMPTY_CATEGORY)
  const [categoryError, setCategoryError] = useState('')
  const [categoryLoadError, setCategoryLoadError] = useState('')
  const [categoryNotice, setCategoryNotice] = useState('')
  const [categoryBusy, setCategoryBusy] = useState(false)
  const [categoryRetry, setCategoryRetry] = useState(0)

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    listMemesForModeration(
      {
        page,
        limit: PAGE_SIZE,
        status: statusFilter === 'all' ? undefined : statusFilter,
        search: debouncedSearch || undefined,
      },
      { signal: controller.signal }
    )
      .then((result) => {
        if (!active) return
        setMemes((current) => page === 1 ? result.memes : [...current, ...result.memes])
        setTotal(result.pagination.total)
        setPages(result.pagination.pages)
        setRequestError({ key: requestKey, message: '' })
      })
      .catch((requestError) => {
        if (active && requestError.name !== 'CanceledError') {
          setRequestError({ key: requestKey, message: getErrorMessage(requestError) })
        }
      })
      .finally(() => {
        if (active) setSettledKey(requestKey)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [page, statusFilter, debouncedSearch, retryVersion, requestKey])

  useEffect(() => {
    let active = true
    listCategories()
      .then((result) => {
        if (active) {
          setCategories(result)
          setCategoryLoadError('')
        }
      })
      .catch((requestError) => {
        if (active) setCategoryLoadError(getErrorMessage(requestError))
      })
    return () => {
      active = false
    }
  }, [categoryRetry])

  async function changeMemeStatus(meme) {
    const nextStatus = meme.status === 'published' ? 'hidden' : 'published'
    setBusyMemeId(meme.id)
    setNotice('')
    setActionError('')
    setRequestError({ key: requestKey, message: '' })
    try {
      const updatedMeme = await updateMeme(meme.id, { status: nextStatus })
      if (statusFilter !== 'all') {
        setMemes((current) => current.filter((item) => item.id !== meme.id))
        const nextTotal = Math.max(0, total - 1)
        const nextPages = Math.max(1, Math.ceil(nextTotal / PAGE_SIZE))
        setTotal(nextTotal)
        setPages(nextPages)
        if (page > nextPages) setPage(nextPages)
      } else {
        setMemes((current) => current.map((item) => item.id === meme.id ? updatedMeme : item))
      }
      setNotice(nextStatus === 'hidden' ? 'Публикация скрыта.' : 'Публикация снова доступна в ленте.')
    } catch (requestError) {
      setActionError(getErrorMessage(requestError))
    } finally {
      setBusyMemeId(null)
    }
  }

  async function saveCategory(event) {
    event.preventDefault()
    setCategoryBusy(true)
    setCategoryError('')
    setCategoryNotice('')
    try {
      const payload = {
        name: category.name.trim(),
        slug: category.slug.trim().toLowerCase(),
        description: category.description.trim(),
      }
      const saved = category.id
        ? await updateCategory(category.id, payload)
        : await createCategory(payload)
      setCategories((current) => (
        category.id
          ? current.map((item) => item.id === saved.id ? saved : item)
          : [...current, saved].sort((a, b) => a.name.localeCompare(b.name, 'ru'))
      ))
      setCategory(EMPTY_CATEGORY)
      setCategoryNotice(category.id ? 'Категория обновлена.' : 'Категория создана.')
    } catch (requestError) {
      setCategoryError(getErrorMessage(requestError))
    } finally {
      setCategoryBusy(false)
    }
  }

  async function removeCategory(item) {
    if (!window.confirm(`Удалить категорию «${item.name}»?`)) return
    setCategoryBusy(true)
    setCategoryError('')
    setCategoryNotice('')
    try {
      await deleteCategory(item.id)
      setCategories((current) => current.filter((categoryItem) => categoryItem.id !== item.id))
      if (category.id === item.id) setCategory(EMPTY_CATEGORY)
      setCategoryNotice('Категория удалена.')
    } catch (requestError) {
      setCategoryError(getErrorMessage(requestError))
    } finally {
      setCategoryBusy(false)
    }
  }

  return (
    <main className="content-page role-tools-page">
      <Link className="back-link" to="/">← Назад к ленте</Link>
      <header className="role-tools-heading">
        <div>
          <span className="eyebrow">ИНСТРУМЕНТЫ ПЛАТФОРМЫ</span>
          <h1>Модерация</h1>
          <p>Проверяйте публикации, скрывайте неподходящие материалы и управляйте категориями.</p>
        </div>
        <span className={`role-badge role-${user.role}`}>
          {user.role === 'admin' ? 'Администратор' : 'Модератор'}
        </span>
      </header>

      <section className="role-tool-panel" aria-labelledby="moderation-list-title">
        <div className="role-panel-heading">
          <div>
            <h2 id="moderation-list-title">Публикации</h2>
            <p>{total} записей · смена статуса сразу обновляет публичную ленту</p>
          </div>
          <label className="role-filter">
            <span className="sr-only">Статус публикаций</span>
            <select
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value)
                setPage(1)
                setNotice('')
              }}
            >
              <option value="all">Все статусы</option>
              <option value="published">Опубликованные</option>
              <option value="hidden">Скрытые</option>
            </select>
          </label>
        </div>
        <label className="role-search">
          <span className="sr-only">Поиск публикаций</span>
          <input
            type="search"
            placeholder="Найти по названию или описанию"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
          />
        </label>
        {notice && <p className="notice" role="status">{notice}</p>}
        <ErrorBanner message={actionError} />
        <ErrorBanner
          message={error}
          onRetry={() => setRetryVersion((version) => version + 1)}
        />
        {loading && memes.length === 0 && <Loader label="Загружаем публикации..." />}
        {!loading && !error && memes.length === 0 && (
          <EmptyState title="Публикаций не найдено">
            Измените фильтр статуса или поисковый запрос.
          </EmptyState>
        )}
        <div className="moderation-list">
          {memes.map((meme) => (
            <article className="moderation-item" key={meme.id}>
              <img src={meme.imageUrl} alt="" loading="lazy" />
              <div className="moderation-item-copy">
                <h3>{meme.title}</h3>
                <p>@{meme.author?.username || 'неизвестный автор'} · {meme.category?.name || 'Без категории'}</p>
                {meme.description && <p className="moderation-description">{meme.description}</p>}
              </div>
              <span className={`status-pill status-${meme.status}`}>
                {meme.status === 'published' ? 'Опубликован' : 'Скрыт'}
              </span>
              <div className="moderation-item-actions">
                <Link className="button button-secondary" to={`/memes/${meme.id}`}>Открыть</Link>
                <button
                  className={`button ${meme.status === 'published' ? 'button-danger' : 'button-primary'}`}
                  disabled={busyMemeId === meme.id}
                  onClick={() => changeMemeStatus(meme)}
                  type="button"
                >
                  {busyMemeId === meme.id
                    ? 'Сохраняем...'
                    : meme.status === 'published' ? 'Скрыть' : 'Опубликовать'}
                </button>
              </div>
            </article>
          ))}
        </div>
        {loading && memes.length > 0 && <Loader label="Обновляем список..." />}
        {!loading && page < pages && (
          <button className="button button-secondary load-more" onClick={() => setPage((value) => value + 1)} type="button">
            Показать ещё
          </button>
        )}
      </section>

      <ModerationReportsPanel />

      <section className="role-tool-panel category-management" aria-labelledby="categories-title">
        <div className="role-panel-heading">
          <div>
            <h2 id="categories-title">Категории</h2>
            <p>Модераторы и администраторы могут создавать и редактировать категории.</p>
          </div>
        </div>
        <ErrorBanner
          message={categoryLoadError}
          onRetry={() => setCategoryRetry((version) => version + 1)}
        />
        <ErrorBanner message={categoryError} />
        {categoryNotice && <p className="notice" role="status">{categoryNotice}</p>}
        <form className="category-editor" onSubmit={saveCategory}>
          <label>
            Название
            <input
              required
              minLength={2}
              maxLength={80}
              value={category.name}
              onChange={(event) => setCategory((current) => ({ ...current, name: event.target.value }))}
            />
          </label>
          <label>
            Slug (латиница, цифры и дефис)
            <input
              required
              minLength={2}
              maxLength={80}
              pattern="[a-z0-9-]+"
              value={category.slug}
              onChange={(event) => setCategory((current) => ({ ...current, slug: event.target.value }))}
            />
          </label>
          <label className="category-description-field">
            Описание
            <input
              maxLength={300}
              value={category.description || ''}
              onChange={(event) => setCategory((current) => ({ ...current, description: event.target.value }))}
            />
          </label>
          <div className="category-editor-actions">
            <button className="button button-primary" disabled={categoryBusy} type="submit">
              {categoryBusy ? 'Сохраняем...' : category.id ? 'Сохранить категорию' : 'Создать категорию'}
            </button>
            {category.id && (
              <button className="button button-quiet" onClick={() => setCategory(EMPTY_CATEGORY)} type="button">
                Отмена
              </button>
            )}
          </div>
        </form>
        {categories.length === 0 && !categoryError && <p className="muted-copy">Категорий пока нет.</p>}
        <ul className="category-management-list">
          {categories.map((item) => (
            <li key={item.id}>
              <span><strong>{item.name}</strong><small>/{item.slug}</small></span>
              <div>
                <button
                  className="text-button"
                  disabled={categoryBusy}
                  onClick={() => setCategory({
                    id: item.id,
                    name: item.name,
                    slug: item.slug,
                    description: item.description || '',
                  })}
                  type="button"
                >
                  Изменить
                </button>
                {user.role === 'admin' && (
                  <button
                    className="text-button category-delete"
                    disabled={categoryBusy}
                    onClick={() => removeCategory(item)}
                    type="button"
                  >
                    Удалить
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}
