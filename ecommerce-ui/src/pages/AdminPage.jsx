import { useState } from 'react'
import { createProduct } from '../api/productApi'
import { describeError } from '../utils/format'

export default function AdminPage() {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [price, setPrice] = useState('')
  const [stock, setStock] = useState('')
  const [message, setMessage] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setMessage(null)
    setSubmitting(true)

    try {
      const product = await createProduct({
        name: name.trim(),
        description,
        price: Number(price),
        stock: Number(stock),
      })
      setName('')
      setDescription('')
      setPrice('')
      setStock('')
      setMessage({ type: 'success', text: `Produk "${product.name}" berhasil ditambahkan.` })
    } catch (error) {
      setMessage({ type: 'error', text: describeError(error) })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="login-page">
      <form className="form login-form" onSubmit={handleSubmit}>
        <span className="eyebrow">Kelola katalog</span>
        <h1>Tambah produk</h1>
        <p>Formulir ini hanya tersedia untuk akun admin.</p>

        <label>
          Nama produk
          <input required value={name} onChange={(event) => setName(event.target.value)} />
        </label>

        <label>
          Deskripsi
          <textarea
            rows="3"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </label>

        <label>
          Harga
          <input
            type="number"
            min="0"
            step="0.01"
            required
            value={price}
            onChange={(event) => setPrice(event.target.value)}
          />
        </label>

        <label>
          Stok
          <input
            type="number"
            min="0"
            step="1"
            required
            value={stock}
            onChange={(event) => setStock(event.target.value)}
          />
        </label>

        {message && (
          <p className={`alert alert-${message.type}`} role="status">{message.text}</p>
        )}

        <button type="submit" disabled={submitting}>
          {submitting ? 'Menyimpan...' : 'Simpan produk'}
        </button>
      </form>
    </section>
  )
}
