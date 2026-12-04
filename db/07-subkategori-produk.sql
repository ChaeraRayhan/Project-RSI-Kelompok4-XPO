/* =========================================================
   07 - SUBKATEGORI PRODUK (3 Des 2026)
   1. Menambah kolom PRODUCTS.subkategori (+ indeks untuk filter Katalog).
   2. Mengisi subkategori produk Album/Frame OTOMATIS dari nama produk
      (hanya yang masih kosong, jadi pilihan manual admin tidak tertimpa).
   Aman dijalankan berulang (idempoten). Database baru tetap menjalankan file ini setelah 02–06.

   Pilihan subkategori:
     Album & Koper : Album Sambung, Album Magnetik, Album MBT, Album Sticker, Album DLK, Album DLB
     Frame         : Frame Foto Pas, Frame Foto Tepi, Frame Foto Linen, Frame Foto Double, Frame Foto Ukir
     Cetak Foto, Stiker, Pas Foto: tanpa subkategori (NULL)

   Aturan isi otomatis (sama dengan backend/src/utils/productSubcategory.ts dan
   frontend/src/lib/subcategories.ts; ubah ketiganya bersamaan):
     Kategori album : nama mengandung "album sambung" → Album Sambung, "album magnetik" → Album Magnetik,
                      "album mbt" → Album MBT, "album sticker"/"album stiker" → Album Sticker,
                      "album dlk" → Album DLK, "album dlb" → Album DLB  (dicek berurutan)
     Kategori frame : kata "ukir" → Ukir, "double" → Double, "linen" → Linen, "tepi" → Tepi,
                      "pas" → Pas  (dicek berurutan, kata utuh)

   Jalankan:  sqlcmd -S .\MSSQLSERVER03 -E -C -I -i db\07-subkategori-produk.sql
   Catatan: walau bagian 2 belum dijalankan, backend sudah mengelompokkan produk lama
   otomatis dari namanya (repositories/productSubcategorySql.ts). Bagian 2 menyimpannya permanen.
   ========================================================= */
USE xpo_db;
GO
SET NOCOUNT ON;
GO

-- 1. Kolom dan indeks -------------------------------------------------------
IF COL_LENGTH('dbo.PRODUCTS', 'subkategori') IS NULL
    ALTER TABLE dbo.PRODUCTS ADD subkategori NVARCHAR(50) NULL;
GO

-- Mempercepat filter Katalog ?category=&subkategori= (hanya produk yang punya subkategori).
IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE name = 'IX_PRODUCTS_kategori_subkategori' AND object_id = OBJECT_ID('dbo.PRODUCTS'))
    CREATE INDEX IX_PRODUCTS_kategori_subkategori
        ON dbo.PRODUCTS(category_id, subkategori) WHERE subkategori IS NOT NULL;
GO

-- 2. Isi otomatis dari nama produk ------------------------------------------
-- Album: frasa dicek berurutan; "Album Magnetik Cover DLB" → Album Magnetik.
UPDATE p
SET p.subkategori = CASE
        WHEN LOWER(p.nama) LIKE '%album sambung%'  THEN N'Album Sambung'
        WHEN LOWER(p.nama) LIKE '%album magnetik%' THEN N'Album Magnetik'
        WHEN LOWER(p.nama) LIKE '%album mbt%'      THEN N'Album MBT'
        WHEN LOWER(p.nama) LIKE '%album sticker%'
          OR LOWER(p.nama) LIKE '%album stiker%'   THEN N'Album Sticker'
        WHEN LOWER(p.nama) LIKE '%album dlk%'      THEN N'Album DLK'
        WHEN LOWER(p.nama) LIKE '%album dlb%'      THEN N'Album DLB'
    END,
    p.updated_at = SYSDATETIME()
FROM dbo.PRODUCTS p
JOIN dbo.CATEGORIES c ON c.id = p.category_id
WHERE p.subkategori IS NULL
  AND LOWER(c.nama) LIKE '%album%'
  AND (   LOWER(p.nama) LIKE '%album sambung%'  OR LOWER(p.nama) LIKE '%album magnetik%'
       OR LOWER(p.nama) LIKE '%album mbt%'      OR LOWER(p.nama) LIKE '%album sticker%'
       OR LOWER(p.nama) LIKE '%album stiker%'   OR LOWER(p.nama) LIKE '%album dlk%'
       OR LOWER(p.nama) LIKE '%album dlb%');
PRINT CONCAT('Album diisi: ', @@ROWCOUNT, ' produk');
GO

-- Frame: kata utuh. Tanda baca diganti spasi supaya "double/linen" atau "Pas)" tetap terbaca.
;WITH f AS (
    SELECT p.id,
           N' ' + LOWER(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(p.nama, N'/', N' '), N'(', N' '), N')', N' '), N',', N' '), N'.', N' '), N'-', N' '), N'+', N' ')) + N' ' AS kata
    FROM dbo.PRODUCTS p
    JOIN dbo.CATEGORIES c ON c.id = p.category_id
    WHERE p.subkategori IS NULL
      AND (LOWER(c.nama) LIKE '%frame%' OR LOWER(c.nama) LIKE '%bingkai%' OR LOWER(c.nama) LIKE '%pigura%')
)
UPDATE p
SET p.subkategori = CASE
        WHEN f.kata LIKE N'% ukir %'   THEN N'Frame Foto Ukir'
        WHEN f.kata LIKE N'% double %' THEN N'Frame Foto Double'
        WHEN f.kata LIKE N'% linen %'  THEN N'Frame Foto Linen'
        WHEN f.kata LIKE N'% tepi %'   THEN N'Frame Foto Tepi'
        WHEN f.kata LIKE N'% pas %'    THEN N'Frame Foto Pas'
    END,
    p.updated_at = SYSDATETIME()
FROM dbo.PRODUCTS p
JOIN f ON f.id = p.id
WHERE f.kata LIKE N'% ukir %' OR f.kata LIKE N'% double %' OR f.kata LIKE N'% linen %'
   OR f.kata LIKE N'% tepi %' OR f.kata LIKE N'% pas %';
PRINT CONCAT('Frame diisi: ', @@ROWCOUNT, ' produk');
GO

-- 3. Hasil ------------------------------------------------------------------
-- Jumlah per subkategori; baris "(belum ada)" = nama tidak cocok kata kunci mana pun
-- (isi manual lewat Kelola Katalog → Ubah → Subkategori).
SELECT c.nama AS kategori, COALESCE(p.subkategori, N'(belum ada)') AS subkategori, COUNT(*) AS jumlah
FROM dbo.PRODUCTS p
JOIN dbo.CATEGORIES c ON c.id = p.category_id
WHERE p.status = 'aktif'
  AND (LOWER(c.nama) LIKE '%album%' OR LOWER(c.nama) LIKE '%frame%'
       OR LOWER(c.nama) LIKE '%bingkai%' OR LOWER(c.nama) LIKE '%pigura%')
GROUP BY c.nama, p.subkategori
ORDER BY c.nama, p.subkategori;
GO
