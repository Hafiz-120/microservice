import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { describeError } from '../utils/format'

export default function LoginPage() {
  const { user, authError, signIn } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to="/" replace />

  async function handleSubmit(event) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await signIn({ username, password })
      navigate(location.state?.from?.pathname ?? '/', { replace: true })
    } catch (requestError) {
      setError(describeError(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="login-page">
      <form className="form login-form" onSubmit={handleSubmit}>
        <span className="eyebrow">Selamat datang kembali</span>
        <h1>Masuk ke Nusa</h1>
        <p>Gunakan akun untuk mengakses keranjang dan mengirim ulasan.</p>

        <label>
          Username
          <input
            autoComplete="username"
            required
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
        </label>

        <label>
          Password
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>

        {error && <p className="alert alert-error" role="alert">{error}</p>}
        {authError && <p className="alert alert-error" role="alert">{describeError(authError)}</p>}

        <button type="submit" disabled={submitting}>
          {submitting ? 'Memeriksa...' : 'Masuk'}
        </button>
        <Link to="/">Kembali ke produk</Link>
      </form>
    </section>
  )
}
