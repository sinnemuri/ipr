import { Navigate, useLocation } from 'react-router-dom'
import useAuth from '../hooks/useAuth.js'
import Loader from './Loader.jsx'

const ROLE_RANK = {
  user: 1,
  moderator: 2,
  admin: 3,
}

export default function ProtectedRoute({ children, minimumRole }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <Loader label="Проверяем авторизацию..." />
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  const actualRole = ROLE_RANK[user.role] || 0
  const requiredRole = ROLE_RANK[minimumRole] || Number.POSITIVE_INFINITY
  if (minimumRole && actualRole < requiredRole) {
    return <Navigate to="/" replace state={{ notice: 'У вас недостаточно прав для этой страницы.' }} />
  }
  return children
}
