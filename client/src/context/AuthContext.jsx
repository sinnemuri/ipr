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
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    let active = true

    async function restoreSession() {
      const accessToken = sessionStorage.getItem(ACCESS_TOKEN_KEY)
      if (!accessToken) {
        setLoading(false)
        return
      }

      try {
        const currentUser = await authService.getCurrentUser()
        if (active) setUser(currentUser)
      } catch (error) {
        if (!active) return
        if (error.response?.status !== 401) {
          setAuthError(error.response?.data?.error || 'Не удалось проверить сессию.')
          setLoading(false)
          return
        }

        try {
          const nextToken = await authService.refreshAccessToken()
          sessionStorage.setItem(ACCESS_TOKEN_KEY, nextToken)
          const currentUser = await authService.getCurrentUser()
          if (active) setUser(currentUser)
        } catch (refreshError) {
          if (!active) return
          removeAccessToken()
          if (refreshError.response?.status !== 401) {
            setAuthError(refreshError.response?.data?.error || 'Не удалось восстановить сессию.')
          }
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    restoreSession()
    return () => {
      active = false
    }
  }, [])

  const signIn = useCallback(async (credentials) => {
    const result = await authService.login(credentials)
    sessionStorage.setItem(ACCESS_TOKEN_KEY, result.accessToken)
    sessionStorage.setItem('memehub.user', JSON.stringify(result.user))
    setUser(result.user)
    setAuthError('')
    return result.user
  }, [])

  const signOut = useCallback(async () => {
    try {
      await authService.logout()
    } finally {
      removeAccessToken()
      setUser(null)
      setAuthError('')
    }
  }, [])

  const value = useMemo(() => ({
    user,
    loading,
    authError,
    signIn,
    signOut,
    clearAuthError: () => setAuthError(''),
  }), [user, loading, authError, signIn, signOut])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
