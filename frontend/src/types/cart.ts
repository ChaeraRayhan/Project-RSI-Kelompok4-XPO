/** Satu baris keranjang dari GET /api/v1/cart (lihat cartService.getCart di backend). */
export interface CartItem {
  /** id baris keranjang → dipakai PUT/DELETE /cart/{itemId} */
  id: number
  product: {
    id: number
    nama: string
    harga: number
    fotoUrl: string | null
    stok: number
    /** false bila produk diarsipkan/nonaktif → tidak bisa di-checkout */
    tersedia: boolean
  }
  qty: number
  subtotal: number
}

/** data dari GET /api/v1/cart (tanpa pagination). */
export interface Cart {
  items: CartItem[]
  total: number
}
