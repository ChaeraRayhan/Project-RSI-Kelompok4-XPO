# Hasil Verifikasi Backend XPO

Tanggal verifikasi: 25 November 2026.

## 1. Ringkasan

| Pemeriksaan | Hasil |
|---|---|
| `npx tsc --noEmit` | Lulus (0 error) |
| Unit test (`tests/unit/rules.test.ts`) | 9/9 lulus |
| Smoke test (`tests/smoke/*.test.ts`) | 6/6 lulus |
| Jumlah route | 48 route bisnis + `GET /api/v1/health` = **49** |
| Database `xpo_db` | **32 tabel** (13 RSI + 18 miniworld + `MEDIA`), 3 trigger miniworld |
| Health check | HTTP 200, `database: connected` |

Lingkungan:

- Node.js `v24.21.0`, Windows.
- SQL Server `LENOVO\MSSQLSERVER03`, database `xpo_db`, login `xpo_app`.
- Garage **belum terpasang** (tidak ada Docker). Endpoint unggah tetap terdaftar dan
  validasinya berjalan, tetapi penyimpanan objek memerlukan Garage seperti pada
  `docker-compose.yml`.

## 2. Status 49 endpoint

`TERDAFTAR` berarti route ada dan termuat di server. `TERUJI` berarti dicakup smoke test
otomatis pada putaran ini.

| # | Endpoint | Status | Cakupan |
|---:|---|---|---|
| 1 | `GET /health` | TERUJI | smoke 01 |
| 2 | `POST /api/v1/auth/register` | TERUJI | smoke 01 |
| 3 | `POST /api/v1/auth/login` | TERUJI | smoke 01 |
| 4 | `POST /api/v1/auth/logout` | TERUJI | smoke 01 |
| 5 | `GET /api/v1/auth/me` | TERUJI | smoke 01, 10 |
| 6 | `POST /api/v1/auth/forgot-password` | TERUJI | smoke 01 |
| 7 | `POST /api/v1/auth/reset-password` | TERUJI | smoke 01 |
| 8 | `GET /api/v1/categories` | TERUJI | smoke 02 |
| 9 | `POST /api/v1/categories` | TERUJI | smoke 02 |
| 10 | `PUT /api/v1/categories/:id` | TERUJI | smoke 02 |
| 11 | `DELETE /api/v1/categories/:id` | TERUJI | smoke 02 |
| 12 | `GET /api/v1/products` | TERUJI | manual + smoke 02/05 |
| 13 | `GET /api/v1/products/:id` | TERUJI | manual |
| 14 | `POST /api/v1/products` | TERDAFTAR | butuh Garage untuk unggah gambar |
| 15 | `PUT /api/v1/products/:id` | TERDAFTAR | butuh Garage bila mengganti gambar |
| 16 | `DELETE /api/v1/products/:id` | TERUJI | smoke 02/05 |
| 17 | `GET /api/v1/portfolios` | TERUJI | manual |
| 18 | `GET /api/v1/portfolios/:id` | TERUJI | manual |
| 19 | `POST /api/v1/portfolios` | TERDAFTAR | butuh Garage |
| 20 | `PUT /api/v1/portfolios/:id` | TERDAFTAR | butuh Garage bila mengganti gambar |
| 21 | `DELETE /api/v1/portfolios/:id` | TERDAFTAR | manual (tanpa object storage) |
| 22 | `GET /api/v1/cart` | TERUJI | smoke 05 |
| 23 | `POST /api/v1/cart` | TERUJI | smoke 05 |
| 24 | `PUT /api/v1/cart/:itemId` | TERUJI | smoke 05 |
| 25 | `DELETE /api/v1/cart/:itemId` | TERUJI | smoke 05 |
| 26 | `POST /api/v1/orders` | TERDAFTAR | butuh Garage untuk file cetak |
| 27 | `POST /api/v1/orders/:id/files` | TERDAFTAR | butuh Garage |
| 28 | `GET /api/v1/orders` | TERUJI | manual (admin, super_admin, customer) |
| 29 | `GET /api/v1/orders/:id` | TERUJI | manual |
| 30 | `PATCH /api/v1/orders/:id/cancel` | TERDAFTAR | aturan status diuji unit |
| 31 | `GET /api/v1/order-files/:id` | TERDAFTAR | butuh Garage |
| 32 | `POST /api/v1/orders/:id/payment` | TERDAFTAR | butuh Garage |
| 33 | `GET /api/v1/payments` | TERDAFTAR | — |
| 34 | `PATCH /api/v1/payments/:id/verify` | TERDAFTAR | — |
| 35 | `GET /api/v1/payments/:id/proof` | TERDAFTAR | butuh Garage |
| 36 | `PATCH /api/v1/orders/:id/status` | TERDAFTAR | aturan transisi diuji unit |
| 37 | `GET /api/v1/orders/:id/tracking` | TERUJI | manual |
| 38 | `GET /api/v1/notifications` | TERDAFTAR | — |
| 39 | `PATCH /api/v1/notifications/:id/read` | TERDAFTAR | — |
| 40 | `GET /api/v1/profile` | TERUJI | smoke 09 |
| 41 | `PUT /api/v1/profile` | TERUJI | smoke 09 |
| 42 | `PUT /api/v1/profile/password` | TERUJI | smoke 09 |
| 43 | `GET /api/v1/admin/users` | TERUJI | smoke 10 |
| 44 | `POST /api/v1/admin/users` | TERUJI | smoke 10 |
| 45 | `PUT /api/v1/admin/users/:id` | TERUJI | smoke 10 |
| 46 | `PATCH /api/v1/admin/users/:id/status` | TERUJI | smoke 10 |
| 47 | `DELETE /api/v1/admin/users/:id` | TERUJI | smoke 10 |
| 48 | `GET /api/v1/admin/logs` | TERUJI | smoke 10 |
| 49 | `GET /api/v1/admin/dashboard` | TERUJI | smoke 10 |

