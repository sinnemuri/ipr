import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listReports, resolveReport } from '../api/reportService.js'
import Loader from './Loader.jsx'
import { EmptyState, ErrorBanner } from './StatusBlocks.jsx'

const PAGE_SIZE = 12
const REASONS = {
  spam: 'Спам',
  abuse: 'Оскорбления или травля',
  copyright: 'Авторские права',
  other: 'Другое',
}

function getErrorMessage(error) {
  return error.response?.data?.error || 'Не удалось обработать жалобу.'
}

export default function ModerationReportsPanel() {
  const [reports, setReports] = useState([])
  const [statusFilter, setStatusFilter] = useState('open')
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [requestKey, setRequestKey] = useState('')
  const [requestError, setRequestError] = useState('')
  const [retry, setRetry] = useState(0)
  const [busyId, setBusyId] = useState(null)
  const [actionError, setActionError] = useState('')
  const [notes, setNotes] = useState({})
  const key = `${statusFilter}:${page}:${retry}`
  const loading = requestKey !== key

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    listReports(
      { status: statusFilter, page, limit: PAGE_SIZE },
      { signal: controller.signal }
    )
      .then((result) => {
        if (!active) return
        setReports(result.reports)
        setPages(result.pagination.pages)
        setTotal(result.pagination.total)
        setRequestError('')
      })
      .catch((error) => {
        if (active && error.name !== 'CanceledError') setRequestError(getErrorMessage(error))
      })
      .finally(() => {
        if (active) setRequestKey(key)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [statusFilter, page, retry, key])

  async function review(report, status) {
    setBusyId(report.id)
    setActionError('')
    try {
      await resolveReport(report.id, {
        status,
        resolutionNote: notes[report.id]?.trim() || '',
      })
      if (statusFilter === 'open') {
        setReports((current) => current.filter((item) => item.id !== report.id))
        setTotal((current) => Math.max(0, current - 1))
        if (reports.length === 1 && page > 1) setPage((current) => current - 1)
      } else {
        setReports((current) => current.map((item) => (
          item.id === report.id ? { ...item, status } : item
        )))
      }
    } catch (error) {
      setActionError(getErrorMessage(error))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="role-tool-panel" aria-labelledby="reports-title">
      <div className="role-panel-heading">
        <div>
          <h2 id="reports-title">Жалобы пользователей</h2>
          <p>{total} жалоб · принятое решение записывается в аудит</p>
        </div>
        <label className="role-filter">
          <span className="sr-only">Статус жалоб</span>
          <select
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value)
              setPage(1)
            }}
          >
            <option value="open">Новые</option>
            <option value="actioned">Принятые</option>
            <option value="dismissed">Отклонённые</option>
            <option value="all">Все</option>
          </select>
        </label>
      </div>
      <ErrorBanner message={requestError} onRetry={() => setRetry((value) => value + 1)} />
      <ErrorBanner message={actionError} />
      {loading && reports.length === 0 && <Loader label="Загружаем жалобы..." />}
      {!loading && !requestError && reports.length === 0 && <EmptyState title="Жалоб нет" />}
      <div className="report-list">
        {reports.map((report) => (
          <article className="report-card" key={report.id}>
            <div className="report-card-heading">
              <div>
                <strong>{REASONS[report.reason] || report.reason}</strong>
                <small>@{report.reporter?.username || 'пользователь'} · {new Date(report.createdAt).toLocaleString('ru-RU')}</small>
              </div>
              <span className={`status-pill status-${report.status === 'open' ? 'hidden' : 'active'}`}>
                {report.status === 'open' ? 'Новая' : report.status === 'actioned' ? 'Принята' : 'Отклонена'}
              </span>
            </div>
            {report.details && <p className="report-details">{report.details}</p>}
            <div className="report-meme">
              <img src={report.meme.imageUrl} alt="" loading="lazy" />
              <div>
                <strong>{report.meme.title}</strong>
                <small>@{report.meme.author?.username || 'автор'} · {report.meme.status === 'hidden' ? 'скрыт' : 'опубликован'}</small>
              </div>
              <Link className="button button-secondary" to={`/memes/${report.meme.id}`}>Открыть мем</Link>
            </div>
            {report.status === 'open' ? (
              <>
                <label className="report-note">
                  Заметка модератора (необязательно)
                  <input
                    maxLength={500}
                    value={notes[report.id] || ''}
                    onChange={(event) => setNotes((current) => ({ ...current, [report.id]: event.target.value }))}
                  />
                </label>
                <div className="report-form-actions">
                  <button
                    className="button button-danger"
                    disabled={busyId === report.id}
                    onClick={() => review(report, 'actioned')}
                    type="button"
                  >
                    {busyId === report.id ? 'Сохраняем...' : 'Скрыть и принять'}
                  </button>
                  <button
                    className="button button-secondary"
                    disabled={busyId === report.id}
                    onClick={() => review(report, 'dismissed')}
                    type="button"
                  >
                    Отклонить
                  </button>
                </div>
              </>
            ) : (
              <p className="report-resolution">
                {report.resolutionNote || 'Решение принято.'}
                {report.reviewer?.username && ` · ${report.reviewer.username}`}
              </p>
            )}
          </article>
        ))}
      </div>
      {loading && reports.length > 0 && <Loader label="Обновляем список..." />}
      {!loading && pages > 1 && (
        <nav className="admin-pagination" aria-label="Страницы жалоб">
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
  )
}
