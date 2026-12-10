import { useEffect, useMemo, useState } from 'react'
import { getCurrentUser, loginRequest } from '../api/authApi'
import { AuthContext } from './context'

const TOKEN_KEY = 'auth_token'

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)))
  const [authError, setAuthError] = useState(null)

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY)
    if (!token) return

    getCurrentUser()
      .then(setUser)
      .catch((error) => {
        if (error.status === 401) {
          localStorage.removeItem(TOKEN_KEY)
        } else {
          setAuthError(error)
        }
      })
      .finally(() => setLoading(false))
  }, [])

  async function signIn(credentials) {
    const result = await loginRequest(credentials)
    localStorage.setItem(TOKEN_KEY, result.token)
    setAuthError(null)
    setUser(result.user)
    return result.user
  }

  function signOut() {
    localStorage.removeItem(TOKEN_KEY)
    setAuthError(null)
    setUser(null)
  }

  const value = useMemo(
    () => ({ user, loading, authError, signIn, signOut }),
    [user, loading, authError],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
