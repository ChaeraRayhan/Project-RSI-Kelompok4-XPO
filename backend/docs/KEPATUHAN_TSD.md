# Kepatuhan Backend terhadap TSD XPO (Kelompok 4)

> Pembaruan 25 November 2026: lihat `PERUBAHAN_2026-11-25.md` untuk perubahan logika endpoint dan kode error, serta `HAK_AKSES.md` untuk hak akses per role.

Dokumen ini memetakan setiap ketentuan utama TSD ke status implementasi di kode.
Status: **Terpenuhi** (sudah diimplementasikan dan dicek), **Sebagian** (ada, tetapi belum penuh),
**Deviasi** (berbeda dari TSD, dengan alasan tertulis), **Belum** (belum dikerjakan).

Verifikasi yang sudah dilakukan: `tsc --noEmit` lolos, 9 unit test aturan murni lolos,
dan smoke test jalur non-database (health 503, validasi 422, 401, 404, header keamanan).
Smoke test penuh (`tests/smoke`) memerlukan SQL Server dan Garage yang berjalan dan **belum dijalankan**.

## 1. Arsitektur dan kode (AC-01 s.d. AC-03, AC-15)

| Ketentuan | Status | Catatan / lokasi |
|---|---|---|
| AC-01 Frontend tidak mengakses DB langsung | Terpenuhi | Frontend hanya memanggil REST API. |
| AC-02 Logika bisnis di service, bukan controller/repository | Sebagian | Controller hanya parsing dan respons. Aturan transisi dan pembatalan pesanan dipindah ke `services/orderStatusRules.ts`. Repository masih menjalankan transaksi dan cek stok. |
| AC-03 Envelope `{status, data, message, errors}` | Terpenuhi | `utils/response.ts`. Error menambah `error_code`. |
| AC-15 TypeScript strict | Terpenuhi | `tsconfig.json` strict. |

## 2. Keamanan (AC-04 s.d. AC-13)

| Ketentuan | Status | Catatan / lokasi |
|---|---|---|
| AC-04 JWT kedaluwarsa 24 jam, `expires_in: 86400` | Terpenuhi | `config/env.ts`, default `24h`. |
| AC-05 bcrypt cost ≥ 12 | Terpenuhi | Kode dan seed (`$2b$12$`). Hash lama cost 10 sudah diganti. |
| AC-06 Validasi input server-side, Zod | Terpenuhi | Semua endpoint memakai `validate()`, `.strict()` menolak field asing. |
| AC-07 Upload: JPG/PNG, cek magic bytes, nama acak, bucket privat | Sebagian | Validasi dan nama acak sudah ada. Batas ukuran lihat bagian Deviasi D-3. |
| AC-08 Transaksi untuk operasi multi-tabel | Terpenuhi | Pesanan, pembatalan, verifikasi pembayaran, update status user. |
| AC-09 Audit log append-only | Terpenuhi (perlu migrasi) | `db/06-audit-append-only.sql` menjalankan `DENY UPDATE, DELETE` untuk `xpo_app`. Skrip harus dijalankan setelah `02-schema.sql`. |
| AC-10 Status akun dicek di DB setiap request | Terpenuhi | `middlewares/auth.ts`. Token tidak mengandung status. |
| AC-11 Pesan error generik tanpa detail teknis | Terpenuhi | Login gagal dan blokir memakai pesan yang sama. 500 hanya memberi pesan umum; detail ke log server. |
| AC-12 Rate limit login/register/lupa password | Terpenuhi | `routes/authRouter.ts`, respons `ERR-RATE-01`. |
| AC-13 Tidak ada secret di repositori | Terpenuhi (perlu tindakan Anda) | `.gitignore` root dan backend mengecualikan `.env`. `db/01` tidak lagi berisi password. **Secret lama di `.env` dan password DB lama harus dirotasi** karena pernah ada di zip. |

## 3. Header dan transport (TSD 6.2)

| Ketentuan | Status | Catatan |
|---|---|---|
| HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy | Terpenuhi | `middlewares/securityHeaders.ts`. |
| Redirect HTTP ke HTTPS | Belum | Diserahkan ke reverse proxy (TLS termination). Perlu dikonfigurasi saat deploy. |
| Sanitasi teks bebas (XSS) | Terpenuhi | `utils/sanitize.ts` untuk deskripsi, catatan, alasan. Output React di-escape di frontend. |

## 4. Endpoint (ringkasan)

