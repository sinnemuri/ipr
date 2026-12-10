import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listMemes } from '../api/memeService.js'
import { getProfile, updateProfile } from '../api/userService.js'
import Loader from '../components/Loader.jsx'
import MemeCard from '../components/MemeCard.jsx'
import { EmptyState, ErrorBanner } from '../components/StatusBlocks.jsx'
import useAuth from '../hooks/useAuth.js'

const PAGE_SIZE = 3

function getErrorMessage(error) {
  const details = error.response?.data?.details
  if (Array.isArray(details) && details.length) return details.join('. ')
  return error.response?.data?.error || 'Не удалось загрузить профиль.'
}

function formatMemberDate(value) {
  if (!value) return ''
  return new Date(value).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })
}

export default function ProfilePage() {
  const { user, refreshUser, logout } = useAuth()
  const [profile, setProfile] = useState(user)
  const [stats, setStats] = useState({ memesCount: 0, likesReceived: 0 })
  const [memes, setMemes] = useState([])
  const [pages, setPages] = useState(1)
  const [page, setPage] = useState(1)
  const [username, setUsername] = useState(user.username)
  const [saving, setSaving] = useState(false)
  const [requestError, setRequestError] = useState({ key: '', message: '' })
  const [settledRequestKey, setSettledRequestKey] = useState('')
  const [profileError, setProfileError] = useState('')
  const [statsWarning, setStatsWarning] = useState('')
  const [savedNotice, setSavedNotice] = useState('')
  const [retryVersion, setRetryVersion] = useState(0)
  const requestKey = `${user.id}:${page}:${retryVersion}`
  const loading = settledRequestKey !== requestKey
  const error = requestError.key === requestKey ? requestError.message : ''

  useEffect(() => {
    let active = true
    const controller = new AbortController()

    Promise.all([
      getProfile(user.id),
      listMemes(
        { authorId: user.id, page, limit: PAGE_SIZE, sort: 'new' },
        { signal: controller.signal }
      ),
    ])
      .then(([profileResult, memeResult]) => {
        if (!active) return
        setProfile(profileResult.user)
      const profileStats = profileResult.stats
      if (profileStats && Number.isFinite(profileStats.memesCount)) {
        setStats({
          memesCount: profileStats.memesCount,
          likesReceived: Number.isFinite(profileStats.likesReceived)
            ? profileStats.likesReceived
            : null,
        })
        setStatsWarning(
          Number.isFinite(profileStats.likesReceived)
            ? ''
            : 'Статистика лайков недоступна. Обновите backend до актуальной версии.'
        )
      } else {
        setStats({
          memesCount: memeResult.pagination.total,
          likesReceived: null,
        })
        setStatsWarning('Полная статистика профиля недоступна. Обновите backend до актуальной версии.')
      }
        setMemes((current) => page === 1 ? memeResult.memes : [...current, ...memeResult.memes])
        setPages(memeResult.pagination.pages)
        setRequestError({ key: requestKey, message: '' })
      })
      .catch((requestError) => {
        if (active && requestError.name !== 'CanceledError') {
          setRequestError({ key: requestKey, message: getErrorMessage(requestError) })
        }
      })
      .finally(() => {
        if (active) setSettledRequestKey(requestKey)
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [user.id, page, retryVersion, requestKey])

  async function saveUsername(event) {
    event.preventDefault()
    if (!/^[A-Za-z0-9]{3,50}$/.test(username)) {
      setProfileError('Имя пользователя должно содержать 3–50 латинских букв или цифр.')
      return
    }

    setSaving(true)
    setProfileError('')
    setSavedNotice('')
    try {
      await updateProfile(user.id, { username })
      const currentUser = await refreshUser()
      setProfile(currentUser)
      setUsername(currentUser.username)
      setSavedNotice('Имя пользователя обновлено.')
    } catch (requestError) {
      setProfileError(getErrorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function handleLogout() {
    try {
      await logout()
    } catch (requestError) {
      setProfileError(requestError.response?.data?.error || 'Сессия завершена на этом устройстве.')
    }
  }

  return (
    <main className="content-page profile-page">
      <Link className="back-link" to="/">← Назад к ленте</Link>
      <ErrorBanner
        message={error}
        onRetry={() => setRetryVersion((version) => version + 1)}
      />
      <section className="profile-card">
        <div className="profile-main">
          <div className="profile-identity">
            <span className="profile-avatar">{(profile.username || 'M').slice(0, 1).toUpperCase()}</span>
            <div className="profile-identity-copy">
              <h1>@{profile.username}</h1>
              {(profile.role === 'admin' || profile.role === 'moderator') && (
                <span className={`role-badge role-${profile.role}`}>
                  {profile.role === 'admin' ? 'Администратор' : 'Модератор'}
                </span>
              )}
              <p>{profile.email}</p>
              <small>На платформе с {formatMemberDate(profile.createdAt)}</small>
            </div>
          </div>
          <form className="username-form" onSubmit={saveUsername}>
            <label htmlFor="profile-username">Изменить никнейм</label>
            <div>
              <input
                id="profile-username"
                minLength={3}
                maxLength={50}
                pattern="[A-Za-z0-9]+"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
              />
              <button className="button button-primary" disabled={saving} type="submit">
                {saving ? 'Сохраняем...' : 'Сохранить'}
              </button>
              <button className="button button-quiet" onClick={handleLogout} type="button">Выйти</button>
            </div>
          </form>
        </div>
        <div className="profile-stats">
          <span>Опубликовано: {stats.memesCount} {stats.memesCount === 1 ? 'мем' : 'мемов'}</span>
          <span>Получено лайков: {stats.likesReceived ?? '—'}</span>
        </div>
        {statsWarning && <p className="notice" role="status">{statsWarning}</p>}
        {profileError && <p className="error-banner" role="alert">{profileError}</p>}
        {savedNotice && <p className="notice" role="status">{savedNotice}</p>}
      </section>

      <section className="profile-posts" aria-labelledby="my-memes-title">
        <div className="profile-posts-heading">
          <div>
            <h2 id="my-memes-title">Мои мемы</h2>
            <p>Последние {Math.min(memes.length, stats.memesCount)} из {stats.memesCount} публикаций</p>
          </div>
          <Link className="button button-primary" to="/memes/new">+ Создать мем</Link>
        </div>
        {loading && memes.length === 0 && <Loader label="Загружаем публикации..." />}
        {!loading && !error && memes.length === 0 && (
          <EmptyState title="Вы ещё не публиковали мемы">
            Создайте первую публикацию и она появится здесь.
          </EmptyState>
        )}
        <div className="meme-grid">
          {memes.map((meme) => <MemeCard key={meme.id} meme={meme} />)}
        </div>
        {!loading && page < pages && (
          <button
            className="button button-secondary load-more"
            onClick={() => setPage((current) => current + 1)}
            type="button"
          >
            Загрузить ещё
          </button>
        )}
      </section>
    </main>
  )
}
