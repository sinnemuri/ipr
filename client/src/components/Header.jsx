import { Link, NavLink, useNavigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth.js'

export default function Header() {
  const { user, loading, signOut } = useAuth()
  const navigate = useNavigate()

  async function handleSignOut() {
    try {
      await signOut()
      navigate('/')
    } catch (error) {
      navigate('/')
      console.error('Не удалось завершить серверную сессию:', error)
    }
  }

  return (
    <header className="site-header">
      <Link className="brand" to="/" aria-label="MemeHub, главная">
        <span className="brand-mark">M</span>
        <span>MemeHub</span>
      </Link>
      <nav className="main-nav" aria-label="Основная навигация">
        <NavLink to="/" end>Лента</NavLink>
        {user && <Link to="/memes/new">Добавить мем</Link>}
      </nav>
      <div className="header-account">
        {!loading && user ? (
          <>
            <span className="user-label">{user.username}</span>
            <button className="button button-quiet" onClick={handleSignOut} type="button">
              Выйти
            </button>
          </>
        ) : !loading ? (
          <>
            <Link className="header-link" to="/login">Войти</Link>
            <Link className="button button-primary header-register" to="/register">Регистрация</Link>
          </>
        ) : null}
      </div>
    </header>
  )
}
