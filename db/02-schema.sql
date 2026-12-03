/* =========================================================
   XPO_SCHEMA_TERPADU_FIXED.SQL
   Database XPO - 13 tabel RSI + 18 tabel miniworld + 1 tabel MEDIA (32 total)
   Satu database (dbo), dipisah logis: sistem / bersama / miniworld

   PEMISAHAN LOGIS (bukan database/schema terpisah):
   A. SISTEM (akun & keamanan)
      USERS, PASSWORD_RESET_TOKENS, AUDIT_LOGS
      -> Data akun/login (email, password_hash, role, status)
         TIDAK dimasukkan ke tabel miniworld.
      -> Miniworld terhubung lewat key, bukan atribut salinan:
         PELANGGAN.user_id -> USERS.id

   B. TRANSAKSI BERSAMA (dipakai backend & miniworld)
      CATEGORIES, PRODUCTS, PORTFOLIOS, CART_ITEMS, ORDERS,
      ORDER_ITEMS, PRINT_FILES, PAYMENTS, ORDER_STATUS_LOGS,
      NOTIFICATIONS

   C. MINIWORLD (operasional)
      PELANGGAN, PEGAWAI, PERUSAHAAN, MITRA, KONTRAK_MITRA,
      EKSPEDISI, ASET, GUDANG, BAHAN, STOK_GUDANG, MUTASI_STOK,
      PROSES_PENGIRIMAN, CUTI, PENGGAJIAN, PENGATURAN_KEUANGAN,
      JURNAL, PAJAK, DETAIL_JURNAL

   KUNCI PENGHUBUNG SISTEM <-> MINIWORLD:
      USERS.id        <- PELANGGAN.user_id
      ORDERS.id       <- PROSES_PENGIRIMAN.order_id
      USERS.id        <- ORDERS.user_id (transaksi milik akun)
      PEGAWAI berdiri sendiri (bukan akun login)

   KOMPATIBILITAS BACKEND (49 endpoint tetap jalan):
   Kolom yang wajib ada dan sudah disertakan:
      - CATEGORIES.deskripsi
      - PRODUCTS.spesifikasi
      - PORTFOLIOS.foto
      - PRINT_FILES.ukuran_cetak, jenis_kertas, jumlah_cetak
   Semua tabel tetap di schema dbo karena Drizzle mengacu ke dbo.

   FOTO / MINIO:
   - Kolom foto tunggal (foto, path_file, bukti_path) menyimpan
     OBJECT KEY MinIO, bukan URL penuh.
   - Untuk BANYAK foto per data dipakai tabel MEDIA
     (entitas + entitas_id + bucket + object_key).
   - Bucket: public (katalog/portofolio) dan private (bukti bayar,
     file cetak pelanggan). Akses private lewat presigned URL.
   ========================================================= */

USE xpo_db;
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

/* =========================================================
   A. SISTEM
   ========================================================= */

