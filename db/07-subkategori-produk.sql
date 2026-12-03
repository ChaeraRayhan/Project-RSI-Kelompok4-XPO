/* =========================================================
   07 - SUBKATEGORI PRODUK (3 Des 2026)
   Menambah kolom PRODUCTS.subkategori untuk database yang sudah ada.
   Aman dijalankan berulang (idempoten). Database baru cukup menjalankan 02-schema.sql.

   Pilihan subkategori (diatur di frontend lib/subcategories.ts):
     Album & Koper : Album Sambung, Album Magnetik, Album MBT, Album Sticker, Album DLK, Album DLB
     Frame         : Frame Foto Pas, Frame Foto Tepi, Frame Foto Linen, Frame Foto Double, Frame Foto Ukir
     Cetak Foto, Stiker, Pas Foto: tanpa subkategori (NULL)

   Jalankan:  sqlcmd -S .\MSSQLSERVER03 -E -C -I -i db\07-subkategori-produk.sql
   ========================================================= */
USE xpo_db;
GO
SET NOCOUNT ON;
GO

IF COL_LENGTH('dbo.PRODUCTS', 'subkategori') IS NULL
    ALTER TABLE dbo.PRODUCTS ADD subkategori NVARCHAR(50) NULL;
GO

-- Mempercepat filter Katalog ?category=&subkategori= (hanya produk yang punya subkategori).
IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE name = 'IX_PRODUCTS_kategori_subkategori' AND object_id = OBJECT_ID('dbo.PRODUCTS'))
    CREATE INDEX IX_PRODUCTS_kategori_subkategori
        ON dbo.PRODUCTS(category_id, subkategori) WHERE subkategori IS NOT NULL;
GO

-- Cek hasil: produk Album/Frame yang belum punya subkategori (perlu diisi lewat Kelola Katalog).
SELECT p.id, p.nama, c.nama AS kategori, p.subkategori
FROM dbo.PRODUCTS p
JOIN dbo.CATEGORIES c ON c.id = p.category_id
WHERE p.status = 'aktif'
  AND (LOWER(c.nama) LIKE '%album%' OR LOWER(c.nama) LIKE '%frame%'
       OR LOWER(c.nama) LIKE '%bingkai%' OR LOWER(c.nama) LIKE '%pigura%')
  AND p.subkategori IS NULL
ORDER BY c.nama, p.nama;
GO
