import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { register } from '../api/authService.js'
import useAuth from '../hooks/useAuth.js'

function getErrorMessage(error) {
  const details = error.response?.data?.details
  if (Array.isArray(details) && details.length) return details.join('. ')
  return error.response?.data?.error || 'Не удалось выполнить запрос.'
}

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register'
  const { user, signIn, loading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', username: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (loading) return <p className="empty-state">Проверяем авторизацию...</p>
  if (user) return <Navigate to="/" replace />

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

      await signIn({ email: form.email, password: form.password })
      navigate(location.state?.from?.pathname || '/', { replace: true })
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="content-page auth-page">
      <section className="account-panel auth-panel">
        <div>
          <span className="eyebrow">{isRegister ? 'СОЗДАТЬ АККАУНТ' : 'СНОВА РАДЫ ВИДЕТЬ'}</span>
          <h1>{isRegister ? 'Присоединяйся к MemeHub' : 'Войти в MemeHub'}</h1>
          <p>{isRegister ? 'Создай аккаунт, чтобы публиковать мемы и ставить лайки.' : 'Войди, чтобы публиковать мемы и ставить лайки.'}</p>
        </div>
        <form className="auth-form auth-form-page" onSubmit={handleSubmit}>
          <label>
            Email
            <input
              type="email"
              required
              autoComplete="email"
              value={form.email}
              onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
            />
          </label>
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
                value={form.username}
                onChange={(event) => setForm((current) => ({ ...current, username: event.target.value }))}
              />
            </label>
          )}
          <label>
            Пароль
            <input
              type="password"
              required
              minLength={isRegister ? 8 : undefined}
              maxLength={72}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              value={form.password}
              onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
            />
            {isRegister && <small>Не менее 8 символов, с цифрой и специальным символом.</small>}
          </label>
          {error && <p className="error-banner" role="alert">{error}</p>}
          {location.state?.notice && <p className="notice" role="status">{location.state.notice}</p>}
          <button className="button button-primary" disabled={busy} type="submit">
            {busy ? 'Подождите...' : isRegister ? 'Создать аккаунт' : 'Войти'}
          </button>
          <p className="auth-switch">
            {isRegister ? 'Уже есть аккаунт?' : 'Ещё нет аккаунта?'}{' '}
            <Link to={isRegister ? '/login' : '/register'}>
              {isRegister ? 'Войти' : 'Зарегистрироваться'}
            </Link>
          </p>
        </form>
      </section>
    </main>
  )
}
