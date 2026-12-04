# XPO — RSI + SMBD

Proyek ini menggabungkan dua tugas:

- **RSI (Rekayasa Sistem Informasi):** aplikasi XPO dengan **49 endpoint** yang sudah disepakati dosen.
- **SMBD (Sistem Manajemen Basis Data):** database fisik **13 tabel RSI + 18 tabel miniworld + 1 tabel `MEDIA` = 32 tabel**.

Aplikasi RSI adalah **subset** dari database SMBD. Backend hanya mengakses 13 tabel inti;
18 tabel miniworld (mitra, aset, gudang, SDM, keuangan) adalah kebutuhan SMBD dan tidak diekspos API.

## Struktur

```
D:\project-rsi-xpo
├─ backend\            Express 5 + Drizzle + SQL Server + Garage
│  ├─ src\             98 file sumber
│  ├─ tests\           unit + smoke test
│  ├─ docs\            KEPATUHAN_TSD.md, hasil-verifikasi.md
│  └─ .env             konfigurasi lokal (jangan di-commit)
├─ db\
│  ├─ 00-setup.sql
│  ├─ 01-create-database-and-user.sql
│  ├─ 02-schema.sql           32 tabel, idempoten
│  ├─ 03-seed.sql             data inti RSI + MEDIA
│  ├─ 04-seed-miniworld.sql   data contoh 18 tabel SMBD
│  ├─ 05-verify.sql           verifikasi skema & data
│  ├─ 06-audit-append-only.sql audit log tidak bisa diubah/dihapus
│  ├─ 07-subkategori-produk.sql kolom PRODUCTS.subkategori + isi otomatis dari nama produk
│  └─ backup\                 backup database (sebelum & sesudah migrasi)
└─ docker-compose.yml   Garage (butuh Docker)
```

## 1. Database

Database yang dipakai: **SQL Server instance `MSSQLSERVER03`, port 1433**, database `xpo_db`.

Urutan eksekusi (SSMS atau `sqlcmd`):

```powershell
sqlcmd -S .\MSSQLSERVER03 -E -C -I -i db\00-setup.sql
sqlcmd -S .\MSSQLSERVER03 -E -C -I -i db\01-create-database-and-user.sql
sqlcmd -S .\MSSQLSERVER03 -E -C -I -i db\02-schema.sql
sqlcmd -S .\MSSQLSERVER03 -E -C -I -i db\03-seed.sql
sqlcmd -S .\MSSQLSERVER03 -E -C -I -i db\04-seed-miniworld.sql
sqlcmd -S .\MSSQLSERVER03 -E -C -I -i db\05-verify.sql
sqlcmd -S .\MSSQLSERVER03 -E -C -I -i db\06-audit-append-only.sql
sqlcmd -S .\MSSQLSERVER03 -E -C -I -i db\07-subkategori-produk.sql
```

> `02-schema.sql` bagian F memisahkan **akun** (`USERS`: email, password, role, status)
> dari **data orang** (`PELANGGAN` untuk customer, `PEGAWAI` untuk admin/super admin).
> Pada database lama, bagian ini memindahkan nama/no. HP/alamat dari `USERS` lalu menghapus
> kolomnya. Aman dijalankan ulang.

> `-I` wajib untuk `sqlcmd` karena skema memakai **filtered index**
> (`UX_USERS_email`, `UX_MEDIA_UTAMA`, `UX_PAYMENTS_verified`, `UX_PRODUCTS_sku`).
> Di SSMS, `QUOTED_IDENTIFIER` sudah ON secara default.

Hasil yang diharapkan: **32 tabel**, 3 trigger miniworld, dan data contoh.
Login aplikasi: `xxx` (password ada di `db\01-create-database-and-user.sql` lokal masing-masing; samakan dengan `DB_PASSWORD` di `backend\.env`).

Akun seed (password semua: `XXXX`):

| Email | Role |
|---|---|
| `superadmin@gmail.com` | `super_admin` |
| `admin@gmail.com` | `admin` |
| `stiven@gmail.com` | `customer` |
| `olivia@gmail.com` | `customer` |

## 2. Backend

```powershell
cd D:\Project-RSI-Kelompok4-XPO\backend
npm install
npm run dev
```

- API: `http://localhost:3001/api/v1`
- Swagger: `http://localhost:3001/docs`
- Health: `GET http://localhost:3001/api/v1/health`

`.env` sudah diisi untuk database lokal. Untuk produksi, ganti `JWT_SECRET`,
password DB, dan kredensial Garage.

## 3. Garage

Upload foto/berkas disimpan di Garage, yang menyediakan S3 API. Jalankan:

