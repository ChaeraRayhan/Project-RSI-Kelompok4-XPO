import type { Product } from '../types/catalog'

/**
 * Batas "stok menipis". Disamakan dengan dashboard admin di backend
 * (userRepository.getAdminDashboard: stok <= 5) supaya angkanya konsisten.
 */
export const LOW_STOCK_THRESHOLD = 5

export type StockFilter = 'all' | 'available' | 'low'
export type SortOption = 'name' | 'price-asc' | 'price-desc' | 'stock-desc'

export function isLowStock(product: Product) {
  return product.stok > 0 && product.stok <= LOW_STOCK_THRESHOLD
}

/** Baris pertama spesifikasi dipakai sebagai ringkasan singkat di kartu. */
export function specSummary(product: Product) {
  return product.spesifikasi?.split('\n')[0]?.trim() || null
}

/** Spesifikasi lengkap (tanpa baris ringkasan) untuk modal detail. */
export function specDetail(product: Product) {
  const lines = product.spesifikasi?.split('\n').slice(1).join('\n').trim()
  return lines || null
}

/*
 * Filter stok & urutan dijalankan di browser, HANYA pada halaman yang sedang tampil:
 * backend GET /products belum punya parameter sort/stok (selalu urut nama A–Z).
 */
export function applyStockFilter(products: Product[], filter: StockFilter) {
  if (filter === 'available') return products.filter((product) => product.stok > 0)
  if (filter === 'low') return products.filter(isLowStock)
  return products
}

export function sortProducts(products: Product[], sort: SortOption) {
  const sorted = [...products]
  if (sort === 'price-asc') sorted.sort((a, b) => (a.harga ?? 0) - (b.harga ?? 0))
  else if (sort === 'price-desc') sorted.sort((a, b) => (b.harga ?? 0) - (a.harga ?? 0))
  else if (sort === 'stock-desc') sorted.sort((a, b) => b.stok - a.stok)
  else sorted.sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
  return sorted
}