-- A1. USERS
-- Akun login saja. Data orang (nama, no. HP, alamat) ada di PELANGGAN
-- (customer) atau PEGAWAI (admin/super admin), relasi one-to-one lewat user_id.
IF OBJECT_ID('dbo.USERS', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.USERS (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        email NVARCHAR(100) NOT NULL,
        password_hash NVARCHAR(255) NOT NULL,
        role NVARCHAR(20) NOT NULL DEFAULT ('customer')
            CHECK (role IN ('customer', 'admin', 'super_admin')),
        status NVARCHAR(10) NOT NULL DEFAULT ('aktif')
            CHECK (status IN ('aktif', 'blokir')),
        created_at DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
        updated_at DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
        deleted_at DATETIME2(0) NULL
    );

    CREATE UNIQUE INDEX UX_USERS_email
    ON dbo.USERS(email)
    WHERE deleted_at IS NULL;
END;
GO

-- A2. PASSWORD_RESET_TOKENS
IF OBJECT_ID('dbo.PASSWORD_RESET_TOKENS', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.PASSWORD_RESET_TOKENS (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        user_id INT NOT NULL,
        token_hash NVARCHAR(64) NOT NULL,
        expires_at DATETIME2(0) NOT NULL,
        used BIT NOT NULL DEFAULT (0),
        created_at DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
        FOREIGN KEY (user_id) REFERENCES dbo.USERS(id) ON DELETE CASCADE
    );

    CREATE INDEX IX_PRT_hash
    ON dbo.PASSWORD_RESET_TOKENS(token_hash);
END;
GO

-- A3. AUDIT_LOGS
IF OBJECT_ID('dbo.AUDIT_LOGS', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.AUDIT_LOGS (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        user_id INT NULL,
        action NVARCHAR(50) NOT NULL,
        target_table NVARCHAR(50) NULL,
        target_id INT NULL,
        metadata NVARCHAR(MAX) NULL,
        created_at DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
        FOREIGN KEY (user_id) REFERENCES dbo.USERS(id)
    );

    CREATE INDEX IX_AUDIT_LOGS_created
    ON dbo.AUDIT_LOGS(created_at DESC);
END;
GO

/* =========================================================
   B. TRANSAKSI BERSAMA
   ========================================================= */

-- B1. CATEGORIES
IF OBJECT_ID('dbo.CATEGORIES', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.CATEGORIES (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        nama NVARCHAR(100) NOT NULL UNIQUE,
        deskripsi NVARCHAR(255) NULL
    );
END;
GO

-- B2. PRODUCTS
IF OBJECT_ID('dbo.PRODUCTS', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.PRODUCTS (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        category_id INT NOT NULL,
        nama NVARCHAR(100) NOT NULL,
        deskripsi NVARCHAR(500) NULL,
        spesifikasi NVARCHAR(1000) NULL,
        harga DECIMAL(12,2) NOT NULL CHECK (harga >= 0),
        stok INT NOT NULL DEFAULT (0)
            CHECK (stok BETWEEN 0 AND 9999),
        foto NVARCHAR(255) NULL,
        created_at DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
        updated_at DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
        FOREIGN KEY (category_id) REFERENCES dbo.CATEGORIES(id)
    );

    CREATE INDEX IX_PRODUCTS_category
    ON dbo.PRODUCTS(category_id);
END;
GO

-- B3. PORTFOLIOS
-- Catatan: kolom foto dipertahankan agar backend portofolio tetap jalan.
IF OBJECT_ID('dbo.PORTFOLIOS', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.PORTFOLIOS (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        category_id INT NOT NULL,
        judul NVARCHAR(100) NOT NULL,
        deskripsi NVARCHAR(500) NULL,
        foto NVARCHAR(255) NULL,
        created_at DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
        updated_at DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
        FOREIGN KEY (category_id) REFERENCES dbo.CATEGORIES(id)
    );

    CREATE INDEX IX_PORTFOLIOS_category
    ON dbo.PORTFOLIOS(category_id);
END;
GO

-- B4. CART_ITEMS
IF OBJECT_ID('dbo.CART_ITEMS', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.CART_ITEMS (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        user_id INT NOT NULL,
        product_id INT NOT NULL,
        qty INT NOT NULL DEFAULT (1) CHECK (qty > 0),
        created_at DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
        CONSTRAINT UQ_CART_ITEMS_user_product UNIQUE(user_id, product_id),
        FOREIGN KEY (user_id) REFERENCES dbo.USERS(id) ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES dbo.PRODUCTS(id)
    );
END;
GO

-- B5. ORDERS
IF OBJECT_ID('dbo.ORDERS', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.ORDERS (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        nomor_pesanan NVARCHAR(30) NOT NULL UNIQUE,
        user_id INT NOT NULL,
        total_harga DECIMAL(12,2) NOT NULL CHECK (total_harga >= 0),
        status NVARCHAR(25) NOT NULL DEFAULT ('menunggu_pembayaran')
            CHECK (status IN (
                'menunggu_pembayaran','diterima','dikemas',
                'dikirim','siap_diambil','selesai','dibatalkan'
            )),
        metode_pengambilan NVARCHAR(10) NOT NULL
            CHECK (metode_pengambilan IN ('kirim','ambil')),
        alamat_kirim NVARCHAR(255) NULL,
        alasan_batal NVARCHAR(255) NULL,
        created_at DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
        updated_at DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
        FOREIGN KEY (user_id) REFERENCES dbo.USERS(id)
    );

    CREATE INDEX IX_ORDERS_user ON dbo.ORDERS(user_id);
    CREATE INDEX IX_ORDERS_status ON dbo.ORDERS(status);
END;
GO

-- B6. ORDER_ITEMS
IF OBJECT_ID('dbo.ORDER_ITEMS', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.ORDER_ITEMS (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        order_id INT NOT NULL,
        product_id INT NOT NULL,
        qty INT NOT NULL CHECK (qty > 0),
        harga_satuan DECIMAL(12,2) NOT NULL,
        FOREIGN KEY (order_id) REFERENCES dbo.ORDERS(id) ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES dbo.PRODUCTS(id)
    );

    CREATE INDEX IX_ORDER_ITEMS_order
    ON dbo.ORDER_ITEMS(order_id);
END;
GO

-- B7. PRINT_FILES
IF OBJECT_ID('dbo.PRINT_FILES', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.PRINT_FILES (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        order_item_id INT NOT NULL,
        jenis_layanan NVARCHAR(20) NOT NULL
            CHECK (jenis_layanan IN ('pas_foto','cetak_foto_besar','stiker')),
        nama_asli NVARCHAR(255) NOT NULL,
        path_file NVARCHAR(255) NOT NULL,
        ukuran_byte INT NOT NULL
            CHECK (ukuran_byte BETWEEN 1 AND 20971520),
        ukuran_cetak NVARCHAR(50) NULL,
        jenis_kertas NVARCHAR(50) NULL,
        jumlah_cetak INT NULL,
        created_at DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
        FOREIGN KEY (order_item_id)
            REFERENCES dbo.ORDER_ITEMS(id) ON DELETE CASCADE
    );
END;
GO

-- B8. PAYMENTS
IF OBJECT_ID('dbo.PAYMENTS', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.PAYMENTS (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        order_id INT NOT NULL,
        metode NVARCHAR(10) NOT NULL CHECK (metode IN ('QRIS','transfer')),
        jumlah DECIMAL(12,2) NOT NULL,
        bukti_path NVARCHAR(255) NOT NULL,
        status NVARCHAR(15) NOT NULL DEFAULT ('menunggu')
            CHECK (status IN ('menunggu','terverifikasi','ditolak')),
        catatan NVARCHAR(255) NULL,
        verified_by INT NULL,
        verified_at DATETIME2(0) NULL,
        created_at DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
        FOREIGN KEY (order_id) REFERENCES dbo.ORDERS(id),
        FOREIGN KEY (verified_by) REFERENCES dbo.USERS(id)
    );

    CREATE INDEX IX_PAYMENTS_order ON dbo.PAYMENTS(order_id);
    CREATE INDEX IX_PAYMENTS_status ON dbo.PAYMENTS(status);
END;
GO

-- B9. ORDER_STATUS_LOGS
IF OBJECT_ID('dbo.ORDER_STATUS_LOGS', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.ORDER_STATUS_LOGS (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        order_id INT NOT NULL,
        status NVARCHAR(25) NOT NULL
            CHECK (status IN (
                'menunggu_pembayaran','diterima','dikemas',
                'dikirim','siap_diambil','selesai','dibatalkan'
            )),
        catatan NVARCHAR(255) NULL,
        updated_by INT NULL,
        created_at DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
        FOREIGN KEY (order_id) REFERENCES dbo.ORDERS(id) ON DELETE CASCADE,
        FOREIGN KEY (updated_by) REFERENCES dbo.USERS(id)
    );

    CREATE INDEX IX_OSL_order ON dbo.ORDER_STATUS_LOGS(order_id);
END;
GO

-- B10. NOTIFICATIONS
IF OBJECT_ID('dbo.NOTIFICATIONS', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.NOTIFICATIONS (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        user_id INT NOT NULL,
        order_id INT NULL,
        pesan NVARCHAR(255) NOT NULL,
        sudah_dibaca BIT NOT NULL DEFAULT (0),
        created_at DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
        FOREIGN KEY (user_id) REFERENCES dbo.USERS(id) ON DELETE CASCADE,
        FOREIGN KEY (order_id) REFERENCES dbo.ORDERS(id)
    );

    CREATE INDEX IX_NOTIFICATIONS_user
    ON dbo.NOTIFICATIONS(user_id, sudah_dibaca);
END;
GO

/* =========================================================
   C. MINIWORLD
   Data identitas pelanggan tetap di USERS; PELANGGAN hanya
   profil miniworld yang terhubung lewat user_id.
   ========================================================= */

-- C1. PELANGGAN
IF OBJECT_ID('dbo.PELANGGAN', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.PELANGGAN (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        user_id INT NOT NULL UNIQUE,
        tanggal_bergabung DATE NOT NULL DEFAULT (CONVERT(DATE, GETDATE())),
        catatan NVARCHAR(255) NULL,
        nama NVARCHAR(100) NOT NULL,
        no_hp NVARCHAR(20) NOT NULL,
        alamat NVARCHAR(255) NULL,
        FOREIGN KEY (user_id) REFERENCES dbo.USERS(id)
    );
END;
GO

-- C2. PEGAWAI
IF OBJECT_ID('dbo.PEGAWAI', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.PEGAWAI (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        nama NVARCHAR(100) NOT NULL,
        tanggal_lahir DATE NULL,
        no_hp NVARCHAR(20) NULL,
        alamat NVARCHAR(255) NULL,
        tanggal_masuk DATE NOT NULL,
        status NVARCHAR(15) NOT NULL DEFAULT ('aktif')
            CHECK (status IN ('aktif', 'nonaktif')),
        level_pegawai NVARCHAR(30) NULL,
        spesialisasi NVARCHAR(100) NULL
    );
END;
GO

-- C3. PERUSAHAAN
IF OBJECT_ID('dbo.PERUSAHAAN', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.PERUSAHAAN (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        nama_perusahaan NVARCHAR(150) NOT NULL,
        npwp NVARCHAR(30) NULL UNIQUE,
        alamat NVARCHAR(255) NULL,
        no_hp NVARCHAR(20) NULL,
        email NVARCHAR(100) NULL
    );
END;
GO

-- C4. MITRA
IF OBJECT_ID('dbo.MITRA', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.MITRA (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        nama_mitra NVARCHAR(150) NOT NULL,
        jenis_mitra NVARCHAR(50) NOT NULL,
        nama_kontak NVARCHAR(100) NULL,
        no_hp NVARCHAR(20) NULL,
        email NVARCHAR(100) NULL,
        alamat NVARCHAR(255) NULL,
        status NVARCHAR(15) NOT NULL DEFAULT ('aktif')
            CHECK (status IN ('aktif', 'nonaktif'))
    );
END;
GO

-- C5. KONTRAK_MITRA
IF OBJECT_ID('dbo.KONTRAK_MITRA', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.KONTRAK_MITRA (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        mitra_id INT NOT NULL,
        nomor_kontrak NVARCHAR(50) NOT NULL UNIQUE,
        jenis_layanan NVARCHAR(100) NOT NULL,
        tanggal_mulai DATE NOT NULL,
        tanggal_berakhir DATE NULL,
        nilai_kontrak DECIMAL(14,2) NULL
            CHECK (nilai_kontrak IS NULL OR nilai_kontrak >= 0),
        status NVARCHAR(20) NOT NULL DEFAULT ('aktif')
            CHECK (status IN ('draft', 'aktif', 'berakhir', 'dibatalkan')),
        keterangan NVARCHAR(255) NULL,
        FOREIGN KEY (mitra_id) REFERENCES dbo.MITRA(id)
    );
END;
GO

-- C6. EKSPEDISI
IF OBJECT_ID('dbo.EKSPEDISI', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.EKSPEDISI (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        nama_ekspedisi NVARCHAR(100) NOT NULL,
        no_hp NVARCHAR(20) NULL,
        email NVARCHAR(100) NULL,
        alamat NVARCHAR(255) NULL
    );
END;
GO

-- C7. ASET
IF OBJECT_ID('dbo.ASET', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.ASET (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        nama_aset NVARCHAR(150) NOT NULL,
        kategori NVARCHAR(80) NULL,
        tanggal_perolehan DATE NULL,
        nilai_perolehan DECIMAL(14,2) NOT NULL DEFAULT (0)
            CHECK (nilai_perolehan >= 0),
        nilai_buku DECIMAL(14,2) NOT NULL DEFAULT (0)
            CHECK (nilai_buku >= 0),
        kondisi NVARCHAR(30) NULL,
        status NVARCHAR(20) NOT NULL DEFAULT ('aktif')
            CHECK (status IN ('aktif', 'perawatan', 'tidak_aktif')),
        keterangan NVARCHAR(255) NULL
    );
END;
GO

-- C8. GUDANG
IF OBJECT_ID('dbo.GUDANG', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.GUDANG (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        nama_gudang NVARCHAR(100) NOT NULL,
        lokasi NVARCHAR(255) NULL,
        keterangan NVARCHAR(255) NULL
    );
END;
GO

-- C9. BAHAN
IF OBJECT_ID('dbo.BAHAN', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.BAHAN (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        nama_bahan NVARCHAR(150) NOT NULL,
        satuan NVARCHAR(30) NOT NULL,
        stok_minimum DECIMAL(12,2) NOT NULL DEFAULT (0)
            CHECK (stok_minimum >= 0),
        keterangan NVARCHAR(255) NULL
    );
END;
GO

-- C10. STOK_GUDANG
IF OBJECT_ID('dbo.STOK_GUDANG', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.STOK_GUDANG (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        gudang_id INT NOT NULL,
        bahan_id INT NOT NULL,
        kuantitas DECIMAL(12,2) NOT NULL DEFAULT (0)
            CHECK (kuantitas >= 0),
        CONSTRAINT UQ_STOK_GUDANG_BAHAN UNIQUE (gudang_id, bahan_id),
        FOREIGN KEY (gudang_id) REFERENCES dbo.GUDANG(id),
        FOREIGN KEY (bahan_id) REFERENCES dbo.BAHAN(id)
    );
END;
GO

-- C11. MUTASI_STOK
IF OBJECT_ID('dbo.MUTASI_STOK', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.MUTASI_STOK (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        stok_gudang_id INT NOT NULL,
        pegawai_id INT NULL,
        jenis_mutasi NVARCHAR(20) NOT NULL
            CHECK (jenis_mutasi IN ('masuk', 'keluar', 'penyesuaian')),
        kuantitas DECIMAL(12,2) NOT NULL CHECK (kuantitas > 0),
        tanggal_mutasi DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
        referensi NVARCHAR(100) NULL,
        keterangan NVARCHAR(255) NULL,
        FOREIGN KEY (stok_gudang_id) REFERENCES dbo.STOK_GUDANG(id),
        FOREIGN KEY (pegawai_id) REFERENCES dbo.PEGAWAI(id)
    );
END;
GO

-- C12. PROSES_PENGIRIMAN
IF OBJECT_ID('dbo.PROSES_PENGIRIMAN', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.PROSES_PENGIRIMAN (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        order_id INT NOT NULL UNIQUE,
        ekspedisi_id INT NULL,
        nomor_resi NVARCHAR(100) NULL,
        tanggal_kirim DATETIME2(0) NULL,
        tanggal_terima DATETIME2(0) NULL,
        status NVARCHAR(25) NOT NULL DEFAULT ('menunggu_pengiriman')
            CHECK (status IN (
                'menunggu_pengiriman', 'diproses', 'dikirim',
                'dalam_perjalanan', 'diterima', 'gagal'
            )),
        alamat_tujuan NVARCHAR(255) NOT NULL,
        keterangan NVARCHAR(255) NULL,
        FOREIGN KEY (order_id) REFERENCES dbo.ORDERS(id),
        FOREIGN KEY (ekspedisi_id) REFERENCES dbo.EKSPEDISI(id)
    );
END;
GO

-- C13. CUTI
IF OBJECT_ID('dbo.CUTI', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.CUTI (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        pegawai_id INT NOT NULL,
        tanggal_mulai DATE NOT NULL,
        tanggal_selesai DATE NOT NULL,
        jenis_cuti NVARCHAR(50) NOT NULL,
        status NVARCHAR(20) NOT NULL DEFAULT ('menunggu')
            CHECK (status IN ('menunggu', 'disetujui', 'ditolak')),
        alasan NVARCHAR(255) NULL,
        CONSTRAINT CK_CUTI_RENTANG
            CHECK (tanggal_selesai >= tanggal_mulai),
        FOREIGN KEY (pegawai_id) REFERENCES dbo.PEGAWAI(id)
    );
END;
GO

-- C14. PENGGAJIAN
IF OBJECT_ID('dbo.PENGGAJIAN', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.PENGGAJIAN (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        pegawai_id INT NOT NULL,
        periode CHAR(7) NOT NULL,
        gaji_pokok DECIMAL(14,2) NOT NULL CHECK (gaji_pokok >= 0),
        tunjangan DECIMAL(14,2) NOT NULL DEFAULT (0) CHECK (tunjangan >= 0),
        potongan_pajak DECIMAL(14,2) NOT NULL DEFAULT (0) CHECK (potongan_pajak >= 0),
        potongan_lain DECIMAL(14,2) NOT NULL DEFAULT (0) CHECK (potongan_lain >= 0),
        gaji_bersih DECIMAL(14,2) NOT NULL CHECK (gaji_bersih >= 0),
        tanggal_bayar DATE NULL,
        status NVARCHAR(20) NOT NULL DEFAULT ('belum_dibayar')
            CHECK (status IN ('belum_dibayar', 'dibayar')),
        CONSTRAINT UQ_PENGGAJIAN_PEGAWAI_PERIODE UNIQUE (pegawai_id, periode),
        FOREIGN KEY (pegawai_id) REFERENCES dbo.PEGAWAI(id)
    );
END;
GO

-- C15. PENGATURAN_KEUANGAN
IF OBJECT_ID('dbo.PENGATURAN_KEUANGAN', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.PENGATURAN_KEUANGAN (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        nama_pengaturan NVARCHAR(100) NOT NULL,
        nilai NVARCHAR(255) NOT NULL,
        tanggal_berlaku DATE NOT NULL,
        keterangan NVARCHAR(255) NULL
    );
END;
GO

-- C16. JURNAL
IF OBJECT_ID('dbo.JURNAL', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.JURNAL (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        tanggal DATE NOT NULL,
        nomor_referensi NVARCHAR(50) NULL,
        keterangan NVARCHAR(255) NULL,
        sumber_transaksi NVARCHAR(50) NULL,
        status NVARCHAR(20) NOT NULL DEFAULT ('draft')
            CHECK (status IN ('draft', 'posted', 'dibatalkan'))
    );
END;
GO

-- C17. PAJAK
IF OBJECT_ID('dbo.PAJAK', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.PAJAK (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        perusahaan_id INT NOT NULL,
        jenis_pajak NVARCHAR(80) NOT NULL,
        masa_pajak CHAR(7) NOT NULL,
        dasar_pengenaan DECIMAL(14,2) NULL
            CHECK (dasar_pengenaan IS NULL OR dasar_pengenaan >= 0),
        tarif DECIMAL(7,4) NULL
            CHECK (tarif IS NULL OR tarif BETWEEN 0 AND 100),
        jumlah_pajak DECIMAL(14,2) NOT NULL DEFAULT (0)
            CHECK (jumlah_pajak >= 0),
        tanggal_setor DATE NULL,
        status NVARCHAR(20) NOT NULL DEFAULT ('belum_dibayar')
            CHECK (status IN ('belum_dibayar', 'dibayar', 'dilaporkan')),
        keterangan NVARCHAR(255) NULL,
        pengaturan_keuangan_id INT NULL,
        jurnal_id INT NULL,
        CONSTRAINT FK_PAJAK_PERUSAHAAN
            FOREIGN KEY (perusahaan_id) REFERENCES dbo.PERUSAHAAN(id),
        CONSTRAINT FK_PAJAK_PENGATURAN_KEUANGAN
            FOREIGN KEY (pengaturan_keuangan_id) REFERENCES dbo.PENGATURAN_KEUANGAN(id),
        CONSTRAINT FK_PAJAK_JURNAL
            FOREIGN KEY (jurnal_id) REFERENCES dbo.JURNAL(id)
    );
END;
GO

-- C18. DETAIL_JURNAL
IF OBJECT_ID('dbo.DETAIL_JURNAL', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.DETAIL_JURNAL (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        jurnal_id INT NOT NULL,
        nama_akun NVARCHAR(100) NOT NULL,
        debit DECIMAL(14,2) NOT NULL DEFAULT (0) CHECK (debit >= 0),
        kredit DECIMAL(14,2) NOT NULL DEFAULT (0) CHECK (kredit >= 0),
        keterangan NVARCHAR(255) NULL,
        CONSTRAINT CK_DETAIL_JURNAL_SATU_SISI
            CHECK ((debit > 0 AND kredit = 0) OR (kredit > 0 AND debit = 0)),
        FOREIGN KEY (jurnal_id) REFERENCES dbo.JURNAL(id) ON DELETE CASCADE
    );
END;
GO

/* =========================================================
   D. MEDIA (MINIO) & PENYEMPURNAAN SKEMA
   Idempoten: aman untuk database baru maupun database lama.
   ========================================================= */

/* D1. MEDIA = satu baris per objek MinIO.
   Mendukung banyak foto per data tanpa menambah kolom foto
   ke setiap tabel. Foto utama tetap dicerminkan ke kolom
   foto / path_file / bukti_path agar backend tetap jalan. */
IF OBJECT_ID('dbo.MEDIA', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.MEDIA (
        id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        entitas NVARCHAR(30) NOT NULL
            CHECK (entitas IN ('kategori','produk','portofolio','print_file',
                               'pembayaran','aset','mitra','pegawai',
                               'perusahaan','pengiriman','jurnal','lainnya')),
        entitas_id INT NOT NULL,
        bucket NVARCHAR(20) NOT NULL DEFAULT ('public')
            CHECK (bucket IN ('public','private')),
        object_key NVARCHAR(255) NOT NULL,
        nama_asli NVARCHAR(255) NULL,
        mime_type NVARCHAR(100) NULL,
        ukuran_byte INT NULL CHECK (ukuran_byte IS NULL OR ukuran_byte > 0),
        urutan INT NOT NULL DEFAULT (0),
        utama BIT NOT NULL DEFAULT (0),
        created_at DATETIME2(0) NOT NULL DEFAULT SYSDATETIME(),
        deleted_at DATETIME2(0) NULL,
        CONSTRAINT UQ_MEDIA_OBJECT UNIQUE (bucket, object_key)
    );
    CREATE INDEX IX_MEDIA_ENTITAS ON dbo.MEDIA(entitas, entitas_id, urutan);
    CREATE UNIQUE INDEX UX_MEDIA_UTAMA ON dbo.MEDIA(entitas, entitas_id)
        WHERE utama = 1 AND deleted_at IS NULL;
END;
GO

/* D2. Kolom foto/berkas tambahan (object key MinIO) */
IF COL_LENGTH('dbo.CATEGORIES', 'foto') IS NULL
    ALTER TABLE dbo.CATEGORIES ADD foto NVARCHAR(255) NULL;
GO

IF COL_LENGTH('dbo.PRODUCTS', 'sku') IS NULL
    ALTER TABLE dbo.PRODUCTS ADD sku NVARCHAR(50) NULL;
GO

IF COL_LENGTH('dbo.PRODUCTS', 'status') IS NULL
    ALTER TABLE dbo.PRODUCTS ADD status NVARCHAR(15) NOT NULL
        CONSTRAINT DF_PRODUCTS_status DEFAULT ('aktif');
GO

IF COL_LENGTH('dbo.PRINT_FILES', 'mime_type') IS NULL
    ALTER TABLE dbo.PRINT_FILES ADD mime_type NVARCHAR(100) NULL;
GO

IF COL_LENGTH('dbo.PRINT_FILES', 'ukuran_cetak') IS NULL
    ALTER TABLE dbo.PRINT_FILES ADD ukuran_cetak NVARCHAR(50) NULL;
GO

IF COL_LENGTH('dbo.PRINT_FILES', 'jenis_kertas') IS NULL
    ALTER TABLE dbo.PRINT_FILES ADD jenis_kertas NVARCHAR(50) NULL;
GO

IF COL_LENGTH('dbo.PRINT_FILES', 'jumlah_cetak') IS NULL
    ALTER TABLE dbo.PRINT_FILES ADD jumlah_cetak INT NULL;
GO

IF COL_LENGTH('dbo.PEGAWAI', 'foto') IS NULL
    ALTER TABLE dbo.PEGAWAI ADD foto NVARCHAR(255) NULL;
GO

IF COL_LENGTH('dbo.PERUSAHAAN', 'logo') IS NULL
    ALTER TABLE dbo.PERUSAHAAN ADD logo NVARCHAR(255) NULL;
GO

IF COL_LENGTH('dbo.MITRA', 'logo') IS NULL
    ALTER TABLE dbo.MITRA ADD logo NVARCHAR(255) NULL;
GO

/* D3. Relasi yang sebelumnya hilang */
IF COL_LENGTH('dbo.PEGAWAI', 'user_id') IS NULL
    ALTER TABLE dbo.PEGAWAI ADD user_id INT NULL;
GO

IF COL_LENGTH('dbo.PEGAWAI', 'perusahaan_id') IS NULL
    ALTER TABLE dbo.PEGAWAI ADD perusahaan_id INT NULL;
GO

IF COL_LENGTH('dbo.MITRA', 'perusahaan_id') IS NULL
    ALTER TABLE dbo.MITRA ADD perusahaan_id INT NULL;
GO

IF COL_LENGTH('dbo.EKSPEDISI', 'mitra_id') IS NULL
    ALTER TABLE dbo.EKSPEDISI ADD mitra_id INT NULL;
GO

IF COL_LENGTH('dbo.GUDANG', 'perusahaan_id') IS NULL
    ALTER TABLE dbo.GUDANG ADD perusahaan_id INT NULL;
GO

IF COL_LENGTH('dbo.ASET', 'perusahaan_id') IS NULL
    ALTER TABLE dbo.ASET ADD perusahaan_id INT NULL;
GO

IF COL_LENGTH('dbo.ASET', 'gudang_id') IS NULL
    ALTER TABLE dbo.ASET ADD gudang_id INT NULL;
GO

IF COL_LENGTH('dbo.ASET', 'umur_ekonomis_bulan') IS NULL
    ALTER TABLE dbo.ASET ADD umur_ekonomis_bulan INT NULL;
GO

IF COL_LENGTH('dbo.ASET', 'penyusutan_per_bulan') IS NULL
    ALTER TABLE dbo.ASET ADD penyusutan_per_bulan DECIMAL(14,2) NOT NULL
        CONSTRAINT DF_ASET_penyusutan DEFAULT (0);
GO

IF COL_LENGTH('dbo.BAHAN', 'harga_satuan') IS NULL
    ALTER TABLE dbo.BAHAN ADD harga_satuan DECIMAL(14,2) NOT NULL
        CONSTRAINT DF_BAHAN_harga DEFAULT (0);
GO

IF COL_LENGTH('dbo.BAHAN', 'supplier_mitra_id') IS NULL
    ALTER TABLE dbo.BAHAN ADD supplier_mitra_id INT NULL;
GO

IF COL_LENGTH('dbo.PROSES_PENGIRIMAN', 'ongkir') IS NULL
    ALTER TABLE dbo.PROSES_PENGIRIMAN ADD ongkir DECIMAL(12,2) NOT NULL
        CONSTRAINT DF_PROSES_ongkir DEFAULT (0);
GO

IF COL_LENGTH('dbo.JURNAL', 'perusahaan_id') IS NULL
    ALTER TABLE dbo.JURNAL ADD perusahaan_id INT NULL;
GO

/* D4. Foreign key tambahan */
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_PEGAWAI_USERS')
    ALTER TABLE dbo.PEGAWAI ADD CONSTRAINT FK_PEGAWAI_USERS
        FOREIGN KEY (user_id) REFERENCES dbo.USERS(id);
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_PEGAWAI_PERUSAHAAN')
    ALTER TABLE dbo.PEGAWAI ADD CONSTRAINT FK_PEGAWAI_PERUSAHAAN
        FOREIGN KEY (perusahaan_id) REFERENCES dbo.PERUSAHAAN(id);
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_MITRA_PERUSAHAAN')
    ALTER TABLE dbo.MITRA ADD CONSTRAINT FK_MITRA_PERUSAHAAN
        FOREIGN KEY (perusahaan_id) REFERENCES dbo.PERUSAHAAN(id);
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_EKSPEDISI_MITRA')
    ALTER TABLE dbo.EKSPEDISI ADD CONSTRAINT FK_EKSPEDISI_MITRA
        FOREIGN KEY (mitra_id) REFERENCES dbo.MITRA(id);
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_GUDANG_PERUSAHAAN')
    ALTER TABLE dbo.GUDANG ADD CONSTRAINT FK_GUDANG_PERUSAHAAN
        FOREIGN KEY (perusahaan_id) REFERENCES dbo.PERUSAHAAN(id);
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_ASET_PERUSAHAAN')
    ALTER TABLE dbo.ASET ADD CONSTRAINT FK_ASET_PERUSAHAAN
        FOREIGN KEY (perusahaan_id) REFERENCES dbo.PERUSAHAAN(id);
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_ASET_GUDANG')
    ALTER TABLE dbo.ASET ADD CONSTRAINT FK_ASET_GUDANG
        FOREIGN KEY (gudang_id) REFERENCES dbo.GUDANG(id);
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_BAHAN_SUPPLIER')
    ALTER TABLE dbo.BAHAN ADD CONSTRAINT FK_BAHAN_SUPPLIER
        FOREIGN KEY (supplier_mitra_id) REFERENCES dbo.MITRA(id);
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_JURNAL_PERUSAHAAN')
    ALTER TABLE dbo.JURNAL ADD CONSTRAINT FK_JURNAL_PERUSAHAAN
        FOREIGN KEY (perusahaan_id) REFERENCES dbo.PERUSAHAAN(id);
GO

/* D5. Unique index (dijaga agar tidak gagal bila sudah ada duplikat) */
IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE name = 'UX_USERS_email' AND object_id = OBJECT_ID('dbo.USERS'))
   AND NOT EXISTS (SELECT 1 FROM dbo.USERS
                   WHERE deleted_at IS NULL
                   GROUP BY email HAVING COUNT(*) > 1)
    CREATE UNIQUE INDEX UX_USERS_email
        ON dbo.USERS(email) WHERE deleted_at IS NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE name = 'UX_MEDIA_UTAMA' AND object_id = OBJECT_ID('dbo.MEDIA'))
   AND NOT EXISTS (SELECT 1 FROM dbo.MEDIA
                   WHERE utama = 1 AND deleted_at IS NULL
                   GROUP BY entitas, entitas_id HAVING COUNT(*) > 1)
    CREATE UNIQUE INDEX UX_MEDIA_UTAMA
        ON dbo.MEDIA(entitas, entitas_id)
        WHERE utama = 1 AND deleted_at IS NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE name = 'UX_PEGAWAI_user' AND object_id = OBJECT_ID('dbo.PEGAWAI'))
    CREATE UNIQUE INDEX UX_PEGAWAI_user
        ON dbo.PEGAWAI(user_id) WHERE user_id IS NOT NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE name = 'UX_EKSPEDISI_mitra' AND object_id = OBJECT_ID('dbo.EKSPEDISI'))
    CREATE UNIQUE INDEX UX_EKSPEDISI_mitra
        ON dbo.EKSPEDISI(mitra_id) WHERE mitra_id IS NOT NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE name = 'UX_PRODUCTS_sku' AND object_id = OBJECT_ID('dbo.PRODUCTS'))
    CREATE UNIQUE INDEX UX_PRODUCTS_sku
        ON dbo.PRODUCTS(sku) WHERE sku IS NOT NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE name = 'UX_PRT_hash' AND object_id = OBJECT_ID('dbo.PASSWORD_RESET_TOKENS'))
    CREATE UNIQUE INDEX UX_PRT_hash
        ON dbo.PASSWORD_RESET_TOKENS(token_hash);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE name = 'UX_PRINT_FILES_path' AND object_id = OBJECT_ID('dbo.PRINT_FILES'))
   AND NOT EXISTS (SELECT 1 FROM dbo.PRINT_FILES
                   GROUP BY path_file HAVING COUNT(*) > 1)
    CREATE UNIQUE INDEX UX_PRINT_FILES_path
        ON dbo.PRINT_FILES(path_file);
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE name = 'UX_PAYMENTS_verified' AND object_id = OBJECT_ID('dbo.PAYMENTS'))
   AND NOT EXISTS (SELECT 1 FROM dbo.PAYMENTS
                   WHERE status = 'terverifikasi'
                   GROUP BY order_id HAVING COUNT(*) > 1)
    CREATE UNIQUE INDEX UX_PAYMENTS_verified
        ON dbo.PAYMENTS(order_id) WHERE status = 'terverifikasi';
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE name = 'UX_PAJAK_periode' AND object_id = OBJECT_ID('dbo.PAJAK'))
   AND NOT EXISTS (SELECT 1 FROM dbo.PAJAK
                   GROUP BY perusahaan_id, jenis_pajak, masa_pajak
                   HAVING COUNT(*) > 1)
    CREATE UNIQUE INDEX UX_PAJAK_periode
        ON dbo.PAJAK(perusahaan_id, jenis_pajak, masa_pajak);
GO

/* D6. CHECK constraint tambahan */
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_ORDERS_ALAMAT')
   AND NOT EXISTS (SELECT 1 FROM dbo.ORDERS
                   WHERE metode_pengambilan = 'kirim' AND alamat_kirim IS NULL)
    ALTER TABLE dbo.ORDERS WITH CHECK ADD CONSTRAINT CK_ORDERS_ALAMAT
        CHECK (metode_pengambilan = 'ambil' OR alamat_kirim IS NOT NULL);
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_ORDER_ITEMS_HARGA')
   AND NOT EXISTS (SELECT 1 FROM dbo.ORDER_ITEMS WHERE harga_satuan < 0)
    ALTER TABLE dbo.ORDER_ITEMS WITH CHECK ADD CONSTRAINT CK_ORDER_ITEMS_HARGA
        CHECK (harga_satuan >= 0);
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_PAYMENTS_JUMLAH')
   AND NOT EXISTS (SELECT 1 FROM dbo.PAYMENTS WHERE jumlah <= 0)
    ALTER TABLE dbo.PAYMENTS WITH CHECK ADD CONSTRAINT CK_PAYMENTS_JUMLAH
        CHECK (jumlah > 0);
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_PAYMENTS_VERIFIKASI')
   AND NOT EXISTS (SELECT 1 FROM dbo.PAYMENTS
                   WHERE status <> 'menunggu'
                     AND (verified_by IS NULL OR verified_at IS NULL))
    ALTER TABLE dbo.PAYMENTS WITH CHECK ADD CONSTRAINT CK_PAYMENTS_VERIFIKASI
        CHECK (status = 'menunggu'
               OR (verified_by IS NOT NULL AND verified_at IS NOT NULL));
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_PRINT_FILES_JUMLAH')
   AND NOT EXISTS (SELECT 1 FROM dbo.PRINT_FILES WHERE jumlah_cetak <= 0)
    ALTER TABLE dbo.PRINT_FILES WITH CHECK ADD CONSTRAINT CK_PRINT_FILES_JUMLAH
        CHECK (jumlah_cetak IS NULL OR jumlah_cetak > 0);
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_KONTRAK_RENTANG')
   AND NOT EXISTS (SELECT 1 FROM dbo.KONTRAK_MITRA
                   WHERE tanggal_berakhir < tanggal_mulai)
    ALTER TABLE dbo.KONTRAK_MITRA WITH CHECK ADD CONSTRAINT CK_KONTRAK_RENTANG
        CHECK (tanggal_berakhir IS NULL OR tanggal_berakhir >= tanggal_mulai);
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_PRODUCTS_STATUS')
    ALTER TABLE dbo.PRODUCTS WITH CHECK ADD CONSTRAINT CK_PRODUCTS_STATUS
        CHECK (status IN ('aktif', 'nonaktif', 'arsip'));
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_PENGGAJIAN_BERSIH')
   AND NOT EXISTS (SELECT 1 FROM dbo.PENGGAJIAN
                   WHERE gaji_bersih <> gaji_pokok + tunjangan
                                      - potongan_pajak - potongan_lain)
    ALTER TABLE dbo.PENGGAJIAN WITH CHECK ADD CONSTRAINT CK_PENGGAJIAN_BERSIH
        CHECK (gaji_bersih = gaji_pokok + tunjangan
                             - potongan_pajak - potongan_lain);
GO

/* D7. Trigger integritas miniworld */
IF OBJECT_ID('dbo.TR_CUTI_OVERLAP', 'TR') IS NULL
    EXEC('
    CREATE TRIGGER dbo.TR_CUTI_OVERLAP ON dbo.CUTI AFTER INSERT, UPDATE AS
    BEGIN
        IF EXISTS (
            SELECT 1
            FROM inserted i
            JOIN dbo.CUTI c
              ON c.pegawai_id = i.pegawai_id AND c.id <> i.id
            WHERE i.status <> ''ditolak'' AND c.status <> ''ditolak''
              AND i.tanggal_mulai <= c.tanggal_selesai
              AND i.tanggal_selesai >= c.tanggal_mulai
        )
        BEGIN
            ROLLBACK TRANSACTION;
            ;THROW 50001, ''Tanggal cuti overlap dengan cuti pegawai yang sama'', 1;
        END
    END');
GO

IF OBJECT_ID('dbo.TR_JURNAL_BALANCE', 'TR') IS NULL
    EXEC('
    CREATE TRIGGER dbo.TR_JURNAL_BALANCE ON dbo.JURNAL AFTER INSERT, UPDATE AS
    BEGIN
        IF EXISTS (
            SELECT 1
            FROM inserted i
            WHERE i.status = ''posted''
              AND (SELECT ISNULL(SUM(debit), 0) FROM dbo.DETAIL_JURNAL d
                   WHERE d.jurnal_id = i.id)
                <> (SELECT ISNULL(SUM(kredit), 0) FROM dbo.DETAIL_JURNAL d
                   WHERE d.jurnal_id = i.id)
        )
        BEGIN
            ROLLBACK TRANSACTION;
            ;THROW 50002, ''Jurnal posted harus balance (debit = kredit)'', 1;
        END
    END');
GO

IF OBJECT_ID('dbo.TR_DETAIL_JURNAL_BALANCE', 'TR') IS NULL
    EXEC('
    CREATE TRIGGER dbo.TR_DETAIL_JURNAL_BALANCE
    ON dbo.DETAIL_JURNAL AFTER INSERT, UPDATE, DELETE AS
    BEGIN
        IF EXISTS (
            SELECT 1
            FROM dbo.JURNAL j
            WHERE j.status = ''posted''
              AND j.id IN (SELECT jurnal_id FROM inserted
                           UNION SELECT jurnal_id FROM deleted)
              AND (SELECT ISNULL(SUM(debit), 0) FROM dbo.DETAIL_JURNAL d
                   WHERE d.jurnal_id = j.id)
                <> (SELECT ISNULL(SUM(kredit), 0) FROM dbo.DETAIL_JURNAL d
                   WHERE d.jurnal_id = j.id)
        )
        BEGIN
            ROLLBACK TRANSACTION;
            ;THROW 50003, ''Detail jurnal posted harus balance (debit = kredit)'', 1;
        END
    END');
GO

/* =========================================================
   E. PATCH KOMPATIBILITAS BACKEND
   Bagian ini aman dijalankan pada database yang sudah ada.
   Hanya menambah kolom/constraint yang belum ada.
   ========================================================= */

IF COL_LENGTH('dbo.CATEGORIES', 'deskripsi') IS NULL
    ALTER TABLE dbo.CATEGORIES ADD deskripsi NVARCHAR(255) NULL;
GO

IF COL_LENGTH('dbo.PRODUCTS', 'spesifikasi') IS NULL
    ALTER TABLE dbo.PRODUCTS ADD spesifikasi NVARCHAR(1000) NULL;
GO

-- Subkategori produk (3 Des 2026), mis. 'Album Magnetik', 'Frame Foto Linen'. NULL = tanpa subkategori.
IF COL_LENGTH('dbo.PRODUCTS', 'subkategori') IS NULL
    ALTER TABLE dbo.PRODUCTS ADD subkategori NVARCHAR(50) NULL;
GO

IF COL_LENGTH('dbo.PORTFOLIOS', 'foto') IS NULL
    ALTER TABLE dbo.PORTFOLIOS ADD foto NVARCHAR(255) NULL;
GO

-- Database lama dapat memiliki foto NOT NULL; skema SMBD membolehkan NULL
-- agar portofolio tanpa gambar tetap valid saat migrasi.
IF EXISTS (SELECT 1 FROM sys.columns
           WHERE object_id = OBJECT_ID('dbo.PORTFOLIOS')
             AND name = 'foto' AND is_nullable = 0)
    ALTER TABLE dbo.PORTFOLIOS ALTER COLUMN foto NVARCHAR(255) NULL;
GO

IF COL_LENGTH('dbo.PRINT_FILES', 'ukuran_cetak') IS NULL
    ALTER TABLE dbo.PRINT_FILES ADD ukuran_cetak NVARCHAR(50) NULL;
GO

IF COL_LENGTH('dbo.PRINT_FILES', 'jenis_kertas') IS NULL
    ALTER TABLE dbo.PRINT_FILES ADD jenis_kertas NVARCHAR(50) NULL;
GO

IF COL_LENGTH('dbo.PRINT_FILES', 'jumlah_cetak') IS NULL
    ALTER TABLE dbo.PRINT_FILES ADD jumlah_cetak INT NULL;
GO

-- PAJAK: kolom integrasi (untuk database lama yang dibuat sebelum JURNAL ada)
IF COL_LENGTH('dbo.PAJAK', 'pengaturan_keuangan_id') IS NULL
    ALTER TABLE dbo.PAJAK ADD pengaturan_keuangan_id INT NULL;
GO

IF COL_LENGTH('dbo.PAJAK', 'jurnal_id') IS NULL
    ALTER TABLE dbo.PAJAK ADD jurnal_id INT NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_PAJAK_PENGATURAN_KEUANGAN')
    ALTER TABLE dbo.PAJAK ADD CONSTRAINT FK_PAJAK_PENGATURAN_KEUANGAN
        FOREIGN KEY (pengaturan_keuangan_id) REFERENCES dbo.PENGATURAN_KEUANGAN(id);
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_PAJAK_JURNAL')
    ALTER TABLE dbo.PAJAK ADD CONSTRAINT FK_PAJAK_JURNAL
        FOREIGN KEY (jurnal_id) REFERENCES dbo.JURNAL(id);
GO

-- Unik nama produk (dijaga agar tidak gagal bila sudah ada duplikat)
IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE name = 'UX_PRODUCTS_nama' AND object_id = OBJECT_ID('dbo.PRODUCTS'))
   AND NOT EXISTS (SELECT 1 FROM (
       SELECT nama FROM dbo.PRODUCTS GROUP BY nama HAVING COUNT(*) > 1
   ) d)
    CREATE UNIQUE INDEX UX_PRODUCTS_nama ON dbo.PRODUCTS(nama);
GO


/* =========================================================
   F. PEMISAHAN AKUN DAN DATA ORANG
   USERS     = akun login saja (email, password_hash, role, status, waktu)
   PELANGGAN = data orang untuk akun customer      (1:1, wajib)
   PEGAWAI   = data orang untuk akun admin/super   (1:1, opsional:
               pegawai tanpa akun tetap boleh ada)

   Email dan password tidak berguna untuk urusan dunia nyata (mencari
   pegawai yang beralamat di ..., penggajian, cuti). Akun bisa diblokir
   atau dihapus (soft delete) tanpa menghapus data orangnya; FK ke USERS
   tanpa ON DELETE CASCADE, jadi riwayat pesanan, gaji, dan cuti tetap utuh.

   Database baru: tabel sudah dibuat dengan bentuk ini, langkah di bawah
   hanya membuat index. Database lama: nama/no_hp/alamat dipindahkan dari
   USERS ke PELANGGAN/PEGAWAI, lalu kolomnya dihapus dari USERS.
   ========================================================= */

/* ---------------------------------------------------------
   1. Kolom data orang di PELANGGAN (PEGAWAI sudah punya)
   --------------------------------------------------------- */
IF COL_LENGTH('dbo.PELANGGAN', 'nama') IS NULL
    ALTER TABLE dbo.PELANGGAN ADD nama NVARCHAR(100) NULL;
GO
IF COL_LENGTH('dbo.PELANGGAN', 'no_hp') IS NULL
    ALTER TABLE dbo.PELANGGAN ADD no_hp NVARCHAR(20) NULL;
GO
IF COL_LENGTH('dbo.PELANGGAN', 'alamat') IS NULL
    ALTER TABLE dbo.PELANGGAN ADD alamat NVARCHAR(255) NULL;
GO

/* ---------------------------------------------------------
   2. Pindahkan data lama (hanya bila USERS masih punya kolom profil)
   EXEC dipakai karena kolom USERS.nama dkk. mungkin sudah tidak ada
   saat skrip dijalankan ulang.
   --------------------------------------------------------- */
SET XACT_ABORT ON;  -- bila satu langkah gagal, semua pemindahan dibatalkan
IF COL_LENGTH('dbo.USERS', 'nama') IS NOT NULL
BEGIN
    BEGIN TRANSACTION;

    -- 2a. Customer tanpa baris PELANGGAN -> dibuatkan.
    EXEC('
        INSERT INTO dbo.PELANGGAN (user_id, tanggal_bergabung, nama, no_hp, alamat)
        SELECT u.id, CAST(u.created_at AS DATE), u.nama, u.no_hp, u.alamat
        FROM dbo.USERS u
        WHERE u.role = ''customer''
          AND NOT EXISTS (SELECT 1 FROM dbo.PELANGGAN p WHERE p.user_id = u.id);
    ');

    -- 2b. Baris PELANGGAN yang sudah ada -> dilengkapi dari USERS.
    EXEC('
        UPDATE p
        SET p.nama   = COALESCE(p.nama, u.nama),
            p.no_hp  = COALESCE(p.no_hp, u.no_hp),
            p.alamat = COALESCE(p.alamat, u.alamat)
        FROM dbo.PELANGGAN p
        JOIN dbo.USERS u ON u.id = p.user_id;
    ');

    -- 2c. Admin/Super Admin yang sudah terhubung ke PEGAWAI -> kolom kosong dilengkapi.
    EXEC('
        UPDATE g
        SET g.no_hp  = COALESCE(g.no_hp, u.no_hp),
            g.alamat = COALESCE(g.alamat, u.alamat)
        FROM dbo.PEGAWAI g
        JOIN dbo.USERS u ON u.id = g.user_id
        WHERE u.role IN (''admin'', ''super_admin'');
    ');

    -- 2d. Admin/Super Admin tanpa PEGAWAI -> dibuatkan.
    EXEC('
        INSERT INTO dbo.PEGAWAI (nama, no_hp, alamat, tanggal_masuk, status, user_id)
        SELECT u.nama, u.no_hp, u.alamat, CAST(u.created_at AS DATE), ''aktif'', u.id
        FROM dbo.USERS u
        WHERE u.role IN (''admin'', ''super_admin'')
          AND NOT EXISTS (SELECT 1 FROM dbo.PEGAWAI g WHERE g.user_id = u.id);
    ');

    COMMIT TRANSACTION;
    PRINT 'Data profil dipindahkan dari USERS ke PELANGGAN/PEGAWAI.';
END;
GO

/* ---------------------------------------------------------
   3. PELANGGAN.nama dan no_hp wajib diisi
   --------------------------------------------------------- */
IF EXISTS (SELECT 1 FROM dbo.PELANGGAN WHERE nama IS NULL OR no_hp IS NULL)
    THROW 50010, 'Masih ada PELANGGAN tanpa nama/no_hp. Lengkapi dulu sebelum lanjut.', 1;
GO
IF EXISTS (SELECT 1 FROM sys.columns
           WHERE object_id = OBJECT_ID('dbo.PELANGGAN') AND name = 'nama' AND is_nullable = 1)
    ALTER TABLE dbo.PELANGGAN ALTER COLUMN nama NVARCHAR(100) NOT NULL;
GO
IF EXISTS (SELECT 1 FROM sys.columns
           WHERE object_id = OBJECT_ID('dbo.PELANGGAN') AND name = 'no_hp' AND is_nullable = 1)
    ALTER TABLE dbo.PELANGGAN ALTER COLUMN no_hp NVARCHAR(20) NOT NULL;
GO

/* ---------------------------------------------------------
   4. Hapus kolom data orang dari USERS
   --------------------------------------------------------- */
IF EXISTS (SELECT 1 FROM sys.indexes
           WHERE name = 'UX_USERS_no_hp_active' AND object_id = OBJECT_ID('dbo.USERS'))
    DROP INDEX UX_USERS_no_hp_active ON dbo.USERS;
GO
IF COL_LENGTH('dbo.USERS', 'nama') IS NOT NULL
    ALTER TABLE dbo.USERS DROP COLUMN nama;
GO
IF COL_LENGTH('dbo.USERS', 'no_hp') IS NOT NULL
    ALTER TABLE dbo.USERS DROP COLUMN no_hp;
GO
IF COL_LENGTH('dbo.USERS', 'alamat') IS NOT NULL
    ALTER TABLE dbo.USERS DROP COLUMN alamat;
GO

/* ---------------------------------------------------------
   5. Index pencarian data orang
   No. HP tidak dibuat UNIQUE di tabel orang: data orang tetap
   tersimpan walau akunnya dihapus, sehingga orang yang sama boleh
   mendaftar lagi. Keunikan no. HP antar AKUN AKTIF dijaga backend.
   --------------------------------------------------------- */
IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE name = 'IX_PELANGGAN_no_hp' AND object_id = OBJECT_ID('dbo.PELANGGAN'))
    CREATE INDEX IX_PELANGGAN_no_hp ON dbo.PELANGGAN(no_hp);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE name = 'IX_PEGAWAI_no_hp' AND object_id = OBJECT_ID('dbo.PEGAWAI'))
    CREATE INDEX IX_PEGAWAI_no_hp ON dbo.PEGAWAI(no_hp);
GO

/* ---------------------------------------------------------
   6. Verifikasi
   --------------------------------------------------------- */
SELECT 'USERS' AS tabel, name AS kolom
FROM sys.columns WHERE object_id = OBJECT_ID('dbo.USERS')
UNION ALL
SELECT 'PELANGGAN', name FROM sys.columns WHERE object_id = OBJECT_ID('dbo.PELANGGAN')
ORDER BY tabel, kolom;

-- Harus 0: akun customer tanpa data PELANGGAN / akun staf tanpa data PEGAWAI.
SELECT
    (SELECT COUNT(*) FROM dbo.USERS u
     WHERE u.role = 'customer' AND u.deleted_at IS NULL
       AND NOT EXISTS (SELECT 1 FROM dbo.PELANGGAN p WHERE p.user_id = u.id)) AS customer_tanpa_pelanggan,
    (SELECT COUNT(*) FROM dbo.USERS u
     WHERE u.role IN ('admin', 'super_admin') AND u.deleted_at IS NULL
       AND NOT EXISTS (SELECT 1 FROM dbo.PEGAWAI g WHERE g.user_id = u.id)) AS staf_tanpa_pegawai;
GO

PRINT 'Pemisahan akun dan data orang selesai.';
GO

PRINT 'Skema XPO TERPADU (fixed) selesai.';
GO

SELECT name AS tabel
FROM sys.tables
WHERE schema_id = SCHEMA_ID('dbo')
ORDER BY name;
GO
