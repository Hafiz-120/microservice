# Gateway: autentikasi dan otorisasi

1. Salin `.env.example` sebagai `.env`, lalu isi `JWT_SECRET` dengan nilai acak minimal 32 karakter.
2. Jalankan seluruh aplikasi dari root repository dengan `docker compose up --build`.
3. Buka `http://localhost:5173` dan masuk dengan salah satu akun demo berikut. Password akun demo: `rahasia123`.
   - `budi` — customer
   - `siti` — customer
   - `admin` — admin

JWT berlaku 15 menit secara default. Gateway menerima login di `POST /auth/login`, memeriksa sesi di `GET /auth/me`, dan hanya meneruskan identitas dari token yang sah. Port host hanya dipublikasikan untuk gateway dan UI; service serta database tetap di jaringan internal Compose.

Tes gateway: `cd gateway; npm test`.
