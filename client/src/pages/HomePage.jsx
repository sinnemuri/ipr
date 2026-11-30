import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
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
  const location = useLocation()
  const [categories, setCategories] = useState([])
  const [memes, setMemes] = useState([])
  const [total, setTotal] = useState(0)
  const [stats, setStats] = useState(null)
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebounce(search.trim(), 450)
  const [categoryId, setCategoryId] = useState('')
  const [sort, setSort] = useState('new')
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [loadingMore, setLoadingMore] = useState(false)
  const [requestError, setRequestError] = useState({ key: '', message: '' })
  const [settledRequestKey, setSettledRequestKey] = useState('')
  const [categoryError, setCategoryError] = useState('')
  const [statsError, setStatsError] = useState('')
  const [retryVersion, setRetryVersion] = useState(0)

  const requestKey = JSON.stringify([page, debouncedSearch, categoryId, sort, retryVersion])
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
      sort,
    }, { signal: controller.signal })
      .then((result) => {
        if (!active) return
        setMemes((current) => page === 1 ? result.memes : [...current, ...result.memes])
        setPages(result.pagination.pages)
        setTotal(result.pagination.total)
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
  }, [page, debouncedSearch, categoryId, sort, retryVersion, requestKey])

  useEffect(() => {
    let active = true
    getMemeStats()
      .then((result) => {
        if (active) {
          setStats(result)
          setStatsError('')
        }
      })
      .catch((requestError) => {
        if (active) setStatsError(getErrorMessage(requestError))
      })
    return () => {
      active = false
    }
  }, [retryVersion])

  function retryCategories() {
    setCategoryError('')
    listCategories()
      .then(setCategories)
      .catch((requestError) => setCategoryError(getErrorMessage(requestError)))
  }

  function resetFilters(updateFilter) {
    updateFilter()
    setPage(1)
    setLoadingMore(false)
  }

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">ПЛАТФОРМА ДЛЯ ОБМЕНА МЕМАМИ</span>
          <h1>Делись мемами,<br />собирай <span>лайки</span></h1>
          <p>Место, где твой юмор найдёт своих. Загружай мемы, открывай новое и забирай заслуженные лайки.</p>
          <Link className="button button-primary" to="/memes/new">Загрузить мем</Link>
        </div>
        <div className="hero-sticker" aria-label="Статистика платформы">
          <span>ПРЯМО СЕЙЧАС</span>
          <strong>{stats ? stats.count : '—'}</strong>
          <span>{stats ? `МЕМА • ${stats.sum} ЛАЙКОВ` : 'СТАТИСТИКА'}</span>
        </div>
      </section>

      <section className="feed-section" aria-labelledby="feed-title">
        {location.state?.notice && <p className="notice" role="status">{location.state.notice}</p>}
        <label className="search-field">
          <img src="/figma/search.svg" alt="" width="20" height="20" />
          <input
            type="search"
            placeholder="Поиск мемов по названию или описанию..."
            value={search}
            onChange={(event) => resetFilters(() => setSearch(event.target.value))}
            aria-label="Поиск мемов"
          />
          <span className="search-shortcut" aria-hidden="true">⌘ K</span>
        </label>

        <div className="filter-toolbar">
          <div className="category-chips" aria-label="Фильтр по категориям">
            <button
              className={`category-chip${categoryId ? '' : ' is-active'}`}
              onClick={() => resetFilters(() => setCategoryId(''))}
              type="button"
            >
              Все
            </button>
            {categoryOptions.map((category) => (
              <button
                className={`category-chip${categoryId === category.id ? ' is-active' : ''}`}
                key={category.id}
                onClick={() => resetFilters(() => setCategoryId(category.id))}
                type="button"
              >
                {category.name}
              </button>
            ))}
          </div>
          <label className="sort-select">
            <span className="sr-only">Сортировка мемов</span>
            <select
              value={sort}
              onChange={(event) => resetFilters(() => setSort(event.target.value))}
            >
              <option value="new">Сначала новые</option>
              <option value="top">Сначала популярные</option>
            </select>
            <img src="/figma/chevron-down.svg" alt="" width="16" height="16" />
          </label>
        </div>

        <ErrorBanner message={categoryError} onRetry={retryCategories} />
        <ErrorBanner message={statsError} onRetry={() => setRetryVersion((version) => version + 1)} />
        <ErrorBanner message={error} onRetry={() => setRetryVersion((version) => version + 1)} />

        <div className="feed-heading">
          <div>
            <h2 id="feed-title">Свежая порция мемов</h2>
            <p className="feed-stat">{total} {total === 1 ? 'мем' : 'мемов'}</p>
          </div>
          {user && <Link className="feed-create-link" to="/memes/new">+ Создать мем</Link>}
        </div>

        {loading && memes.length === 0 && <Loader label="Загружаем мемы..." />}
        {!loading && !error && memes.length === 0 && (
          <EmptyState title="Мемы пока не найдены">
            Измените фильтры или станьте первым, кто поделится мемом.
          </EmptyState>
        )}

        <div className="meme-grid">
          {memes.map((meme) => <MemeCard key={meme.id} meme={meme} />)}
        </div>

        {loadingMore && <Loader label="Загружаем ещё мемы..." />}
        {!loading && page < pages && memes.length > 0 && (
          <button
            className="button button-secondary load-more"
            disabled={loadingMore}
            onClick={() => {
              setLoadingMore(true)
              setPage((current) => current + 1)
            }}
            type="button"
          >
            Загрузить ещё
          </button>
        )}
      </section>
    </>
  )
}
