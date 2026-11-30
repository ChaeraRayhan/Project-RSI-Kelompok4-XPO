# Perubahan Backend — 25 November 2026

Acuan: logika endpoint dan aturan bisnis TSD (kartu endpoint Bagian 3 dan pseudocode SP Bagian 5.1).
Nama tabel, kolom, dan enum tetap mengikuti database saat ini (13 tabel utama), bukan TSD.

Verifikasi: `tsc --noEmit` lolos (0 error), unit test 12/12 lolos.
Smoke test perlu dijalankan ulang terhadap SQL Server + Garage.

## 1. Logika bisnis (mengikuti SP TSD)

| # | Area | Sebelum | Sesudah | Acuan TSD |
|---|---|---|---|---|
| 1 | Batal pesanan | Hanya Customer/SA pemilik, status `menunggu_pembayaran`/`diterima` | Customer: miliknya, sampai `diterima`. **Admin & Super Admin: semua pesanan, sampai `dikemas`.** Bukti bayar yang masih menunggu otomatis ditolak. Bila sudah lunas, respons dan notifikasi menandai `perluRefund` (refund manual). | `sp_cancel_order`, AC-12 |
| 2 | Ubah status pesanan | `diterima` tidak bisa dipilih; pesanan belum bayar dibalas `ERR-STS-01` | `menunggu_pembayaran → diterima` boleh bila ada pembayaran `terverifikasi`; pesanan belum lunas dibalas 409 `ERR-STS-03` | `sp_update_order_status` langkah 3–4, #36 |
| 3 | Upload bukti bayar | Ditolak 409 bila masih ada bukti menunggu | Bukti lama **diganti** (UPDATE), objek lama di object storage dihapus | `sp_manage_payment` CATAT langkah 5 |
| 4 | Hapus produk | Produk yang pernah dipesan tidak bisa dihapus (409) | Produk yang pernah dipesan **diarsipkan** (`status = 'arsip'`), hilang dari katalog, keranjang dibersihkan. Produk belum dipesan tetap dihapus permanen. | #16 "produk (D atau U status)" |
| 5 | Katalog & checkout | Kolom `PRODUCTS.status` tidak dipakai | Katalog hanya produk `aktif`; produk non-aktif tidak bisa masuk keranjang atau di-checkout (409 `ERR-PSN-01`) | #12, #23, #26 |
| 6 | Blokir/hapus akun | Super Admin lain bisa diblokir/dihapus asal bukan yang terakhir | **Akun Super Admin tidak bisa diblokir/dihapus** (409 `ERR-ACC-04`); hanya Customer dan Admin | `sp_manage_account_status` langkah 2 |
| 7 | Hapus kategori | Hanya cek produk; portofolio memicu error FK | Cek produk **dan** portofolio, 409 `ERR-CNF-01` | #11 |

## 2. Bug yang diperbaiki

| # | Bug | Perbaikan |
|---|---|---|
| 1 | Tolak pembayaran dengan alasan > ~195 karakter → error 500 (pesan notifikasi melebihi `NVARCHAR(255)`) | Semua pesan notifikasi dipotong ke 255 karakter di satu tempat (`utils/notificationText.ts`) |
| 2 | `req.ip` selalu IP Nginx di produksi → rate limit login dipakai bersama semua orang, IP di audit log salah | Variabel `TRUST_PROXY` (isi `1` di belakang Nginx) |
| 3 | Login dengan email tidak terdaftar lebih cepat (bcrypt dilewati) → email bisa ditebak dari waktu respons | bcrypt tetap dijalankan dengan hash pengganti |
| 4 | Audit log belum append-only (file `02a-migrasi-tsd.sql` yang disebut dokumen tidak ada) | `db/06-audit-append-only.sql`: `DENY UPDATE, DELETE` untuk `xpo_app` |

## 3. Kode error sesuai kartu endpoint TSD

`validate()` dan `imageUpload()` sekarang menerima kode TSD per endpoint.

