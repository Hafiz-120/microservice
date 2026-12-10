import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import AuthProvider from './auth/AuthContext'
import Navbar from './components/Navbar'
import ProtectedRoute from './components/ProtectedRoute'
import CartPage from './pages/CartPage'
import AdminPage from './pages/AdminPage'
import LoginPage from './pages/LoginPage'
import ProductDetailPage from './pages/ProductDetailPage'
import ProductListPage from './pages/ProductListPage'
import ExercisePage from './pages/ExercisePage'
import './App.css'

function AppShell() {
  return (
    <div className="app-shell">
      <div className="announcement">
        Gratis ongkir untuk pesanan pilihan <span>·</span> Belanja nyaman setiap hari
      </div>
      <Navbar />
      <main className="page-content">
        <Routes>
        <Route path="/" element={<ProductListPage />} />
          <Route path="/products" element={<ProductListPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/products/:id" element={<ProductDetailPage />} />
          <Route path="/cart" element={
            <ProtectedRoute><CartPage /></ProtectedRoute>
          } />
          <Route path="/admin" element={
            <ProtectedRoute requiredRole="admin"><AdminPage /></ProtectedRoute>
          } />
        </Routes>
      </main>
      <footer className="site-footer">
        <Link className="brand brand-footer" to="/products">nusa<span>.</span></Link>
        <p>Temukan pilihan terbaik untuk kebutuhan sehari-hari.</p>
      </footer>
    </div>
  )
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/exercise" element={<ExercisePage />} />
          <Route path="*" element={<AppShell />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