| # | Endpoint | Status | Catatan |
|---|---|---|---|
| 1 | GET `/api/v1/health` | Terpenuhi | 200 `Server aktif`; 503 `ERR-SYS-01` jika DB tidak terjangkau. |
| 2–7 | Auth: register, login, logout, me, lupa, reset | Terpenuhi | `me` mengambil data dari DB. Register menolak email/HP duplikat (`ERR-REG-03`). |
| 8–11 | Kategori | Terpenuhi | Kategori memiliki `deskripsi` (migrasi). |
| 12–16 | Produk | Terpenuhi | Nama unik, harga > 0, gambar wajib saat create (`ERR-UGP-04`), gambar maks 2 MB, harga null untuk tamu. |
| 17–21 | Portofolio | Terpenuhi (baru) | Sebelumnya **tidak ada sama sekali**. Sekarang router, controller, service, repository, validator sudah dibuat dan dipasang. |
| 22–26 | Keranjang dan pesanan | Terpenuhi | Field `catatan` disimpan di log status awal. |
| 27 | Upload foto cetak | Terpenuhi | Field `file_foto`, `ukuran_cetak`, `jenis_kertas`, `jumlah_cetak` disimpan (migrasi). `orderItemId` opsional (default item pertama). |
| 28–30 | Pesanan list/detail/batal | Terpenuhi | Batal wajib `alasan`. Admin **dan Super Admin** melihat seluruh pesanan; customer hanya miliknya. Super Admin juga dapat bertransaksi, sehingga pesanannya sendiri tampil di daftar yang sama. |
| 31 | GET file cetak | Terpenuhi | Mengembalikan URL bertanda tangan 300 detik, bukan isi file. Akses staf dicatat `DATA_EXPORTED`. |
| 32–35 | Pembayaran | Terpenuhi | Bukti: field `bukti_pembayaran`. Bukti dikembalikan sebagai URL bertanda tangan. `jumlahBayar` opsional, bila diisi harus sama dengan total (`ERR-PAY-06`). |
| 36–38 | Status pesanan, notifikasi | Terpenuhi | |
| 39–47 | Profil dan admin user | Terpenuhi | Update admin wajib `emailVerifikasi` dan `passwordVerifikasi` Super Admin (`ERR-ADM-01`). Perubahan role dicatat `ROLE_CHANGED`. Super Admin terakhir dilindungi (`ERR-ADM-04`). Blokir dan hapus wajib alasan. |
| 48 | Log audit | Terpenuhi | Filter `aktivitas`, `id_user`, `tanggal_mulai`, `tanggal_akhir`. |
| 49 | Dashboard | Terpenuhi | Mencatat `ADMIN_PANEL_ACCESS`. Ada bagian `sistem` (status server, DB, uptime). |

## 5. Pagination (TSD 7.2)

Query `page` dan `per_page` (default 15, maksimum 100). Respons memiliki `meta`
dengan `current_page`, `per_page`, `total`, `last_page`. Parameter lama `limit` tidak lagi dipakai di API;
di dalam kode tetap dipetakan ke `limit`.

## 6. Audit event (TSD 6.2)

Nama event sudah disesuaikan: `LOGIN_SUCCESS`, `LOGIN_FAILED`, `LOGOUT`, `USER_CREATED`, `USER_UPDATED`,
`USER_DELETED`, `USER_STATUS_CHANGED`, `ROLE_CHANGED`, `DATA_EXPORTED`, `ADMIN_PANEL_ACCESS`,
`AKSES_DITOLAK`, `PORTFOLIO_CREATE/UPDATE/DELETE`, `PASSWORD_CHANGE`, dan event pesanan/pembayaran yang sudah ada.

## 7. Basis data

| Ketentuan | Status |
|---|---|
| Skema fisik | **13 tabel RSI + 18 tabel miniworld + 1 tabel `MEDIA` = 32 tabel** di `dbo` (satu database, dipisah logis sistem/bersama/miniworld). |
| Kolom TSD yang belum ada (`deskripsi` kategori, `spesifikasi` produk, kolom cetak, `category_id` portofolio) | Terpenuhi lewat `db/02-schema.sql` (idempoten). |
| Kolom tambahan SMBD | `CATEGORIES.foto`, `PRODUCTS.sku/status`, `PRINT_FILES.mime_type`, `PORTFOLIOS.foto` nullable, dan 18 tabel miniworld. |
| Foto/Garage | Kolom tunggal (`foto`, `path_file`, `bukti_path`) menyimpan object key. `MEDIA` menjadi indeks banyak foto; backend mencatatnya best-effort sesuai skema. Garage menyimpan key dengan prefix `public/` atau `private/`. |
| Unik: nama produk, no_hp akun aktif, email aktif | Terpenuhi lewat `db/02-schema.sql`. |
| Stored procedure (TSD Bagian 5) | **Deviasi D-1**, lihat di bawah. |
| Trigger | 3 trigger miniworld: `TR_CUTI_OVERLAP`, `TR_JURNAL_BALANCE`, `TR_DETAIL_JURNAL_BALANCE`. Tabel inti RSI tidak memakai trigger; audit dijalankan di backend (TSD 5.4). |

