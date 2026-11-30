# Frontend XPO

React + Vite + TypeScript + Tailwind CSS v4 + React Router + Axios (mengikuti materi praktikum RSI).

## Menjalankan

1. Jalankan backend dulu (`http://localhost:3001`).
2. Di folder frontend:

```powershell
cd D:\project-rsi-xpo\frontend
copy .env.example .env   # sekali saja; isi VITE_API_BASE_URL bila alamat backend berbeda
npm install              # sekali saja, dan setiap package.json berubah (mis. setelah axios ditambahkan)
npm run dev
```

Buka http://localhost:5173 (HARUS port 5173: backend hanya mengizinkan alamat ini).

Perintah lain: `npm run typecheck` (cek tipe TypeScript), `npm run build` (build produksi).

## Status sambungan backend

Semua halaman yang endpoint-nya ada di backend sudah tersambung (cookie HttpOnly `xpo_session`, Axios `withCredentials`):

| Halaman | Endpoint |
|---|---|
| Login / Keluar / cek sesi | POST /auth/login, POST /auth/logout, GET /auth/me |
| Registrasi | POST /auth/register |
| Lupa Kata Sandi `/lupa-password` | POST /auth/forgot-password |
| Atur Ulang Kata Sandi `/reset-password?token=` (dari email) | POST /auth/reset-password |
| Beranda (galeri) | GET /portfolios?per_page=6 |
| Katalog + keranjang | GET /categories, GET /products, GET/POST/PUT/DELETE /cart |
| Portofolio | GET /categories, GET /portfolios |
| Percetakan (Keranjang Cetak, disimpan di perangkat/IndexedDB) | GET /products |
| Pemesanan (gabungan Katalog + Percetakan) | GET/DELETE /cart |
| Pengiriman (buat pesanan) | GET /profile, POST /cart (produk cetak), POST /orders, POST /orders/{id}/files |
| Pembayaran (QRIS / transfer) | GET /orders/{id}, GET /orders?status=menunggu_pembayaran, POST /orders/{id}/payment, GET /payments/{id}/proof |
| Status Pesanan | GET /orders, GET /orders/{id}, GET /orders/{id}/tracking, GET /notifications, PATCH /notifications/{id}/read |
| Pembatalan Pesanan | GET /orders/{id}, PATCH /orders/{id}/cancel |
| Tambah / unggah ulang berkas pesanan | GET /orders/{id}, POST /orders/{id}/files |
| Profil | GET /profile, PUT /profile, PUT /profile/password |

Panel admin (`/admin/*`, admin & super_admin):

| Halaman | Endpoint |
|---|---|
| Kelola Pesanan & Pembayaran `/admin/pesanan` | GET /payments, PATCH /payments/{id}/verify, GET /payments/{id}/proof, GET /orders, GET /orders/{id}, GET /orders/{id}/tracking, PATCH /orders/{id}/status, PATCH /orders/{id}/cancel, GET /order-files/{id} |
| Kelola Katalog `/admin/katalog` | GET /products, POST/PUT/DELETE /products (multipart `gambar`), GET/POST/PUT/DELETE /categories |
| Kelola Portofolio `/admin/portofolio` | GET /portfolios, POST/PUT/DELETE /portfolios (multipart `gambar`), /categories |

Belum ada halamannya (khusus super admin): kelola akun, log aktivitas, dashboard.
Tetap statis: Tentang Kami, bagian "Layanan Kami" di Beranda.

## Struktur

```
src/
├─ components/   komponen bersama (Navbar, Footer, RequireAuth, LoginRequired, CartPanel, Print*, ...)
├─ context/      AuthContext (user login), LoginPromptContext (pop-up "harus masuk")
├─ data/         data contoh berbentuk respons API (untuk halaman yang belum tersambung)
├─ lib/          http.ts (Axios), api.ts (fungsi API), errors.ts, navigation.ts, validation.ts, ...
├─ pages/        satu file per halaman
├─ types/        bentuk data dari backend
├─ App.tsx       daftar rute
├─ main.tsx
└─ index.css     token desain (@theme) dari Figma
```

## Catatan

- Data toko (alamat, telepon, WA, sosial media, jam buka) ada di `src/lib/site.ts`.
- Gambar sementara ada di `src/lib/images.ts`; ganti dengan file di `public/images`.
- Ikon memakai Material Symbols (font Google), nama ikon lihat https://fonts.google.com/icons.
