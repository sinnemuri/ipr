import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { deleteUser, listUsers, updateUserRole, updateUserStatus } from '../api/userService.js'
import Loader from '../components/Loader.jsx'
import { EmptyState, ErrorBanner } from '../components/StatusBlocks.jsx'
import useAuth from '../hooks/useAuth.js'

const PAGE_SIZE = 20
const ROLE_LABELS = {
  user: 'Пользователь',
  moderator: 'Модератор',
  admin: 'Администратор',
}

function getErrorMessage(error) {
  return error.response?.data?.error || 'Не удалось выполнить запрос. Попробуйте ещё раз.'
}

export default function AdminPage() {
  const { user: currentUser } = useAuth()
  const [users, setUsers] = useState([])
  const [total, setTotal] = useState(0)
  const [pages, setPages] = useState(1)
  const [page, setPage] = useState(1)
  const [requestError, setRequestError] = useState({ key: '', message: '' })
  const [settledKey, setSettledKey] = useState('')
  const [retryVersion, setRetryVersion] = useState(0)
  const [busyUserId, setBusyUserId] = useState(null)
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const requestKey = `${page}:${retryVersion}`
  const loading = settledKey !== requestKey
  const error = requestError.key === requestKey ? requestError.message : ''

  useEffect(() => {
    let active = true
    listUsers({ page, limit: PAGE_SIZE })
      .then((result) => {
        if (!active) return
        setUsers(result.users)
        setTotal(result.pagination.total)
        setPages(result.pagination.pages)
        setRequestError({ key: requestKey, message: '' })
      })
      .catch((requestError) => {
        if (active) setRequestError({ key: requestKey, message: getErrorMessage(requestError) })
      })
      .finally(() => {
        if (active) setSettledKey(requestKey)
      })
    return () => {
      active = false
    }
  }, [page, retryVersion, requestKey])

  async function changeRole(target, role) {
    if (target.role === role) return
    if (role === 'admin' && !window.confirm(`Выдать @${target.username} полные права администратора?`)) return
    if (target.role === 'admin' && role !== 'admin'
      && !window.confirm(`Понизить роль администратора @${target.username}?`)) return
    setBusyUserId(target.id)
    setActionError('')
    setNotice('')
    try {
      const updatedUser = await updateUserRole(target.id, role)
      setUsers((current) => current.map((item) => item.id === target.id ? updatedUser : item))
      setNotice(`Роль пользователя @${target.username} изменена: ${ROLE_LABELS[role]}.`)
    } catch (requestError) {
      setActionError(getErrorMessage(requestError))
    } finally {
      setBusyUserId(null)
    }
  }

  async function removeUser(target) {
    if (!window.confirm(`Удалить пользователя @${target.username}? Это действие нельзя отменить.`)) return
    setBusyUserId(target.id)
    setActionError('')
    setNotice('')
    try {
      await deleteUser(target.id)
      const nextTotal = Math.max(0, total - 1)
      setTotal(nextTotal)
      if (users.length === 1 && page > 1) {
        setPage((value) => value - 1)
      } else {
        setUsers((current) => current.filter((item) => item.id !== target.id))
        setPages(Math.max(1, Math.ceil(nextTotal / PAGE_SIZE)))
      }
      setNotice(`Пользователь @${target.username} удалён.`)
    } catch (requestError) {
      setActionError(getErrorMessage(requestError))
    } finally {
      setBusyUserId(null)
    }
  }

  async function toggleUserStatus(target) {
    const isActive = !target.isActive
    const reason = isActive ? '' : window.prompt(`Причина приостановки @${target.username} (необязательно):`)
    if (!isActive && reason === null) return
    if (!window.confirm(
      isActive
        ? `Восстановить доступ @${target.username}?`
        : `Приостановить доступ @${target.username}?`
    )) return
    setBusyUserId(target.id)
    setActionError('')
    setNotice('')
    try {
      const updatedUser = await updateUserStatus(target.id, isActive, reason || '')
      setUsers((current) => current.map((item) => item.id === target.id ? {
        ...updatedUser,
        suspensionReason: isActive ? null : reason,
      } : item))
      setNotice(isActive
        ? `Доступ @${target.username} восстановлен.`
        : `Доступ @${target.username} приостановлен.`)
    } catch (requestError) {
      setActionError(getErrorMessage(requestError))
    } finally {
      setBusyUserId(null)
    }
  }

  return (
    <main className="content-page role-tools-page admin-page">
      <Link className="back-link" to="/">← Назад к ленте</Link>
      <header className="role-tools-heading">
        <div>
          <span className="eyebrow">УПРАВЛЕНИЕ ПЛАТФОРМОЙ</span>
          <h1>Панель администратора</h1>
          <p>Управление ролями и учётными записями. Изменения прав применяются на сервере сразу.</p>
        </div>
        <span className="role-badge role-admin">Администратор</span>
      </header>

      <section className="role-tool-panel" aria-labelledby="users-title">
        <div className="role-panel-heading">
          <div>
            <h2 id="users-title">Пользователи</h2>
            <p>{total} аккаунтов · нельзя изменить или удалить собственную учётную запись</p>
          </div>
        </div>
        {notice && <p className="notice" role="status">{notice}</p>}
        <ErrorBanner message={actionError} />
        <ErrorBanner
          message={error}
          onRetry={() => setRetryVersion((version) => version + 1)}
        />
        {loading && users.length === 0 && <Loader label="Загружаем пользователей..." />}
        {!loading && !error && users.length === 0 && (
          <EmptyState title="Пользователей нет" />
        )}
        {users.length > 0 && (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Аккаунт</th>
                  <th scope="col">Роль</th>
                  <th scope="col">Статус</th>
                  <th scope="col">Действия</th>
                </tr>
              </thead>
              <tbody>
                {users.map((target) => {
                  const isSelf = Number(target.id) === Number(currentUser.id)
                  const isBusy = busyUserId === target.id
                  return (
                    <tr key={target.id}>
                      <td>
                        <strong>@{target.username}{isSelf ? ' (вы)' : ''}</strong>
                        <small>{target.email}</small>
                      </td>
                      <td>
                        <span className={`role-badge role-${target.role}`}>{ROLE_LABELS[target.role]}</span>
                      </td>
                      <td>
                        <span className={`status-pill status-${target.isActive ? 'active' : 'hidden'}`}>
                          {target.isActive ? 'Активен' : 'Приостановлен'}
                        </span>
                        {!target.isActive && target.suspensionReason && <small>{target.suspensionReason}</small>}
                      </td>
                      <td>
                        <div className="admin-user-actions">
                          <label>
                            <span className="sr-only">Роль пользователя @{target.username}</span>
                            <select
                              value={target.role}
                              disabled={isSelf || isBusy}
                              onChange={(event) => changeRole(target, event.target.value)}
                            >
                              {Object.entries(ROLE_LABELS).map(([role, label]) => (
                                <option key={role} value={role}>{label}</option>
                              ))}
                            </select>
                          </label>
                          <button
                            className="button button-secondary"
                            disabled={isSelf || isBusy}
                            onClick={() => toggleUserStatus(target)}
                            type="button"
                          >
                            {target.isActive ? 'Приостановить' : 'Восстановить'}
                          </button>
                          <button
                            className="button button-danger"
                            disabled={isSelf || isBusy}
                            onClick={() => removeUser(target)}
                            type="button"
                          >
                            {isBusy ? 'Сохраняем...' : 'Удалить'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {loading && users.length > 0 && <Loader label="Обновляем список..." />}
        {!loading && pages > 1 && (
          <nav className="admin-pagination" aria-label="Страницы пользователей">
            <button
              className="button button-secondary"
              disabled={page <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              type="button"
            >
              Назад
            </button>
            <span>Страница {page} из {pages}</span>
            <button
              className="button button-secondary"
              disabled={page >= pages}
              onClick={() => setPage((value) => Math.min(pages, value + 1))}
              type="button"
            >
              Далее
            </button>
          </nav>
        )}
      </section>
    </main>
  )
}
