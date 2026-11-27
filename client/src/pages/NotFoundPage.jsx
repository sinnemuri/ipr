import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <main className="content-page not-found-page">
      <span className="eyebrow">404 · СТРАНИЦА НЕ НАЙДЕНА</span>
      <h1>Кажется, этот мем убежал.</h1>
      <p>Проверьте адрес или вернитесь к ленте MemeHub.</p>
      <Link className="button button-primary" to="/">На главную</Link>
    </main>
  )
}
