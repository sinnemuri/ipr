import { memo, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { likeMeme, unlikeMeme } from '../api/memeService.js'
import useAuth from '../hooks/useAuth.js'

function formatRelativeDate(value) {
  if (!value) return ''
  const delta = Date.now() - new Date(value).getTime()
  const minutes = Math.max(0, Math.floor(delta / 60_000))
  if (minutes < 60) return minutes < 1 ? 'только что' : `${minutes} мин. назад`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} ч. назад`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} дн. назад`
  return new Date(value).toLocaleDateString('ru-RU')
}

function MemeCard({ meme, preview = false }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [liked, setLiked] = useState(Boolean(meme.liked))
  const [likesCount, setLikesCount] = useState(Number(meme.likesCount) || 0)
  const [likeError, setLikeError] = useState('')
  const [imageFailed, setImageFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  const canEdit = useMemo(
    () => Boolean(user && (Number(user.id) === Number(meme.authorId) || user.role === 'admin')),
    [user, meme.authorId]
  )

  async function toggleLike() {
    if (!user) {
      navigate('/login', { state: { from: { pathname: window.location.pathname } } })
      return
    }

    setBusy(true)
    setLikeError('')
    try {
      const { liked: nextLiked, likesCount: nextCount } = liked
        ? await unlikeMeme(meme.id)
        : await likeMeme(meme.id)
      setLiked(nextLiked)
      setLikesCount(nextCount)
    } catch (error) {
      setLikeError(error.response?.data?.error || 'Не удалось изменить оценку.')
    } finally {
      setBusy(false)
    }
  }

  const cardContent = (
    <>
      <div className={`meme-image-wrap${preview ? ' meme-image-preview' : ''}`}>
        {!imageFailed && meme.imageUrl && (
          <img
            src={meme.imageUrl}
            alt={meme.title}
            loading={preview ? 'eager' : 'lazy'}
            decoding="async"
            width="640"
            height="480"
            onError={() => setImageFailed(true)}
          />
        )}
        {meme.title && <span className="meme-image-caption">{meme.title.toUpperCase()}</span>}
        {meme.category?.name && <span className="category-pill">{meme.category.name}</span>}
      </div>
      <div className="meme-content">
        <div className="meme-meta">
          <span>@{meme.author?.username || user?.username || 'memer'}</span>
          <time dateTime={meme.createdAt || undefined}>{formatRelativeDate(meme.createdAt) || 'сейчас'}</time>
        </div>
        <h3>{meme.title || 'Название вашего мема'}</h3>
        {meme.description && <p>{meme.description}</p>}
      </div>
    </>
  )

  return (
    <article className={`meme-card${preview ? ' meme-card-preview' : ''}`}>
      {preview ? (
        <div className="meme-card-preview-content">{cardContent}</div>
      ) : (
        <Link className="meme-card-link" to={`/memes/${meme.id}`} aria-label={`Открыть мем: ${meme.title}`}>
          {cardContent}
        </Link>
      )}
      <div className="meme-card-footer">
        <button
          className={`like-button${liked ? ' is-liked' : ''}`}
          aria-label={liked ? 'Убрать лайк' : 'Поставить лайк'}
          aria-pressed={liked}
          disabled={preview || busy}
          onClick={toggleLike}
          type="button"
        >
          <img src="/figma/heart.svg" alt="" width="17" height="17" />
          <span>{likesCount}</span>
        </button>
        {!preview && (
          <div className="meme-card-actions">
            <Link className="details-link" to={`/memes/${meme.id}`}>Подробнее →</Link>
            {canEdit && (
              <Link className="edit-icon-link" to={`/memes/${meme.id}/edit`} aria-label="Редактировать мем">
                <img src="/figma/edit.svg" alt="" width="15" height="15" />
              </Link>
            )}
          </div>
        )}
      </div>
      {likeError && <p className="card-error" role="alert">{likeError}</p>}
    </article>
  )
}

export default memo(MemeCard)
