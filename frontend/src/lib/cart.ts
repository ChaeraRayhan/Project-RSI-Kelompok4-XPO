import type { CartItem } from '../types/cart'
import type { Product } from '../types/catalog'

/*
 * Hitungan keranjang untuk TAMPILAN saja. Total resmi dihitung backend
 * (GET /cart → total, POST /orders → totalHarga). Klien tidak pernah mengirim total.
 */

export function withQty(item: CartItem, qty: number): CartItem {
  const subtotalCents = Math.round(item.product.harga * 100) * qty
  return { ...item, qty, subtotal: subtotalCents / 100 }
}

export function cartTotal(items: CartItem[]) {
  return items.reduce((sum, item) => sum + Math.round(item.subtotal * 100), 0) / 100
}

export function cartQuantity(items: CartItem[]) {
  return items.reduce((sum, item) => sum + item.qty, 0)
}

/** Tambah produk ke keranjang: baris yang sama ditambah jumlahnya (maks. stok). */
export function addProductToCart(items: CartItem[], product: Product): CartItem[] {
  const existing = items.find((item) => item.product.id === product.id)
  if (existing) {
    return items.map((item) =>
      item.id === existing.id ? withQty(item, Math.min(item.qty + 1, item.product.stok)) : item,
    )
  }
  const nextId = items.reduce((max, item) => Math.max(max, item.id), 0) + 1
  return [
    ...items,
    withQty(
      {
        id: nextId,
        product: {
          id: product.id,
          nama: product.nama,
          harga: product.harga ?? 0,
          fotoUrl: product.fotoUrl,
          stok: product.stok,
          tersedia: product.status === 'aktif',
        },
        qty: 1,
        subtotal: 0,
      },
      1,
    ),
  ]
}