| Endpoint | Kode yang sekarang dipakai |
|---|---|
| POST /auth/register | `ERR-REG-01` (field kosong), `ERR-REG-02` (format) |
| POST /auth/login | `ERR-LGN-01`, `ERR-LGN-02` |
| POST /auth/forgot-password | `ERR-RST-01` |
| POST /auth/reset-password | `ERR-RST-02` (token), `ERR-RST-03` (password) |
| POST/PUT /products, /portfolios | `ERR-UGP-01` (415 format), `ERR-UGP-02` (413 ukuran), `ERR-UGP-03` (503 penyimpanan), `ERR-UGP-04` (422) |
| POST/PUT /cart | `ERR-PSN-01` (409 stok, sebelumnya 400) |
| POST /orders | `ERR-PSN-04` (metode kosong), `ERR-PSN-01` (stok / produk tidak tersedia) |
| POST /orders/{id}/files | `ERR-UFT-01` (415), `ERR-UFT-02` (413), `ERR-UFT-03` (422), `ERR-UFT-04` (503) |
| PATCH /orders/{id}/cancel | `ERR-BTL-01` (409), `ERR-BTL-02` (404), `ERR-BTL-04` (422) |
| POST /orders/{id}/payment | `ERR-PAY-01` (415), `ERR-PAY-02` (413), `ERR-PAY-03` (422), `ERR-PAY-04` (503), `ERR-PAY-05` (409) |
| PATCH /payments/{id}/verify | `ERR-VER-03` (409 sudah diproses), `ERR-VER-04` (422 alasan) |
| PATCH /orders/{id}/status | `ERR-STS-01`, `ERR-STS-03` |
| PUT /profile | `ERR-PRF-01`, `ERR-PRF-02` (no. HP) |
| PUT /profile/password | `ERR-PRF-05` |
| POST/PUT /admin/users | `ERR-ADM-02` |
| GET /products/{id} | `ERR-KTL-01` (produk tidak ada / tidak aktif) |

Format gambar yang salah sekarang dibalas **415** (sebelumnya 400).

## 4. Hasil cek keterhubungan database ↔ backend

- **Kolom:** 13 tabel utama + `MEDIA` + `PELANGGAN` + `PEGAWAI` (hasil akhir `02-schema.sql`) cocok
  dengan `src/db/schema.ts` kolom per kolom, termasuk panjang `NVARCHAR`, `NOT NULL`, dan nilai enum.
- **Foreign key:** semua penghapusan di backend sudah memperhitungkan FK
  (produk ↔ keranjang/item pesanan, kategori ↔ produk/portofolio, user = soft delete).
- **Constraint:** `CK_ORDERS_ALAMAT`, `CK_PAYMENTS_VERIFIKASI`, `UX_PAYMENTS_verified`, `CK_PAYMENTS_JUMLAH`
  dipenuhi oleh logika service (alamat wajib untuk `kirim`, `verified_by` diisi saat menolak bukti otomatis, dll).
- **Hak akses DB:** `xpo_app` hanya `db_datareader` + `db_datawriter` (tidak bisa DDL). Setelah `06-audit-append-only.sql`,
  tidak bisa UPDATE/DELETE `AUDIT_LOGS`.
- **Peringatan trigger:** backend memakai `UPDATE/INSERT ... OUTPUT` (Drizzle `.output()`). SQL Server menolak
  `OUTPUT` tanpa `INTO` pada tabel yang punya trigger. Tabel inti saat ini tidak punya trigger, jadi aman.
  **Jika nanti trigger TSD (`trg_audit_users`, dll.) ditambahkan ke tabel inti, query tersebut akan gagal.**

## 5. Hasil cek otorisasi

Ke-49 rute dibandingkan dengan Endpoint Index TSD 3.2: semuanya sama, kecuali
`PATCH /orders/{id}/cancel` yang sekarang juga terbuka untuk Admin (mengikuti `sp_cancel_order`).
Rute yang terbuka untuk "semua yang login" (`GET /orders`, `/orders/{id}`, `/tracking`, `/order-files/{id}`)
memfilter kepemilikan di service: Customer hanya melihat miliknya (lainnya 404).
Rincian per role: `HAK_AKSES.md`.

## 6. Pemisahan akun dan data orang

Permintaan dosen: tabel sistem dan miniworld dipisah. `USERS` hanya menyimpan akun,
data orang ada di `PELANGGAN` / `PEGAWAI` dengan relasi one-to-one.

| Tabel | Isi | Relasi ke USERS |
|---|---|---|
| `USERS` | email, password_hash, role, status, created_at, updated_at, deleted_at | — |
| `PELANGGAN` | nama, no_hp, alamat, tanggal_bergabung, catatan | `user_id` UNIQUE NOT NULL (setiap akun customer wajib punya) |
| `PEGAWAI` | nama, no_hp, alamat, tanggal_lahir, tanggal_masuk, jabatan, perusahaan, foto, status kerja | `user_id` UNIQUE NULL (pegawai tanpa akun tetap boleh ada) |

