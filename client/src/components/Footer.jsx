import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="site-footer">
      <Link className="footer-brand" to="/">MemeHub © 2026</Link>
      <nav aria-label="Полезные ссылки">
        <a href={`${import.meta.env.VITE_API_URL || 'http://localhost:3000'}/api-docs`} target="_blank" rel="noreferrer">
          Документация API
        </a>
        <a href="https://github.com/sinnemuri/ipr" target="_blank" rel="noreferrer">
          GitHub ↗
        </a>
      </nav>
    </footer>
  )
}
