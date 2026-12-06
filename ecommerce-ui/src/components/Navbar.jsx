import { Link, NavLink } from 'react-router-dom'

export default function Navbar({ user, onLogout }) {
  return (
    <header className="navbar">
      <div className="nav-main">
        <NavLink className="brand" to="/" aria-label="Nusa, ke halaman produk">
          nusa<span>.</span>
        </NavLink>

        <nav className="nav-links" aria-label="Navigasi utama">
          <NavLink to="/" end>Produk</NavLink>
          <NavLink to="/cart">Keranjang</NavLink>
        </nav>
      </div>

      <div className="nav-tools">
        {user ? (
          <>
            <span className="user">{user.name}</span>
            <button className="button-secondary" type="button" onClick={onLogout}>Keluar</button>
          </>
        ) : (
          <Link className="button-secondary" to="/login">Masuk</Link>
        )}
      </div>
    </header>
  )
}
