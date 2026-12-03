/** Satu item dari GET /api/v1/categories (tanpa pagination). */
export interface Category {
  id: number
  nama: string
  deskripsi: string | null
}

export type ProductStatus = 'aktif' | 'nonaktif' | 'arsip'

/**
 * Satu item dari GET /api/v1/products (lihat productService.toDto di backend).
 * - harga  : null bila pengunjung belum login (TSD #12).
 * - fotoUrl: URL penuh dari backend (/media/public?key=…, penyimpanan Garage), null bila produk belum punya foto.
 * - Tidak ada nama kategori → cocokkan categoryId dengan daftar /categories.
 */
export interface Product {
  id: number
  categoryId: number
  /** Subkategori (mis. "Album Magnetik"); null untuk kategori tanpa subkategori. Lihat lib/subcategories.ts. */
  subkategori: string | null
  nama: string
  deskripsi: string | null
  spesifikasi: string | null
  harga: number | null
  stok: number
  fotoUrl: string | null
  status: ProductStatus
}

/** Metadata pagination dari backend (TSD 7.2). */
export interface PaginationMeta {
  current_page: number
  per_page: number
  total: number
  last_page: number
}
