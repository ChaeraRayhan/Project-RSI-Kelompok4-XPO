import type { OrderStatus, PaymentMethod, PaymentStatus } from './order'

/** Satu baris GET /api/v1/payments (admin & super_admin). */
export interface AdminPayment {
  id: number
  orderId: number
  nomorPesanan: string
  namaCustomer: string | null
  metode: PaymentMethod
  jumlah: number
  status: PaymentStatus
  catatan: string | null
  createdAt: string
}

export type PaymentFilter = PaymentStatus | 'semua'

/** Status yang boleh diisi admin lewat PATCH /orders/{id}/status (validator backend). */
export type UpdatableOrderStatus = Extract<OrderStatus, 'diterima' | 'dikemas' | 'dikirim' | 'siap_diambil' | 'selesai'>

/** Isian POST/PUT /products (multipart; gambar wajib saat tambah). */
export interface ProductPayload {
  nama: string
  categoryId: number
  /** Wajib untuk kategori Album & Frame, null untuk kategori lain (lib/subcategories.ts). */
  subkategori: string | null
  harga: number
  stok: number
  /** Hanya saat mengubah: stok ketika form dibuka, supaya penjualan sementara itu tidak tertimpa. */
  stokAwal?: number
  deskripsi: string | null
  spesifikasi: string | null
}

/** Isian POST/PUT /portfolios (multipart; gambar wajib saat tambah). */
export interface PortfolioPayload {
  judul: string
  categoryId: number
  deskripsi: string | null
}

/** Isian POST/PUT /categories (JSON). */
export interface CategoryPayload {
  nama: string
  deskripsi: string | null
}
