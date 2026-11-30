import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth.js'

export default function Header() {
  const { user, loading, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  async function handleSignOut() {
    try {
      await logout()
      navigate('/')
    } catch (error) {
      navigate('/', { state: { notice: error.response?.data?.error || 'Сессия завершена на этом устройстве.' } })
    }
  }

  return (
    <header className="site-header">
      <Link className="brand" to="/" aria-label="MemeHub, главная">
        <span className="brand-mark">M</span>
        <span>MemeHub</span>
      </Link>
      <nav className="main-nav" aria-label="Основная навигация">
        <NavLink to="/" end className={({ isActive }) => isActive ? 'active' : ''}>Лента</NavLink>
        {user && (user.role === 'moderator' || user.role === 'admin') && (
          <NavLink to="/moderation" className={({ isActive }) => isActive ? 'active' : ''}>
            Модерация
          </NavLink>
        )}
        {user?.role === 'admin' && (
          <NavLink to="/admin" className={({ isActive }) => isActive ? 'active' : ''}>
            Админка
          </NavLink>
        )}
        <Link className="button button-primary header-create" to="/memes/new">
          + Создать мем
        </Link>
      </nav>
      <div className="header-account">
        {!loading && user ? (
          <>
            <Link className={`user-label${location.pathname === '/profile' ? ' active' : ''}`} to="/profile">
              @{user.username}
            </Link>
            <button className="header-logout" onClick={handleSignOut} type="button">
              Выйти
            </button>
          </>
        ) : !loading ? (
          <Link className="button button-primary header-login" to="/login">Войти</Link>
        ) : null}
      </div>
    </header>
  )
}
