import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import './App.css'
import Footer from './components/Footer.jsx'
import Header from './components/Header.jsx'
import Loader from './components/Loader.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import useAuth from './hooks/useAuth.js'

const HomePage = lazy(() => import('./pages/HomePage.jsx'))
const MemeDetailsPage = lazy(() => import('./pages/MemeDetailsPage.jsx'))
const MemeFormPage = lazy(() => import('./pages/MemeFormPage.jsx'))
const AuthPage = lazy(() => import('./pages/AuthPage.jsx'))
const ProfilePage = lazy(() => import('./pages/ProfilePage.jsx'))
const ModerationPage = lazy(() => import('./pages/ModerationPage.jsx'))
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'))
const PasswordResetPage = lazy(() => import('./pages/PasswordResetPage.jsx'))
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
          <Route path="/forgot-password" element={<PasswordResetPage mode="request" />} />
          <Route path="/reset-password" element={<PasswordResetPage mode="reset" />} />
          <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
          <Route
            path="/moderation"
            element={<ProtectedRoute minimumRole="moderator"><ModerationPage /></ProtectedRoute>}
          />
          <Route
            path="/admin"
            element={<ProtectedRoute minimumRole="admin"><AdminPage /></ProtectedRoute>}
          />
          <Route path="/auth" element={<Navigate to="/login" replace />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
      <Footer />
    </div>
  )
}

export default App
