import { cleanParams, unwrapPage } from './api'
import type { Page } from './api'
import { unwrap } from './errors'
import { http } from './http'
import type { ApiEnvelope } from '../types/api'
import type {
  AdminPayment,
  CategoryPayload,
  PaymentFilter,
  PortfolioPayload,
  ProductPayload,
  UpdatableOrderStatus,
} from '../types/admin'
import type { Category, Product } from '../types/catalog'
import type { CancelledOrder } from '../types/order'
import type { Portfolio } from '../types/portfolio'

/*
 * API khusus admin & super_admin (SRS FR-012, FR-013, FR-014, FR-015, FR-019). TERSAMBUNG KE BACKEND.
 * Semua endpoint di sini dijaga backend dengan authorize('admin', 'super_admin').
 */

/** Unggahan gambar bisa lama untuk berkas besar. */
const UPLOAD_TIMEOUT = 120000

function toFormData(fields: Record<string, string | number | null>, image: File | null): FormData {
  const form = new FormData()
  for (const [key, value] of Object.entries(fields)) {
    // Kolom opsional yang kosong tidak dikirim (backend: nullable().optional()).
    if (value !== null && value !== '') form.append(key, String(value))
  }
  if (image) form.append('gambar', image)
  return form
}

// ------------------------------------------------------------------ Pembayaran (FR-014)

export const adminPaymentApi = {
  /** GET /payments?status=menunggu|terverifikasi|ditolak|semua (antrean menunggu paling lama di atas). */
  async list(status: PaymentFilter = 'menunggu', page = 1, perPage = 10): Promise<Page<AdminPayment>> {
    const response = await http.get<ApiEnvelope<AdminPayment[]>>('/payments', {
      params: { status, page, per_page: perPage },
    })
    return unwrapPage(response.data)
  },

  /**
   * PATCH /payments/{id}/verify. Setujui → pesanan otomatis "diterima" + notifikasi ke pelanggan.
   * Tolak → catatan wajib (3–255). 409 ERR-VER-03 sudah diproses orang lain.
   */
  async verify(paymentId: number, approve: boolean, catatan: string): Promise<void> {
    const note = catatan.trim()
    const body = approve ? (note ? { status: 'terverifikasi', catatan: note } : { status: 'terverifikasi' }) : { status: 'ditolak', catatan: note }
    await http.patch(`/payments/${paymentId}/verify`, body)
  },
}

// ------------------------------------------------------------------ Status pesanan (FR-015, FR-019)

export const adminOrderApi = {
  /**
   * PATCH /orders/{id}/status { status, catatan? }. Backend otomatis mengirim notifikasi ke pelanggan;
   * catatan ikut di pesan untuk "dikirim" & "siap_diambil" (mis. nomor resi / jam ambil).
   * 409 ERR-STS-01 urutan salah, ERR-STS-03 belum lunas.
   */
  async updateStatus(orderId: number, status: UpdatableOrderStatus, catatan: string): Promise<void> {
    const note = catatan.trim()
    await http.patch(`/orders/${orderId}/status`, note ? { status, catatan: note } : { status })
  },

  /** PATCH /orders/{id}/cancel oleh staf (status menunggu_pembayaran, diterima, dikemas). */
  async cancel(orderId: number, alasan: string): Promise<CancelledOrder> {
    const response = await http.patch<ApiEnvelope<CancelledOrder>>(`/orders/${orderId}/cancel`, { alasan })
    return unwrap(response.data)
  },

  /** GET /order-files/{id} → URL bertanda tangan 300 detik untuk berkas cetak pelanggan. */
  async fileUrl(fileId: number): Promise<string> {
    const response = await http.get<ApiEnvelope<{ url: string; expires_in: number }>>(`/order-files/${fileId}`)
    return unwrap(response.data).url
  },
}

// ------------------------------------------------------------------ Katalog (FR-013)

export interface AdminProductQuery {
  search?: string
  category?: number | null
  page?: number
  per_page?: number
}

export const adminProductApi = {
  /** GET /products (hanya produk aktif; produk arsip tidak tampil). */
  async list(query: AdminProductQuery = {}): Promise<Page<Product>> {
    const response = await http.get<ApiEnvelope<Product[]>>('/products', { params: cleanParams({ ...query }) })
    return unwrapPage(response.data)
  },

  /** POST /products (multipart, gambar wajib). 409 ERR-CNF-01 nama dipakai; 415/413 ERR-UGP-01/02 gambar. */
  async create(payload: ProductPayload, image: File): Promise<Product> {
    const response = await http.post<ApiEnvelope<Product>>('/products', toFormData({ ...payload }, image), { timeout: UPLOAD_TIMEOUT })
    return unwrap(response.data)
  },

  /** PUT /products/{id} (multipart, gambar opsional = tetap memakai foto lama). */
  async update(id: number, payload: ProductPayload, image: File | null): Promise<Product> {
    const response = await http.put<ApiEnvelope<Product>>(`/products/${id}`, toFormData({ ...payload }, image), { timeout: UPLOAD_TIMEOUT })
    return unwrap(response.data)
  },

  /**
   * DELETE /products/{id}. Backend menghapus permanen produk yang belum pernah dipesan, atau
   * mengarsipkannya (hilang dari katalog, riwayat pesanan tetap utuh). Respons tidak membedakan keduanya.
   */
  async remove(id: number): Promise<void> {
    await http.delete(`/products/${id}`)
  },
}

// ------------------------------------------------------------------ Kategori (dipakai Katalog & Portofolio)

export const adminCategoryApi = {
  async create(payload: CategoryPayload): Promise<Category> {
    const response = await http.post<ApiEnvelope<Category>>('/categories', payload)
    return unwrap(response.data)
  },
  async update(id: number, payload: CategoryPayload): Promise<Category> {
    const response = await http.put<ApiEnvelope<Category>>(`/categories/${id}`, payload)
    return unwrap(response.data)
  },
  /** 409 ERR-CNF-01 bila masih dipakai produk atau portofolio. */
  async remove(id: number): Promise<void> {
    await http.delete(`/categories/${id}`)
  },
}

// ------------------------------------------------------------------ Portofolio (FR-012)

export const adminPortfolioApi = {
  async create(payload: PortfolioPayload, image: File): Promise<Portfolio> {
    const response = await http.post<ApiEnvelope<Portfolio>>('/portfolios', toFormData({ ...payload }, image), { timeout: UPLOAD_TIMEOUT })
    return unwrap(response.data)
  },
  async update(id: number, payload: PortfolioPayload, image: File | null): Promise<Portfolio> {
    const response = await http.put<ApiEnvelope<Portfolio>>(`/portfolios/${id}`, toFormData({ ...payload }, image), { timeout: UPLOAD_TIMEOUT })
    return unwrap(response.data)
  },
  async remove(id: number): Promise<void> {
    await http.delete(`/portfolios/${id}`)
  },
}
