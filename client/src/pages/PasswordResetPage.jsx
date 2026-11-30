import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { requestPasswordReset, resetPassword } from '../api/authService.js'

function getErrorMessage(error) {
  const details = error.response?.data?.details
  if (Array.isArray(details) && details.length) return details.join('. ')
  return error.response?.data?.error || 'Не удалось выполнить запрос.'
}

export default function PasswordResetPage({ mode }) {
  const isReset = mode === 'reset'
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const token = searchParams.get('token') || ''
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [message, setMessage] = useState('')
  const [devResetToken, setDevResetToken] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    if (isReset && password !== passwordConfirmation) {
      setError('Пароли не совпадают.')
      return
    }

    setBusy(true)
    try {
      if (isReset) {
        await resetPassword(token, password)
        navigate('/login', {
          replace: true,
          state: { notice: 'Пароль обновлён. Теперь войдите с новым паролем.' },
        })
      } else {
        const result = await requestPasswordReset(email)
        setDevResetToken(result.resetToken || '')
        setMessage('Если аккаунт существует, мы отправили ссылку для сброса пароля на указанную почту.')
        if (result.resetToken) {
          setMessage('Письмо не настроено для локального режима. Для проверки используйте ссылку ниже.')
        }
      }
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
          <div className="auth-welcome">
            <h1>{isReset ? 'Создайте новый пароль' : 'Восстановление пароля'}</h1>
            <p>
              {isReset
                ? 'Ссылка действительна один час. После смены пароля войдите снова.'
                : 'Укажите email, который использовали при регистрации.'}
            </p>
          </div>
          <form className="auth-form" onSubmit={handleSubmit}>
            {isReset ? (
              <>
                {!token && <p className="error-banner" role="alert">В ссылке отсутствует токен сброса пароля.</p>}
                <label>
                  Новый пароль
                  <input
                    type="password"
                    required
                    minLength={8}
                    maxLength={72}
                    pattern="(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,72}"
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </label>
                <label>
                  Повторите пароль
                  <input
                    type="password"
                    required
                    minLength={8}
                    maxLength={72}
                    pattern="(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,72}"
                    autoComplete="new-password"
                    value={passwordConfirmation}
                    onChange={(event) => setPasswordConfirmation(event.target.value)}
                  />
                </label>
                <small className="password-reset-hint">Не менее 8 символов, включая цифру и спецсимвол.</small>
              </>
            ) : (
              <label>
                Email
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </label>
            )}
            {error && <p className="error-banner" role="alert">{error}</p>}
            {message && <p className="notice" role="status">{message}</p>}
            {!isReset && devResetToken && (
              <Link className="button button-secondary" to={`/reset-password?token=${encodeURIComponent(devResetToken)}`}>
                Задать новый пароль (локальный режим)
              </Link>
            )}
            <button className="button button-primary auth-submit" disabled={busy || (isReset && !token)} type="submit">
              {busy ? 'Подождите...' : isReset ? 'Сохранить новый пароль' : 'Отправить ссылку'}
            </button>
            <p className="auth-switch">
              <Link to="/login">Вернуться ко входу</Link>
            </p>
          </form>
        </section>
      </div>
    </main>
  )
}
