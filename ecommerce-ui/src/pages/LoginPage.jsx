import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { describeError } from '../utils/format'

export default function LoginPage() {
  const { login } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      await login(username, password)
      navigate(location.state?.from?.pathname ?? '/', { replace: true })
    } catch (loginError) {
      setError(describeError(loginError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="login-page">
      <form className="form login-form" onSubmit={handleSubmit}>
        <span className="eyebrow">Selamat datang kembali</span>
        <h1>Masuk ke Nusa</h1>
        <p>Gunakan akun demo untuk melanjutkan belanja.</p>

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

        <button type="submit" disabled={submitting}>
          {submitting ? 'Memeriksa...' : 'Masuk'}
        </button>
        <p className="login-hint">
          Demo: <strong>budi</strong>, <strong>siti</strong>, atau <strong>admin</strong>
          {' '}dengan password <strong>rahasia123</strong>.
        </p>
        <Link className="back-link" to="/">Kembali ke katalog</Link>
      </form>
    </section>
  )
}
