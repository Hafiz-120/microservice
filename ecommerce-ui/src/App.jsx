import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { useAuth } from './auth/useAuth'
import Navbar from './components/Navbar'
import CartPage from './pages/CartPage'
import LoginPage from './pages/LoginPage'
import ProductDetailPage from './pages/ProductDetailPage'
import ProductListPage from './pages/ProductListPage'
import './App.css'

function RequireAuth({ children }) {
  const { user } = useAuth()
  const location = useLocation()
  return user ? children : <Navigate to="/login" state={{ from: location }} replace />
}

function AppLayout() {
  const { user, logout } = useAuth()
  return (
    <div className="app-shell">
      <div className="announcement">
        Gratis ongkir untuk pesanan pilihan <span>·</span> Belanja nyaman setiap hari
      </div>
      <Navbar user={user} onLogout={logout} />
      <main className="page-content">
        <Routes>
          <Route path="/" element={<ProductListPage />} />
          <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
          <Route path="/products/:id" element={<ProductDetailPage user={user} />} />
          <Route
            path="/cart"
            element={<RequireAuth><CartPage userId={user?.id} /></RequireAuth>}
          />
        </Routes>
      </main>
      <footer className="site-footer">
        <Link className="brand brand-footer" to="/">nusa<span>.</span></Link>
        <p>Temukan pilihan terbaik untuk kebutuhan sehari-hari.</p>
      </footer>
    </div>
  )
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppLayout />
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
