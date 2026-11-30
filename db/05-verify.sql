-- =========================================================
-- 05_VERIFY.SQL
-- Verifikasi skema XPO setelah 02-schema.sql + seed.
-- =========================================================

USE xpo_db;
GO

SET NOCOUNT ON;
GO

-- 1. Jumlah tabel: 13 RSI + 18 miniworld + 1 MEDIA = 32
SELECT COUNT(*) AS jumlah_tabel
FROM sys.tables
WHERE schema_id = SCHEMA_ID('dbo');
GO

-- 2. Daftar tabel dan kelompoknya
SELECT
    t.name AS tabel,
    CASE
        WHEN t.name IN ('USERS','PASSWORD_RESET_TOKENS','AUDIT_LOGS') THEN 'SISTEM'
        WHEN t.name IN ('CATEGORIES','PRODUCTS','PORTFOLIOS','CART_ITEMS','ORDERS',
                        'ORDER_ITEMS','PRINT_FILES','PAYMENTS','ORDER_STATUS_LOGS',
                        'NOTIFICATIONS') THEN 'BERSAMA (RSI)'
        WHEN t.name = 'MEDIA' THEN 'MEDIA'
        ELSE 'MINIWORLD (SMBD)'
    END AS kelompok
FROM sys.tables t
WHERE t.schema_id = SCHEMA_ID('dbo')
ORDER BY kelompok, t.name;
GO

-- 3. Kolom kompatibilitas backend harus ada
SELECT
    OBJECT_NAME(object_id) AS tabel,
    name AS kolom,
    TYPE_NAME(user_type_id) AS tipe,
    is_nullable
FROM sys.columns
WHERE object_id IN (
    OBJECT_ID('dbo.CATEGORIES'),
    OBJECT_ID('dbo.PRODUCTS'),
    OBJECT_ID('dbo.PORTFOLIOS'),
    OBJECT_ID('dbo.PRINT_FILES')
)
AND name IN ('deskripsi','spesifikasi','foto','mime_type',
             'ukuran_cetak','jenis_kertas','jumlah_cetak','sku','status')
ORDER BY tabel, kolom;
GO

-- 4. Trigger integritas miniworld
SELECT name AS trigger_name, OBJECT_NAME(parent_id) AS tabel
FROM sys.triggers
WHERE name IN ('TR_CUTI_OVERLAP','TR_JURNAL_BALANCE','TR_DETAIL_JURNAL_BALANCE');
GO

-- 5. Ringkasan data inti + media
SELECT N'USERS' AS tabel, COUNT(*) AS jumlah FROM dbo.USERS
UNION ALL SELECT N'CATEGORIES', COUNT(*) FROM dbo.CATEGORIES
UNION ALL SELECT N'PRODUCTS', COUNT(*) FROM dbo.PRODUCTS
UNION ALL SELECT N'PORTFOLIOS', COUNT(*) FROM dbo.PORTFOLIOS
UNION ALL SELECT N'ORDERS', COUNT(*) FROM dbo.ORDERS
UNION ALL SELECT N'MEDIA', COUNT(*) FROM dbo.MEDIA
UNION ALL SELECT N'PELANGGAN', COUNT(*) FROM dbo.PELANGGAN
UNION ALL SELECT N'PEGAWAI', COUNT(*) FROM dbo.PEGAWAI
UNION ALL SELECT N'MITRA', COUNT(*) FROM dbo.MITRA
UNION ALL SELECT N'JURNAL', COUNT(*) FROM dbo.JURNAL;
GO