### 7.1 Pembagian RSI dan SMBD

- **RSI (49 endpoint):** `USERS`, `PASSWORD_RESET_TOKENS`, `AUDIT_LOGS`, `CATEGORIES`, `PRODUCTS`, `PORTFOLIOS`, `CART_ITEMS`, `ORDERS`, `ORDER_ITEMS`, `PRINT_FILES`, `PAYMENTS`, `ORDER_STATUS_LOGS`, `NOTIFICATIONS`.
- **SMBD-only (18 tabel):** `PELANGGAN`, `PEGAWAI`, `PERUSAHAAN`, `MITRA`, `KONTRAK_MITRA`, `EKSPEDISI`, `ASET`, `GUDANG`, `BAHAN`, `STOK_GUDANG`, `MUTASI_STOK`, `PROSES_PENGIRIMAN`, `CUTI`, `PENGGAJIAN`, `PENGATURAN_KEUANGAN`, `JURNAL`, `PAJAK`, `DETAIL_JURNAL`.
- **Penghubung:** `PELANGGAN.user_id` → `USERS.id`; `PROSES_PENGIRIMAN.order_id` → `ORDERS.id`; `PEGAWAI.user_id` → `USERS.id` (opsional). Tidak ada tabel inti yang bergantung pada miniworld.

## 8. Deviasi yang disengaja

- **D-1 Stored procedure tidak diimplementasikan.** Logika yang di TSD ada di SP (`sp_buat_pesanan`,
  `sp_update_order_status`, dll.) dijalankan di service dan repository dalam transaksi Drizzle
  dengan isolasi serializable bila perlu. Alasan: kode dan test sudah dibangun di atas pola ini, dan
  mengubahnya ke T-SQL menambah risiko besar. Jika dosen mewajibkan SP, ini perlu pekerjaan tersendiri.
- **D-2 Nama field JSON** tetap mengikuti kode yang sudah ada (camelCase: `noHp`, `categoryId`, `qty`,
  `metodePengambilan`, `alasanStatus`, `emailVerifikasi`; `id` alih-alih `id_user`). Mengubahnya akan
  merusak frontend dan smoke test. Nama di TSD dan di kode berbeda, dan ini perlu diselaraskan
  satu arah. Pengecualian: nilai enum dan field pagination/envelope sudah mengikuti TSD.
- **D-3 Batas ukuran file.** AC-07 menyebut 5 MB untuk foto cetak dan bukti bayar, tetapi endpoint #27,
  #32 dan CHECK di DB menyebut 20 MB. Kode mengikuti 20 MB (`UPLOAD_MAX_PRINT_FILE_MB`).
  Gambar produk 2 MB dan portofolio 10 MB mengikuti endpoint #14 dan #19.
- **D-4 Enum yang berbeda antara TSD dan kode.** `metodePengambilan` memakai `kirim/ambil` (sesuai tabel
  DB dan CHECK), bukan `delivery/ambil_di_tempat`. Metode pembayaran `QRIS/transfer`, bukan
  `qris/transfer_bank`. Keputusan verifikasi `terverifikasi/ditolak`, bukan `lunas/ditolak`.
  Status akun `aktif/blokir`, bukan `aktif/terblokir`. Perlu keputusan dosen: ubah TSD atau ubah kode.
- **D-5 JWT payload** memakai `sub` (standar JWT), bukan `user_id`.

## 9. Yang masih perlu dilakukan sebelum produksi

1. Jalankan `db/00-setup.sql`, `db/01-create-database-and-user.sql`, `db/02-schema.sql`,
   `db/03-seed.sql`, `db/04-seed-miniworld.sql`, lalu `db/05-verify.sql`, dan ganti password dev.
   Gunakan `sqlcmd -I` atau SSMS (QUOTED_IDENTIFIER ON) karena ada filtered index.
2. Jalankan smoke test penuh terhadap SQL Server dan Garage.
3. Rotasi JWT secret, password DB, password SMTP, dan kredensial object storage yang pernah ada di zip.
4. Konfigurasi HTTPS dan redirect di reverse proxy.
5. Swagger (`/docs`) sudah diperbarui: 35 path dan 49 operasi, tervalidasi dengan swagger-parser. Setiap perubahan endpoint berikutnya harus ikut diperbarui di `src/config/swagger.ts`.
