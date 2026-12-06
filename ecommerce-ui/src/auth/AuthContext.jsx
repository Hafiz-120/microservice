import { useState } from 'react'
import { API_URL, request } from '../api/http'
import { AuthContext } from './context'
import { clearSession, getStoredToken, getStoredUser, saveSession } from './session'

export function AuthProvider({ children }) {
  const [token, setToken] = useState(getStoredToken)
  const [user, setUser] = useState(getStoredUser)

  async function login(username, password) {
    const response = await request(API_URL, '/auth/login', {
      method: 'POST',
      body: { username, password },
    })
    saveSession(response.data)
    setToken(response.data.token)
    setUser(response.data.user)
  }

  function logout() {
    clearSession()
    setToken(null)
    setUser(null)
  }

  return <AuthContext.Provider value={{ token, user, login, logout }}>{children}</AuthContext.Provider>
}
