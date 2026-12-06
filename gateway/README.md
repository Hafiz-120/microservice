# Gateway: autentikasi dan otorisasi

1. Salin `.env.example` sebagai `.env`, lalu isi `JWT_SECRET` dengan nilai acak minimal 32 karakter. Jangan commit `.env`.
2. Jalankan seluruh aplikasi dari root repository dengan `docker compose up --build`.
3. Buka `http://localhost:5173`, pilih **Masuk**, lalu gunakan salah satu akun demo berikut. Password akun demo: `rahasia123`.
   - `budi` — customer
   - `siti` — customer
   - `admin` — admin

JWT HS256 berlaku 15 menit secara default. Gateway menerima login di `POST /auth/login`, memeriksa sesi di `GET /auth/me`, dan hanya meneruskan identitas dari token yang sah. Batas login adalah 10 percobaan per IP per menit. Keranjang, pesanan, dan ulasan dibatasi berdasarkan pemiliknya di service terkait. Hanya gateway dan UI yang dipublikasikan ke host; service aplikasi serta database tetap di jaringan internal Compose.

Akun `admin` dapat menghapus produk langsung dari katalog setelah masuk. Gateway tetap memeriksa role admin pada setiap permintaan penghapusan.

Tes gateway: `cd gateway; npm test`.
