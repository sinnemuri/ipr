import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { deleteMeme, getMeme, likeMeme, unlikeMeme } from '../api/memeService.js'
import Loader from '../components/Loader.jsx'
import { ErrorBanner } from '../components/StatusBlocks.jsx'
import useAuth from '../hooks/useAuth.js'

function getErrorMessage(error) {
  return error.response?.data?.error || 'Не удалось загрузить мем.'
}

export default function MemeDetailsPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
  const [loadedMeme, setLoadedMeme] = useState(null)
  const [liked, setLiked] = useState(false)
  const [loadedRequestKey, setLoadedRequestKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [retryVersion, setRetryVersion] = useState(0)
  const requestKey = `${id}:${retryVersion}`
  const loading = loadedRequestKey !== requestKey
  const meme = loadedMeme?.id === id ? loadedMeme.meme : null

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
        setLoadedMeme({ id, meme: result.meme })
        setLiked(Boolean(result.liked))
        setError('')
      })
      .catch((requestError) => {
        if (active && requestError.name !== 'CanceledError') {
          setError(getErrorMessage(requestError))
        }
      })
      .finally(() => {
        if (active) setLoadedRequestKey(requestKey)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [id, requestKey])

  async function toggleLike() {
    if (!user) {
      navigate('/login', { state: { from: `/memes/${id}` } })
      return
    }
    if (busy || !meme) return

    setBusy(true)
    setError('')
    try {
      const result = liked ? await unlikeMeme(id) : await likeMeme(id)
      setLiked(result.liked)
      setMeme((current) => ({ ...current, likesCount: result.likesCount }))
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Удалить мем «${meme.title}»?`)) return
    setBusy(true)
    setError('')
    try {
      await deleteMeme(id)
      navigate('/', { replace: true, state: { notice: 'Мем удалён.' } })
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <Loader label="Загружаем мем..." />

  if (error && !meme) {
    return (
      <section className="content-page">
        <ErrorBanner message={error} onRetry={() => setRetryVersion((version) => version + 1)} />
        {error.includes('не найден') && <Link className="button button-secondary" to="/">Вернуться к ленте</Link>}
      </section>
    )
  }

  if (!meme) return null

  return (
    <main className="content-page">
      <Link className="back-link" to="/">← Назад к ленте</Link>
      <ErrorBanner message={error} />
      {location.state?.notice && <p className="notice" role="status">{location.state.notice}</p>}
      <article className="meme-details">
        <div className="details-image-wrap">
          <img src={meme.imageUrl} alt={meme.title} />
        </div>
        <div className="details-content">
          <div className="meme-meta">
            <span>{meme.author?.username || 'Аноним'}</span>
            {meme.createdAt && (
              <time dateTime={meme.createdAt}>
                {new Date(meme.createdAt).toLocaleDateString('ru-RU')}
              </time>
            )}
          </div>
          <span className="category-pill details-category">{meme.category?.name || 'Без категории'}</span>
          <h1>{meme.title}</h1>
          {meme.description && <p className="details-description">{meme.description}</p>}
          <div className="details-actions">
            <button className="button button-secondary" disabled={busy} onClick={toggleLike} type="button">
              {liked ? '♥ Убрать лайк' : '♡ Нравится'} · {meme.likesCount || 0}
            </button>
            {canEdit && (
              <Link className="button button-primary" to={`/memes/${meme.id}/edit`}>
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
      </article>
    </main>
  )
}
