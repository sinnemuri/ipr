import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import './App.css'
import Header from './components/Header.jsx'
import Loader from './components/Loader.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import useAuth from './hooks/useAuth.js'

const HomePage = lazy(() => import('./pages/HomePage.jsx'))
const MemeDetailsPage = lazy(() => import('./pages/MemeDetailsPage.jsx'))
const MemeFormPage = lazy(() => import('./pages/MemeFormPage.jsx'))
const AuthPage = lazy(() => import('./pages/AuthPage.jsx'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.jsx'))

function App() {
  const { authError, clearAuthError } = useAuth()

  return (
    <div className="page-shell">
      <Header />
      {authError && (
        <div className="error-banner" role="alert">
          <span>{authError}</span>
          <button className="text-button" onClick={clearAuthError} type="button">
            Закрыть
          </button>
        </div>
      )}
      <Suspense fallback={<Loader label="Загружаем страницу..." />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/memes" element={<HomePage />} />
          <Route path="/memes/new" element={<ProtectedRoute><MemeFormPage /></ProtectedRoute>} />
          <Route path="/memes/:id/edit" element={<ProtectedRoute><MemeFormPage /></ProtectedRoute>} />
          <Route path="/memes/:id" element={<MemeDetailsPage />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route path="/auth" element={<Navigate to="/login" replace />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
      <footer className="site-footer">
        <a className="brand" href="/" aria-label="MemeHub">
          <span className="brand-mark">M</span>
          <span>MemeHub</span>
        </a>
        <span>Делись смешным. Береги хорошее настроение.</span>
      </footer>
    </div>
  )
}

export default App
