import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'

export default function Navbar() {
  const { user, signOut } = useAuth()

  return (
    <header className="navbar">
      <div className="nav-main">
        <NavLink className="brand" to="/" aria-label="Nusa, ke halaman produk">
          nusa<span>.</span>
        </NavLink>

        <nav className="nav-links" aria-label="Navigasi utama">
          <NavLink to="/" end>Produk</NavLink>
          <NavLink to="/cart">Keranjang</NavLink>
          {user?.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
        </nav>
      </div>

      <div className="nav-tools">
        {user
          ? (
            <div className="user">
              <span>{user.name} {user.role === 'admin' && '(Admin)'}</span>
              <button className="button-secondary" type="button" onClick={signOut}>Keluar</button>
            </div>
          )
          : <Link to="/login">Masuk</Link>}
      </div>
    </header>
  )
}