Alasan (normalisasi):
- Email dan password tidak berguna untuk urusan dunia nyata (mencari pegawai berdasarkan alamat,
  penggajian, cuti). Data itu sekarang hanya ada di tabel orang.
- Akun dihapus (soft delete) atau diblokir → data orang, riwayat pesanan, gaji, dan cuti tetap utuh.
  Foreign key `PELANGGAN.user_id` / `PEGAWAI.user_id` tanpa `ON DELETE CASCADE`, jadi menghapus akun
  tidak pernah ikut menghapus data orang.
- Status akun (`USERS.status`: aktif/blokir) terpisah dari status kerja (`PEGAWAI.status`: aktif/nonaktif).
- Tidak ada lagi data ganda: nama/no. HP/alamat staf dulu tersimpan dua kali (di `USERS` dan `PEGAWAI`).
- `ORDERS.user_id` tetap ke `USERS`; data pemesan diambil lewat `USERS → PELANGGAN`.

Perubahan:
- `db/02-schema.sql`: `USERS` dibuat tanpa nama/no_hp/alamat dan `PELANGGAN` dengan kolom itu.
  Bagian F (baru) untuk database lama: tambah kolom di `PELANGGAN`, pindahkan data dari `USERS`,
  buat `PEGAWAI` untuk admin/super admin yang belum punya, lalu hapus `USERS.nama/no_hp/alamat`.
- `db/03-seed.sql`: akun dibuat tanpa data orang; data orang ditulis ke `PELANGGAN` / `PEGAWAI`.
  `db/04-seed-miniworld.sql` sekarang melengkapi data pegawai/pelanggan yang sudah dibuat 03.
- Backend:
  - Registrasi: `USERS` + `PELANGGAN` dalam satu transaksi.
  - Super Admin membuat admin: `USERS` + `PEGAWAI` dalam satu transaksi.
  - `/auth/me`, `/profile`, menu kelola akun, login, JWT, dan email reset password membaca nama dari
    `PELANGGAN`/`PEGAWAI` (`src/repositories/personProfile.ts`).
  - Ubah profil menulis ke `PELANGGAN` (customer) atau `PEGAWAI` (super admin).
  - Keunikan no. HP antar akun aktif dicek di dalam transaksi (dulu indeks `UX_USERS_no_hp_active`).
    Data orang dari akun yang sudah dihapus tidak dihitung, jadi orang yang sama boleh mendaftar lagi.
- Format respons API tidak berubah (`nama`, `noHp`, `alamat` tetap ada).

## 7. Belum dikerjakan (tidak ada di TSD)

- Pembatalan otomatis pesanan yang tidak dibayar (`jobs/cancelUnpaidOrders.ts` masih kosong). Stok pesanan
  yang tidak dibayar tetap tertahan sampai dibatalkan Customer/Admin.
- Produk arsip tetap memakai namanya (indeks unik `UX_PRODUCTS_nama`), jadi produk baru tidak bisa memakai nama yang sama.

## File yang diubah

- `src/middlewares/validate.ts`, `src/validators/validationCodes.ts` (baru), `src/errors/ValidationError.ts`
- `src/middlewares/upload.ts`, `src/middlewares/errorHandler.ts`
- `src/routes/authRouter.ts`, `productRouter.ts`, `portofolioRouter.ts`, `orderRouter.ts`, `paymentRouter.ts`, `profileRouter.ts`, `adminRouter.ts`
- `src/services/orderStatusRules.ts`, `orderService.ts`, `paymentService.ts`, `productService.ts`, `cartService.ts`, `categoryService.ts`, `authService.ts`
- `src/repositories/orderRepository.ts`, `paymentRepository.ts`, `productRepository.ts`, `cartRepository.ts`, `categoryRepository.ts`, `userRepository.ts`, `notificationRepository.ts`
- `src/utils/notificationText.ts` (baru), `src/config/env.ts`, `src/index.ts`, `src/config/swagger.ts`
- `tests/unit/rules.test.ts`, `tests/smoke/05-cart.test.ts`
- `db/06-audit-append-only.sql` (baru), `backend/.env.example`
- Pemisahan akun: `db/02-schema.sql` (bagian F), `db/03-seed.sql`, `db/04-seed-miniworld.sql`,
  `src/db/schema.ts`, `src/repositories/personProfile.ts` (baru), `userRepository.ts`, `auditlogRepository.ts`,
  `orderRepository.ts`, `paymentRepository.ts`, `src/dtos/adminDto.ts`, `authService.ts`, `adminService.ts`, `profileService.ts`
