export function ErrorBanner({ message, onRetry }) {
  if (!message) return null
  return (
    <div className="error-banner" role="alert">
      <span>{message}</span>
      {onRetry && (
        <button className="text-button" onClick={onRetry} type="button">
          Повторить
        </button>
      )}
    </div>
  )
}

export function EmptyState({ title = 'Ничего не найдено', children }) {
  return (
    <div className="empty-state">
      <span aria-hidden="true">◉</span>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
    </div>
  )
}