## 3. Hasil per modul

### Modul 1 — Sistem & Auth (smoke 01, lulus)

- Health, register, duplikasi email, login, pesan gagal seragam, `/me`, logout.
- Respons `forgot-password` identik untuk email dikenal/tidak dikenal.
- Reset token satu kali pakai; token terpakai dibalas 422 `ERR-RST-02`.
- Body invalid ditolak 422; tanpa token 401.

### Modul 2 — Kategori (smoke 02, lulus)

- Daftar publik terurut, akses tanpa token 401, customer 403.
- Trim input, duplikasi create/update 409, ID tidak ada 404.
- Kategori yang masih dipakai produk tidak bisa dihapus (409).

### Modul 3 — Produk

- `GET` dan `DELETE` teruji. `POST`/`PUT` dengan gambar memerlukan Garage.
- Aturan: gambar wajib saat create, maksimal 2 MB, JPG/PNG; nama unik; harga > 0.
- `MEDIA` dicatat best-effort setelah produk dibuat/diubah (diuji manual lewat repository).

### Modul 4 — Portofolio

- Kelima route terdaftar dan termuat. `GET`/`DELETE` dapat diuji tanpa storage.
- Create/update memerlukan Garage; `PORTFOLIOS.foto` kini nullable di database.

### Modul 5 — Keranjang (smoke 05, lulus)

- Hak akses customer/super_admin; admin ditolak 403.
- Penambahan qty menyatu ke baris yang sama, batas stok 400, subtotal/total number.
- IDOR update/delete milik customer lain 404.

### Modul 9 — Profil (smoke 09, lulus)

- DTO aman tanpa `passwordHash`, update strict minimal satu field.
- Password lama salah 422, password sama 422, konfirmasi tidak cocok 422.
- Token reset aktif ikut dibatalkan saat password berubah.

### Modul 10 — Super Admin (smoke 10, lulus)

- CRUD pengguna, blokir/aktifkan, token lama langsung ditolak saat akun diblokir.
- Soft delete wajib `alasanStatus`; tidak boleh menghapus/memblokir diri sendiri (409).
- Email boleh dipakai ulang setelah akun lama dihapus.
- Log aktivitas dengan filter dan dashboard terisi.

## 4. Perubahan database

- `db/02-schema.sql`: skema idempoten **32 tabel** (13 RSI + 18 miniworld + `MEDIA`), indeks unik
  (`UX_USERS_email`, `UX_MEDIA_UTAMA`, `UX_PRODUCTS_sku`, `UX_PRINT_FILES_path`,
  `UX_PAYMENTS_verified`) dan 3 trigger miniworld.
- `db/03-seed.sql`: 4 akun seed (password `Password123!`), 4 kategori, 5 produk,
  5 portofolio, transaksi contoh, dan indeks `MEDIA`.
- `db/04-seed-miniworld.sql`: data contoh 18 tabel SMBD.
- `db/05-verify.sql`: verifikasi jumlah tabel, kolom kompatibilitas, trigger, dan data.
- Backup pra-migrasi: `xpo_db_before_smdb.bak` di folder Backup bawaan SQL Server
  (`C:\Program Files\Microsoft SQL Server\MSSQL17.MSSQLSERVER03\MSSQL\Backup\`).
- Backup pasca-migrasi: `db/backup/xpo_db_after_smdb.bak`.
- Data lama dipertahankan; migrasi menambah kolom/tabel tanpa menghapus baris.

## 5. Catatan lingkungan

- Untuk menguji endpoint unggah secara penuh, jalankan Garage:

  ```powershell
  docker compose --env-file backend\.env up -d
  ```

- `RATE_LIMIT_LOGIN_MAX` pada `.env` lokal dinaikkan ke 100 agar seluruh smoke test
  (banyak login per IP) dapat berjalan. Untuk produksi gunakan nilai di `.env.example`
  (login 10, forgot-password 5, register 10).
- `sqlcmd` harus memakai `-I` (QUOTED_IDENTIFIER ON) karena skema memakai filtered index.
