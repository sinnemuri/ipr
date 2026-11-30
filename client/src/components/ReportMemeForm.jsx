import { useState } from 'react'
import { reportMeme } from '../api/memeService.js'

const REASONS = [
  ['spam', 'Спам'],
  ['abuse', 'Оскорбления или травля'],
  ['copyright', 'Нарушение авторских прав'],
  ['other', 'Другое'],
]

export default function ReportMemeForm({ memeId, onClose }) {
  const [reason, setReason] = useState('spam')
  const [details, setDetails] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await reportMeme(memeId, { reason, details: details.trim() })
      setSent(true)
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Не удалось отправить жалобу.')
    } finally {
      setBusy(false)
    }
  }

  if (sent) {
    return (
      <div className="report-form report-success" role="status">
        <p>Жалоба отправлена модераторам. Спасибо, что помогаете поддерживать порядок.</p>
        <button className="text-button" onClick={onClose} type="button">Закрыть</button>
      </div>
    )
  }

  return (
    <form className="report-form" onSubmit={submit}>
      <label>
        Причина жалобы
        <select value={reason} onChange={(event) => setReason(event.target.value)}>
          {REASONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label>
        Подробности (необязательно)
        <textarea
          maxLength={500}
          rows={3}
          value={details}
          onChange={(event) => setDetails(event.target.value)}
        />
      </label>
      {error && <p className="error-banner" role="alert">{error}</p>}
      <div className="report-form-actions">
        <button className="button button-danger" disabled={busy} type="submit">
          {busy ? 'Отправляем...' : 'Отправить жалобу'}
        </button>
        <button className="button button-quiet" onClick={onClose} type="button">Отмена</button>
      </div>
    </form>
  )
}
