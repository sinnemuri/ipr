import { useCallback, useEffect, useMemo, useState } from 'react'
import * as authService from '../api/authService.js'
import AuthContext from './authContext.js'

const ACCESS_TOKEN_KEY = 'memehub.accessToken'

function removeAccessToken() {
  sessionStorage.removeItem(ACCESS_TOKEN_KEY)
  sessionStorage.removeItem('memehub.user')
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(() => sessionStorage.getItem(ACCESS_TOKEN_KEY) || '')
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    let active = true

    function handleAuthExpired() {
      removeAccessToken()
      setToken('')
      setUser(null)
    }

    window.addEventListener('memehub:auth-expired', handleAuthExpired)

    async function restoreSession() {
      try {
        let accessToken = sessionStorage.getItem(ACCESS_TOKEN_KEY)
        if (!accessToken) {
          accessToken = await authService.refreshAccessToken()
          sessionStorage.setItem(ACCESS_TOKEN_KEY, accessToken)
        }
        const currentUser = await authService.getCurrentUser()
        if (active) {
          setToken(sessionStorage.getItem(ACCESS_TOKEN_KEY) || accessToken)
          setUser(currentUser)
        }
      } catch (error) {
        if (!active) return
        if (error.response?.status === 401) {
          removeAccessToken()
          setToken('')
        } else {
          setAuthError(error.response?.data?.error || 'Не удалось проверить сессию.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    restoreSession()
    return () => {
      active = false
      window.removeEventListener('memehub:auth-expired', handleAuthExpired)
    }
  }, [])

  const login = useCallback(async (credentials) => {
    const result = await authService.login(credentials)
    sessionStorage.setItem(ACCESS_TOKEN_KEY, result.accessToken)
    sessionStorage.setItem('memehub.user', JSON.stringify(result.user))
    setToken(result.accessToken)
    setUser(result.user)
    setAuthError('')
    return result.user
  }, [])

  const register = useCallback((credentials) => authService.register(credentials), [])

  const refreshUser = useCallback(async () => {
    const currentUser = await authService.getCurrentUser()
    sessionStorage.setItem('memehub.user', JSON.stringify(currentUser))
    setUser(currentUser)
    return currentUser
  }, [])

  const logout = useCallback(async () => {
    try {
      await authService.logout()
    } finally {
      removeAccessToken()
      setToken('')
      setUser(null)
      setAuthError('')
    }
  }, [])

  const clearAuthError = useCallback(() => setAuthError(''), [])

  const value = useMemo(() => ({
    user,
    token,
    loading,
    authError,
    login,
    register,
    logout,
    refreshUser,
    signIn: login,
    signOut: logout,
    clearAuthError,
  }), [user, token, loading, authError, login, register, logout, refreshUser, clearAuthError])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
