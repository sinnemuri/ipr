export default function Loader({ label = 'Загрузка...' }) {
  return (
    <p className="empty-state loading-state" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      {label}
    </p>
  )
}
