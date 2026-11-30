import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { deleteMeme, getMeme, likeMeme, listMemes, unlikeMeme } from '../api/memeService.js'
import Loader from '../components/Loader.jsx'
import MemeCard from '../components/MemeCard.jsx'
import ReportMemeForm from '../components/ReportMemeForm.jsx'
import { EmptyState, ErrorBanner } from '../components/StatusBlocks.jsx'
import useAuth from '../hooks/useAuth.js'

function formatDate(value) {
  if (!value) return ''
  return new Date(value).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function getErrorMessage(error) {
  return error.response?.data?.error || 'Не удалось загрузить мем.'
}

export default function MemeDetailsPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
  const [memeData, setMemeData] = useState(null)
  const [liked, setLiked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [requestError, setRequestError] = useState({ key: '', message: '' })
  const [settledRequestKey, setSettledRequestKey] = useState('')
  const [retryVersion, setRetryVersion] = useState(0)
  const [similar, setSimilar] = useState([])
  const [similarRequestError, setSimilarRequestError] = useState({ key: '', message: '' })
  const [similarSettledKey, setSimilarSettledKey] = useState('')
  const [similarRetry, setSimilarRetry] = useState(0)
  const [reportOpen, setReportOpen] = useState(false)
  const requestKey = `${id}:${retryVersion}`
  const similarRequestKey = `${id}:${memeData?.meme.categoryId || ''}:${similarRetry}`
  const meme = memeData?.id === id ? memeData.meme : null
  const loading = settledRequestKey !== requestKey
  const error = requestError.key === requestKey ? requestError.message : ''
  const similarLoading = Boolean(meme?.categoryId) && similarSettledKey !== similarRequestKey
  const similarError = similarRequestError.key === similarRequestKey
    ? similarRequestError.message
    : ''

  const canEdit = useMemo(
    () => Boolean(user && meme && (Number(user.id) === Number(meme.authorId) || user.role === 'admin')),
    [user, meme]
  )
  const canDelete = user?.role === 'admin'

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    getMeme(id, { signal: controller.signal })
      .then((result) => {
        if (!active) return
        setMemeData({ id, meme: result.meme })
        setLiked(Boolean(result.liked))
        setRequestError({ key: requestKey, message: '' })
      })
      .catch((requestError) => {
        if (active && requestError.name !== 'CanceledError') {
          setMemeData(null)
          setRequestError({
            key: requestKey,
            message: requestError.response?.status === 404 ? 'Мем не найден.' : getErrorMessage(requestError),
          })
        }
      })
      .finally(() => {
        if (active) setSettledRequestKey(requestKey)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [id, retryVersion, requestKey])

  useEffect(() => {
    if (!meme?.categoryId) return undefined

    let active = true
    const controller = new AbortController()
    listMemes(
      { categoryId: meme.categoryId, page: 1, limit: 6, sort: 'top' },
      { signal: controller.signal }
    )
      .then(({ memes }) => {
        if (active) setSimilar(memes.filter((item) => Number(item.id) !== Number(id)).slice(0, 3))
      })
      .catch((requestError) => {
        if (active && requestError.name !== 'CanceledError') {
          setSimilarRequestError({ key: similarRequestKey, message: getErrorMessage(requestError) })
        }
      })
      .finally(() => {
        if (active) setSimilarSettledKey(similarRequestKey)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [id, meme?.categoryId, similarRetry, similarRequestKey])

  async function toggleLike() {
    if (!user) {
      navigate('/login', { state: { from: { pathname: `/memes/${id}` } } })
      return
    }
    if (busy || !meme) return

    setBusy(true)
    setRequestError({ key: requestKey, message: '' })
    try {
      const result = liked ? await unlikeMeme(id) : await likeMeme(id)
      setLiked(result.liked)
      setMemeData((current) => ({
        ...current,
        meme: { ...current.meme, likesCount: result.likesCount },
      }))
    } catch (requestError) {
      setRequestError({ key: requestKey, message: getErrorMessage(requestError) })
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Удалить мем «${meme.title}»?`)) return
    setBusy(true)
    setRequestError({ key: requestKey, message: '' })
    try {
      await deleteMeme(id)
      navigate('/', { replace: true, state: { notice: 'Мем удалён.' } })
    } catch (requestError) {
      setRequestError({ key: requestKey, message: getErrorMessage(requestError) })
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <Loader label="Загружаем мем..." />

  if (error && !meme) {
    return (
      <main className="content-page">
        <Link className="back-link" to="/">← Вернуться к ленте</Link>
        <ErrorBanner
          message={error}
          onRetry={() => setRetryVersion((version) => version + 1)}
        />
      </main>
    )
  }

  if (!meme) return null

  return (
    <main className="content-page details-page">
      <Link className="back-link" to="/">← Вернуться к ленте</Link>
      {location.state?.notice && <p className="notice" role="status">{location.state.notice}</p>}
      <ErrorBanner message={error} />

      <section className="meme-details">
        <div className="details-image-wrap">
          <img src={meme.imageUrl} alt={meme.title} />
          <span className="details-image-caption">{meme.title.toUpperCase()}</span>
        </div>
        <div className="details-content">
          <div className="details-category-row">
            <span className="category-chip">{meme.category?.name || 'Без категории'}</span>
            <time dateTime={meme.createdAt}>{formatDate(meme.createdAt)}</time>
          </div>
          <h1>{meme.title}</h1>
          <div className="details-author">
            <span className="profile-avatar profile-avatar-small">
              {(meme.author?.username || 'M').slice(0, 1).toUpperCase()}
            </span>
            <span>
              <strong>@{meme.author?.username || 'memer'}</strong>
              <small>Автор публикации</small>
            </span>
          </div>
          {meme.description && <p className="details-description">{meme.description}</p>}
          <div className="details-divider" />
          <div className="details-actions">
            <button
              className={`button like-detail-button${liked ? ' is-liked' : ''}`}
              disabled={busy}
              onClick={toggleLike}
              type="button"
              aria-pressed={liked}
            >
              <img src="/figma/heart.svg" alt="" width="17" height="17" />
              {meme.likesCount || 0} лайка
            </button>
            <div className="details-manage-actions">
              {user && Number(user.id) !== Number(meme.authorId) && (
                <button
                  className="button button-quiet"
                  onClick={() => setReportOpen((isOpen) => !isOpen)}
                  type="button"
                >
                  Пожаловаться
                </button>
              )}
              {canEdit && (
                <Link className="button button-secondary" to={`/memes/${meme.id}/edit`}>
                  <img src="/figma/edit.svg" alt="" width="15" height="15" />
                  Редактировать
                </Link>
              )}
              {canDelete && (
                <button className="button button-danger" disabled={busy} onClick={handleDelete} type="button">
                  Удалить
                </button>
              )}
            </div>
          </div>
          {reportOpen && (
            <ReportMemeForm memeId={meme.id} onClose={() => setReportOpen(false)} />
          )}
        </div>
      </section>

      <section className="related-section" aria-labelledby="related-title">
        <h2 id="related-title">Ещё в этой категории</h2>
        {similarError && (
          <ErrorBanner message={similarError} onRetry={() => setSimilarRetry((count) => count + 1)} />
        )}
        {similarLoading && <Loader label="Ищем похожие мемы..." />}
        {!similarLoading && !similarError && similar.length === 0 && (
          <EmptyState title="Похожих мемов пока нет" />
        )}
        <div className="meme-grid">
          {similar.map((item) => <MemeCard key={item.id} meme={item} />)}
        </div>
      </section>
    </main>
  )
}
