import { memo } from 'react'
import { Link } from 'react-router-dom'
import useAuth from '../hooks/useAuth.js'

function MemeCard({ meme }) {
  const { user } = useAuth()

  return (
    <article className="meme-card">
      <Link className="meme-card-link" to={`/memes/${meme.id}`} aria-label={`Открыть мем: ${meme.title}`}>
        <div className="meme-image-wrap">
          <img
            src={meme.imageUrl}
            alt={meme.title}
            loading="lazy"
            decoding="async"
            width="640"
            height="480"
          />
          {meme.category?.name && <span className="category-pill">{meme.category.name}</span>}
        </div>
        <div className="meme-content">
          <div className="meme-meta">
            <span>{meme.author?.username || 'Аноним'}</span>
            {meme.createdAt && (
              <time dateTime={meme.createdAt}>
                {new Date(meme.createdAt).toLocaleDateString('ru-RU')}
              </time>
            )}
          </div>
          <h3>{meme.title}</h3>
          {meme.description && <p>{meme.description}</p>}
        </div>
      </Link>
      <div className="meme-card-footer">
        <span className="likes" aria-label={`${meme.likesCount || 0} лайков`}>
          ♥ {meme.likesCount || 0}
          {user && Number(user.id) === Number(meme.authorId) ? ' · Ваш мем' : ''}
        </span>
        <Link className="text-button" to={`/memes/${meme.id}`}>Подробнее</Link>
      </div>
    </article>
  )
}

export default memo(MemeCard)
