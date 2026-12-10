import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'

export default function ProtectedRoute({ children, requiredRole }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <p role="status">Memeriksa sesi...</p>
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />
  if (requiredRole && user.role !== requiredRole) return <Navigate to="/" replace />
  return children
}
