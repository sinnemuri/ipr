import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth.js'

function getErrorMessage(error) {
  const details = error.response?.data?.details
  if (Array.isArray(details) && details.length) return details.join('. ')
  return error.response?.data?.error || 'Не удалось выполнить запрос.'
}

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register'
  const { user, login, register, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', username: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  if (loading) return <p className="auth-loading">Проверяем авторизацию...</p>
  if (user) return <Navigate to="/profile" replace />

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (isRegister) {
        await register(form)
        navigate('/login', { replace: true, state: { notice: 'Аккаунт создан. Теперь войдите.' } })
        return
      }

      await login({ email: form.email, password: form.password })
      const returnPath = location.state?.from?.pathname || '/'
      navigate(returnPath, { replace: true })
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-page content-page">
      <div className="auth-panel-wrap">
        <section className="auth-panel">
          <div className="auth-tabs" role="tablist" aria-label="Вход или регистрация">
            <Link
              className={`auth-tab${!isRegister ? ' is-active' : ''}`}
              to="/login"
              role="tab"
              aria-selected={!isRegister}
            >
              Вход
            </Link>
            <Link
              className={`auth-tab${isRegister ? ' is-active' : ''}`}
              to="/register"
              role="tab"
              aria-selected={isRegister}
            >
              Регистрация
            </Link>
          </div>

          <div className="auth-welcome">
            <h1>{isRegister ? 'Присоединяйтесь к MemeHub' : 'С возвращением в MemeHub'}</h1>
            <p>
              {isRegister
                ? 'Создайте аккаунт, чтобы делиться мемами и поддерживать авторов.'
                : 'Войдите, чтобы публиковать мемы и поддерживать тех, кто вас смешит.'}
            </p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            {isRegister && (
              <label>
                Имя пользователя
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={50}
                  pattern="[A-Za-z0-9]+"
                  autoComplete="username"
                  placeholder="Например, alexdev"
                  value={form.username}
                  onChange={(event) => setForm((current) => ({ ...current, username: event.target.value }))}
                />
              </label>
            )}
            <label>
              Email
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="name@example.com"
                value={form.email}
                onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
              />
            </label>
            <label>
              Пароль
              <span className="password-field">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={isRegister ? 8 : undefined}
                  maxLength={72}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  placeholder="Введите пароль"
                  value={form.password}
                  onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                />
                <button
                  className="password-toggle"
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                >
                  <img src="/figma/eye.svg" alt="" width="20" height="20" />
                </button>
              </span>
            </label>
            {!isRegister && (
              <Link className="forgot-password-link" to="/forgot-password">
                Забыли пароль?
              </Link>
            )}
            {error && <ErrorMessage message={error} />}
            {location.state?.notice && <p className="notice" role="status">{location.state.notice}</p>}
            <button className="button button-primary auth-submit" disabled={busy} type="submit">
              {busy ? 'Подождите...' : isRegister ? 'Создать аккаунт' : 'Войти в аккаунт'}
            </button>
            <p className="auth-switch">
              {isRegister ? 'Уже есть аккаунт?' : 'Нет аккаунта?'}{' '}
              <Link to={isRegister ? '/login' : '/register'}>
                {isRegister ? 'Войти' : 'Зарегистрироваться'}
              </Link>
            </p>
          </form>
        </section>

        <aside className="password-requirements">
          <strong>ДЛЯ РЕГИСТРАЦИИ</strong>
          <p>Пароль от 8 символов, цифра и спецсимвол</p>
        </aside>
      </div>
    </main>
  )
}

function ErrorMessage({ message }) {
  return <p className="error-banner" role="alert">{message}</p>
}
