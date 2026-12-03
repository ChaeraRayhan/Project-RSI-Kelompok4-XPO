/*
 * Subkategori produk (keputusan Naila, 3 Des 2026).
 * Disimpan di kolom PRODUCTS.subkategori (teks). Daftar pilihannya ditentukan di sini per kategori,
 * dicocokkan dari NAMA kategori supaya tidak bergantung pada id di database:
 *   - nama kategori mengandung "album"                     → subkategori album
 *   - nama kategori mengandung "frame"/"bingkai"/"pigura"  → subkategori frame
 *   - kategori lain (Cetak Foto, Stiker, Pas Foto, …)      → tanpa subkategori
 *
 * Dipakai di: Portofolio (halaman subkategori), Katalog (filter ?subkategori=),
 * dan Kelola Katalog (pilihan subkategori saat tambah/ubah produk).
 */

export const ALBUM_SUBCATEGORIES = [
  'Album Sambung',
  'Album Magnetik',
  'Album MBT',
  'Album Sticker',
  'Album DLK',
  'Album DLB',
] as const

export const FRAME_SUBCATEGORIES = [
  'Frame Foto Pas',
  'Frame Foto Tepi',
  'Frame Foto Linen',
  'Frame Foto Double',
  'Frame Foto Ukir',
] as const

/** Daftar subkategori untuk satu kategori (kosong = kategori tanpa subkategori). */
export function subcategoriesFor(categoryName: string | null | undefined): readonly string[] {
  const name = (categoryName ?? '').toLowerCase()
  if (name.includes('album')) return ALBUM_SUBCATEGORIES
  if (name.includes('frame') || name.includes('bingkai') || name.includes('pigura')) return FRAME_SUBCATEGORIES
  return []
}

/** Subkategori dari URL katalog, mis. /katalog?category=3&subkategori=Album%20Magnetik. */
export function subcategoryFromSearch(search: string): string | null {
  const value = new URLSearchParams(search).get('subkategori')?.trim()
  return value ? value : null
}

/** Tautan Katalog untuk satu kategori (dan subkategori bila ada). */
export function catalogLinkFor(catalogPath: string, categoryId: number, subkategori?: string | null): string {
  const params = new URLSearchParams({ category: String(categoryId) })
  if (subkategori) params.set('subkategori', subkategori)
  return `${catalogPath}?${params.toString()}`
}
