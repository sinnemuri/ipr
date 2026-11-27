import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { listCategories } from '../api/categoryService.js'
import { getMemeStats, listMemes } from '../api/memeService.js'
import MemeCard from '../components/MemeCard.jsx'
import Loader from '../components/Loader.jsx'
import { EmptyState, ErrorBanner } from '../components/StatusBlocks.jsx'
import useDebounce from '../hooks/useDebounce.js'
import useAuth from '../hooks/useAuth.js'

const PAGE_SIZE = 12

function getErrorMessage(error) {
  return error.response?.data?.error || 'Не удалось загрузить данные. Попробуйте ещё раз.'
}

export default function HomePage() {
  const { user } = useAuth()
  const [categories, setCategories] = useState([])
  const [memes, setMemes] = useState([])
  const [stats, setStats] = useState(null)
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search.trim(), 450)
  const [categoryId, setCategoryId] = useState('')
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [loadingMore, setLoadingMore] = useState(false)
  const [requestError, setRequestError] = useState({ key: '', message: '' })
  const [settledRequestKey, setSettledRequestKey] = useState('')
  const [categoryError, setCategoryError] = useState('')
  const [statsError, setStatsError] = useState('')
  const [retryVersion, setRetryVersion] = useState(0)
  const requestKey = JSON.stringify([page, debouncedSearch, categoryId, retryVersion])
  const loading = settledRequestKey !== requestKey
  const error = requestError.key === requestKey ? requestError.message : ''

  const categoryOptions = useMemo(
    () => categories.map(({ id, name }) => ({ id: String(id), name })),
    [categories]
  )

  useEffect(() => {
    let active = true
    listCategories()
      .then((result) => {
        if (active) setCategories(result)
      })
      .catch((requestError) => {
        if (active) setCategoryError(getErrorMessage(requestError))
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    const controller = new AbortController()

    listMemes({
      page,
      limit: PAGE_SIZE,
      search: debouncedSearch || undefined,
      categoryId: categoryId || undefined,
    }, { signal: controller.signal })
      .then((result) => {
        if (!active) return
        setMemes((current) => page === 1 ? result.memes : [...current, ...result.memes])
        setPages(result.pagination.pages)
        setRequestError({ key: requestKey, message: '' })
      })
      .catch((requestError) => {
        if (active && requestError.name !== 'CanceledError') {
          setRequestError({ key: requestKey, message: getErrorMessage(requestError) })
        }
      })
      .finally(() => {
        if (active) {
          setSettledRequestKey(requestKey)
          setLoadingMore(false)
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [page, debouncedSearch, categoryId, retryVersion, requestKey])

  useEffect(() => {
    let active = true
    getMemeStats()
      .then((result) => {
        if (active) setStats(result)
      })
      .catch(() => {
        if (active) {
          setStats(null)
          setStatsError('Не удалось загрузить статистику платформы.')
        }
      })
    return () => {
      active = false
    }
  }, [])

  function retry() {
    setRetryVersion((version) => version + 1)
  }

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">ЛЕНТА ХОРОШЕГО НАСТРОЕНИЯ</span>
          <h1>Мемы, которыми хочется <span>делиться.</span></h1>
          <p>Находи смешное, публикуй своё и собирай любимую коллекцию вместе с MemeHub.</p>
        </div>
        <div className="hero-sticker" aria-hidden="true">
          <span>MEME</span>
          <strong>☺</strong>
          <span>HUB</span>
        </div>
      </section>

      <section className="feed-section" aria-labelledby="feed-title">
        <div className="feed-heading">
          <div>
            <span className="eyebrow">СВЕЖЕЕ ИЗ СООБЩЕСТВА</span>
            <h1 id="feed-title">Лента мемов</h1>
            {stats && (
              <p className="feed-stat">
                {stats.count} мемов · {stats.sum} лайков
              </p>
            )}
          </div>
          {user && (
            <Link className="button button-primary" to="/memes/new">
              <span aria-hidden="true">＋</span> Добавить мем
            </Link>
          )}
        </div>

        <div className="filters">
          <label className="search-field">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              placeholder="Поиск по названию и описанию..."
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
                setLoadingMore(false)
              }}
              aria-label="Поиск мемов"
            />
          </label>
          <label className="category-filter">
            <span className="sr-only">Фильтр по категории</span>
            <select
              value={categoryId}
              onChange={(event) => {
                setCategoryId(event.target.value)
                setPage(1)
                setLoadingMore(false)
              }}
            >
              <option value="">Все категории</option>
              {categoryOptions.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </label>
        </div>

        <ErrorBanner message={categoryError} onRetry={() => {
          setCategoryError('')
          listCategories().then(setCategories).catch((requestError) => setCategoryError(getErrorMessage(requestError)))
        }} />
        {statsError && <p className="muted-status" role="status">{statsError}</p>}
        <ErrorBanner message={error} onRetry={retry} />

        {loading && memes.length === 0 && <Loader label="Загружаем мемы..." />}
        {!loading && !error && memes.length === 0 && (
          <EmptyState title="Пока мемов нет">
            Попробуйте изменить поиск или вернитесь позже.
          </EmptyState>
        )}

        <div className="meme-grid">
          {memes.map((meme) => <MemeCard key={meme.id} meme={meme} />)}
        </div>

        {loadingMore && <Loader label="Загружаем ещё мемы..." />}
        {!loading && page < pages && memes.length > 0 && (
          <button
            className="button button-secondary load-more"
            onClick={() => {
              setLoadingMore(true)
              setPage((current) => current + 1)
            }}
            type="button"
          >
            Показать ещё
          </button>
        )}
      </section>
    </>
  )
}