```powershell
docker compose --env-file backend\.env up -d
```

Garage membuat bucket default sesuai `GARAGE_BUCKET` (default `xpo-files`).
Kredensial S3 diambil dari `GARAGE_ACCESS_KEY` dan `GARAGE_SECRET_KEY`; variabel
`MINIO_ACCESS_KEY` dan `MINIO_SECRET_KEY` lama tetap didukung untuk `.env` lokal.
UI administrasi Garage tersedia di `http://localhost:3903`. Atur `GARAGE_ADMIN_TOKEN`
ke token hex acak 32 byte di `backend\.env` (cara membuatnya ada di `.env.example`);
port UI hanya di-bind ke localhost. Untuk mengganti token, jalankan ulang dengan
`docker compose --env-file backend\.env up -d --force-recreate garage`.
Foto publik katalog/portofolio disajikan melalui `/media/public`; berkas pembayaran
dan cetak memakai URL bertanda tangan yang hanya dibuat setelah otorisasi.

Jika Docker/Garage tidak tersedia, server tetap berjalan; endpoint upload gagal dengan
`503 Penyimpanan file tidak tersedia`.

Kolom `foto`, `path_file`, dan `bukti_path` menyimpan **object key**, bukan URL penuh.
Di Garage, key dipisahkan dengan prefix `public/` dan `private/`; tabel `MEDIA` tetap
mencatat bucket logis `public`/`private` sesuai skema backend.

## 4. 49 endpoint

48 route bisnis + `GET /api/v1/health` = **49**. Tidak ada route baru untuk tabel miniworld.

| Grup | Jumlah |
|---|---:|
| Health | 1 |
| Auth | 6 |
| Categories | 4 |
| Products | 5 |
| Portfolios | 5 |
| Cart | 4 |
| Orders + file cetak | 8 |
| Order-files | 1 |
| Payments | 3 |
| Notifications | 2 |
| Profile | 3 |
| Admin | 7 |
| **Total** | **49** |

## 5. Perubahan dari backend ZIP awal

1. **Super Admin melihat semua pesanan + pesanannya sendiri** (`orderService.ts`).
   Sebelumnya hanya `admin` yang melihat semua.
2. **Drizzle schema diselaraskan dengan SMBD:** `CATEGORIES.foto`, `PRODUCTS.sku/status`,
   `PRINT_FILES.mime_type`, `PORTFOLIOS.foto` nullable, dan tabel `MEDIA`.
3. **`MEDIA` dicatat saat upload** produk, portofolio, bukti pembayaran, dan file cetak.
   Kegagalan mencatat `MEDIA` tidak menggagalkan endpoint.
4. **Seed diperbaiki:** hash password `XXX` valid (bcrypt cost 12), ...
5. **Dokumen:** `backend/docs/KEPATUHAN_TSD.md` diperbarui (32 tabel, pembagian RSI/SMBD,
   aturan Super Admin).

## 6. Verifikasi

```powershell
cd D:\Project-RSI-Kelompok4-XPO\backend
npx tsc --noEmit
npx tsx --test tests/unit/rules.test.ts
npm run test:smoke
```

Hasil terakhir: `tsc` 0 error, unit test 9/9, smoke test 6/6.
Smoke test membutuhkan SQL Server yang berjalan; bagian unggah gambar tetap memerlukan Garage,
sedangkan tes kategori/keranjang memakai fixture repository agar tidak bergantung pada object storage.
Rincian ada di `backend/docs/hasil-verifikasi.md`.

Catatan: `.env` lokal memakai `RATE_LIMIT_LOGIN_MAX=100` agar smoke test tidak terkena 429.
Untuk produksi, gunakan nilai pada `.env.example`.

## 7. Catatan desain

- Satu database `dbo`, bukan dua database/schema terpisah, karena Drizzle mengarah ke `dbo`.
- Arah foreign key hanya **miniworld → core**. Semua tabel SMBD boleh kosong dan 49 endpoint tetap jalan.
- Tidak ada `NOT NULL` baru tanpa default pada tabel inti yang dapat memutus backend.
- Stored procedure TSD Bagian 5 tidak dibuat; logika transaksi dijalankan di service Drizzle
  (deviasi D-1 yang sudah didokumentasikan).

## 8. Notes

- Jalankan `git pull` pada branch masing-masing sebelum mulai mengedit.
- Cek `git config user.email` sebelum commit, harus sama dengan email di akun GitHub.
- Path `D:\...` pada dokumen ini hanya contoh, sesuaikan dengan lokasi folder di laptop masing-masing.