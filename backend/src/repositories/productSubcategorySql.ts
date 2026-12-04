import { sql, type SQL } from 'drizzle-orm';

/**
 * Subkategori EFEKTIF produk, dihitung langsung di SQL Server:
 *   kolom PRODUCTS.subkategori bila sudah diisi (pilihan admin), selain itu ditebak dari NAMA produk.
 * Jadi produk lama yang subkategorinya masih kosong langsung masuk kelompoknya
 * (mis. "Album Magnetik Full Cover 10s" → Album Magnetik) tanpa perlu menjalankan skrip UPDATE.
 *
 * Aturan sama dengan utils/productSubcategory.ts, frontend/src/lib/subcategories.ts,
 * dan db/07-subkategori-produk.sql; ubah keempatnya bersamaan.
 *
 * Kolom ditulis lengkap [PRODUCTS].[...]: pada query satu tabel Drizzle 1.0 rc membuang nama tabel
 * dari ${products.x}, sehingga di dalam subquery bisa terbaca sebagai kolom tabel lain
 * (bug yang sama dengan personProfile.ts). Tidak ada query yang memberi alias pada PRODUCTS.
 */
const NAMA = sql.raw('[PRODUCTS].[nama]');
const SUB = sql.raw('[PRODUCTS].[subkategori]');
const KATEGORI_ID = sql.raw('[PRODUCTS].[category_id]');

const namaKategori = sql`LOWER((SELECT c.nama FROM dbo.CATEGORIES c WHERE c.id = ${KATEGORI_ID}))`;
const namaKecil = sql`LOWER(${NAMA})`;
// Tanda baca jadi spasi lalu diapit spasi, supaya "double/linen" dan "PAS)" terbaca sebagai kata utuh.
// Pakai REPLACE (bukan TRANSLATE) agar jalan di semua versi SQL Server.
const kataNama = sql`(N' ' + LOWER(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(${NAMA}, N'/', N' '), N'(', N' '), N')', N' '), N',', N' '), N'.', N' '), N'-', N' '), N'+', N' ')) + N' ')`;

export const effectiveSubkategori: SQL<string | null> = sql<string | null>`COALESCE(${SUB}, CASE
  WHEN ${namaKategori} LIKE N'%album%' THEN CASE
      WHEN ${namaKecil} LIKE N'%album sambung%'  THEN N'Album Sambung'
      WHEN ${namaKecil} LIKE N'%album magnetik%' THEN N'Album Magnetik'
      WHEN ${namaKecil} LIKE N'%album mbt%'      THEN N'Album MBT'
      WHEN ${namaKecil} LIKE N'%album sticker%' OR ${namaKecil} LIKE N'%album stiker%' THEN N'Album Sticker'
      WHEN ${namaKecil} LIKE N'%album dlk%'      THEN N'Album DLK'
      WHEN ${namaKecil} LIKE N'%album dlb%'      THEN N'Album DLB'
    END
  WHEN ${namaKategori} LIKE N'%frame%' OR ${namaKategori} LIKE N'%bingkai%' OR ${namaKategori} LIKE N'%pigura%' THEN CASE
      WHEN ${kataNama} LIKE N'% ukir %'   THEN N'Frame Foto Ukir'
      WHEN ${kataNama} LIKE N'% double %' THEN N'Frame Foto Double'
      WHEN ${kataNama} LIKE N'% linen %'  THEN N'Frame Foto Linen'
      WHEN ${kataNama} LIKE N'% tepi %'   THEN N'Frame Foto Tepi'
      WHEN ${kataNama} LIKE N'% pas %'    THEN N'Frame Foto Pas'
    END
END)`;
