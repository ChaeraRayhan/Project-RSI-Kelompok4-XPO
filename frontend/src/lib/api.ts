import { unwrap } from './errors'
import { http } from './http'
import type { ApiEnvelope } from '../types/api'
import type {
  AccountInfo,
  LoginPayload,
  LoginResponse,
  RegisterPayload,
  RegisteredUser,
  ResetPasswordPayload,
} from '../types/auth'
import type { Cart } from '../types/cart'
import type { Category, PaginationMeta, Product } from '../types/catalog'
import type {
  AppNotification,
  CancelledOrder,
  CreateOrderPayload,
  OrderDetail,
  OrderStatus,
  OrderSummary,
  OrderTracking,
  PaymentMethod,
  PrintFilePayload,
  SubmittedPayment,
} from '../types/order'
import type { Portfolio } from '../types/portfolio'
import type { ChangePasswordPayload, Profile, UpdateProfilePayload } from '../types/profile'

/*
 * Fungsi API dikelompokkan per domain (pola praktikum). Semua mengembalikan `data` dari envelope;
 * error dilempar apa adanya lalu dirapikan dengan toApiError() di pemanggil.
 */

/** Daftar berhalaman: data + meta pagination dari backend. */
export interface Page<T> {
  data: T[]
  meta: PaginationMeta
}

export function unwrapPage<T>(body: ApiEnvelope<T[]>): Page<T> {
  const data = body.data ?? []
  return {
    data,
    meta: body.meta ?? { current_page: 1, per_page: data.length, total: data.length, last_page: 1 },
  }
}

/** Buang parameter kosong supaya URL rapi (mis. search='' tidak dikirim). */
export function cleanParams(params: Record<string, string | number | null | undefined>) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  )
}

// ------------------------------------------------------------------ Auth & profil

export const authApi = {
  /** POST /auth/register → akun baru (TIDAK otomatis login). 409 ERR-REG-03 email/HP sudah dipakai. */
  async register(payload: RegisterPayload): Promise<RegisteredUser> {
    const response = await http.post<ApiEnvelope<RegisteredUser>>('/auth/register', payload)
    return unwrap(response.data)
  },

  /** POST /auth/login → backend memasang cookie HttpOnly; body hanya { expires_in, user }. */
  async login(payload: LoginPayload): Promise<LoginResponse> {
    const response = await http.post<ApiEnvelope<LoginResponse>>('/auth/login', payload)
    return unwrap(response.data)
  },

  /** GET /auth/me → data akun dari cookie yang tersimpan. 401 = belum login / sesi habis. */
  async me(): Promise<AccountInfo> {
    const response = await http.get<ApiEnvelope<AccountInfo>>('/auth/me')
    return unwrap(response.data)
  },

  /** POST /auth/logout → backend selalu menghapus cookie (data: null). */
  async logout(): Promise<void> {
    await http.post('/auth/logout')
  },

  /**
   * POST /auth/forgot-password { email } (FR-021). Balasan SELALU sama, email terdaftar atau tidak
   * (supaya tidak bisa dipakai menebak email). 422 ERR-RST-01 format email, 429 ERR-RATE-01 terlalu sering.
   */
  async forgotPassword(email: string): Promise<string> {
    const response = await http.post<ApiEnvelope<null>>('/auth/forgot-password', { email })
    return response.data.message
  },

  /** POST /auth/reset-password { token, password, confirmPassword }. 422 ERR-RST-02 token tidak valid/kedaluwarsa. */
  async resetPassword(payload: ResetPasswordPayload): Promise<string> {
    const response = await http.post<ApiEnvelope<null>>('/auth/reset-password', payload)
    return response.data.message
  },
}

/**
 * Data profil mentah dari backend. Data orang (nama, noHp, alamat) dibaca dari PELANGGAN (customer) atau PEGAWAI
 * (super admin) lewat subquery (backend/src/repositories/personProfile.ts). Bila akun belum punya baris di tabel itu
 * (mis. akun lama / dibuat langsung di database), backend mengirim nama = email, noHp = null, alamat = null.
 */
type RawProfile = Omit<Profile, 'nama' | 'noHp'> & { nama: string | null; noHp: string | null }

/** Ratakan nilai null supaya halaman Profil tidak macet (layar putih) saat data orang belum lengkap. */
function toProfile(raw: RawProfile): Profile {
  return {
    ...raw,
    nama: raw.nama?.trim() || raw.email,
    noHp: raw.noHp ?? '',
    alamat: raw.alamat ?? null,
    createdAt: raw.createdAt ?? '',
  }
}

/** Profil akun sendiri. Hanya customer & super_admin (admin → 403). */
export const profileApi = {
  async get(): Promise<Profile> {
    const response = await http.get<ApiEnvelope<RawProfile>>('/profile')
    return toProfile(unwrap(response.data))
  },

  /** PUT /profile { nama, noHp, alamat }. 409 ERR-REG-03 bila nomor HP dipakai akun lain. */
  async update(payload: UpdateProfilePayload): Promise<Profile> {
    const response = await http.put<ApiEnvelope<RawProfile>>('/profile', payload)
    return toProfile(unwrap(response.data))
  },

  /** PUT /profile/password. 422 ERR-PRF-05 bila kata sandi lama salah. Sesi tetap aktif. */
  async changePassword(payload: ChangePasswordPayload): Promise<void> {
    await http.put('/profile/password', payload)
  },
}

// ------------------------------------------------------------------ Katalog & portofolio

export interface ProductQuery {
  search?: string
  category?: number | null
  /** Nama subkategori persis, mis. "Album Magnetik". */
  subkategori?: string | null
  page?: number
  per_page?: number
}

export const catalogApi = {
  /** GET /categories (publik, tanpa pagination). Dipakai Katalog, Portofolio, Beranda. */
  async categories(): Promise<Category[]> {
    const response = await http.get<ApiEnvelope<Category[]>>('/categories')
    return response.data.data ?? []
  },

  /** GET /products?search=&category=&subkategori=&page=&per_page= (hanya produk aktif; harga null bila tamu). */
  async products(query: ProductQuery = {}): Promise<Page<Product>> {
    const response = await http.get<ApiEnvelope<Product[]>>('/products', { params: cleanParams({ ...query }) })
    return unwrapPage(response.data)
  },

  /** GET /products/{id} → stok terbaru satu produk. 404 ERR-KTL-01 bila produk diarsipkan/nonaktif. */
  async product(id: number): Promise<Product> {
    const response = await http.get<ApiEnvelope<Product>>(`/products/${id}`)
    return unwrap(response.data)
  },
}

export interface PortfolioQuery {
  category?: number | null
  page?: number
  per_page?: number
}

export const portfolioApi = {
  /** GET /portfolios?category=&page=&per_page= (publik). */
  async list(query: PortfolioQuery = {}): Promise<Page<Portfolio>> {
    const response = await http.get<ApiEnvelope<Portfolio[]>>('/portfolios', { params: cleanParams({ ...query }) })
    return unwrapPage(response.data)
  },
}

// ------------------------------------------------------------------ Keranjang (customer & super_admin)

export const cartApi = {
  async get(): Promise<Cart> {
    const response = await http.get<ApiEnvelope<Cart>>('/cart')
    return unwrap(response.data)
  },

  /** POST /cart { productId, qty } → isi keranjang terbaru. 409 ERR-PSN-01 stok kurang. */
  async add(productId: number, qty = 1): Promise<Cart> {
    const response = await http.post<ApiEnvelope<Cart>>('/cart', { productId, qty })
    return unwrap(response.data)
  },

  /** PUT /cart/{itemId} { qty } → isi keranjang terbaru. */
  async update(itemId: number, qty: number): Promise<Cart> {
    const response = await http.put<ApiEnvelope<Cart>>(`/cart/${itemId}`, { qty })
    return unwrap(response.data)
  },

  /** DELETE /cart/{itemId} → data null (muat ulang keranjang sesudahnya). */
  async remove(itemId: number): Promise<void> {
    await http.delete(`/cart/${itemId}`)
  },
}

// ------------------------------------------------------------------ Pesanan & file cetak

export interface OrderQuery {
  status?: OrderStatus
  page?: number
  per_page?: number
}

export const orderApi = {
  /** GET /orders?status= → riwayat pesanan milik customer (staf: semua). */
  async list(query: OrderQuery = {}): Promise<Page<OrderSummary>> {
    const response = await http.get<ApiEnvelope<OrderSummary[]>>('/orders', { params: cleanParams({ ...query }) })
    return unwrapPage(response.data)
  },

  /** GET /orders/{id} → detail + items[].files. 404 bila bukan milik customer. */
  async get(orderId: number): Promise<OrderDetail> {
    const response = await http.get<ApiEnvelope<OrderDetail>>(`/orders/${orderId}`)
    return unwrap(response.data)
  },

  /** POST /orders → checkout SELURUH keranjang. 409 ERR-PSN-01 stok kurang, 422 keranjang kosong/alamat kosong. */
  async create(payload: CreateOrderPayload): Promise<OrderDetail> {
    const response = await http.post<ApiEnvelope<OrderDetail>>('/orders', payload)
    return unwrap(response.data)
  },

  /**
   * POST /orders/{id}/files (multipart, SATU file per request).
   * 415 ERR-UFT-01 format, 413 ERR-UFT-02 ukuran, 422 ERR-UFT-03 spesifikasi, 503 ERR-UFT-04 penyimpanan,
   * 409 batas 20 file / status pesanan.
   */
  async uploadFile(orderId: number, file: File, payload: PrintFilePayload): Promise<void> {
    const form = new FormData()
    form.append('file_foto', file)
    form.append('orderItemId', String(payload.orderItemId))
    form.append('jenisLayanan', payload.jenisLayanan)
    form.append('ukuranCetak', payload.ukuranCetak)
    form.append('jenisKertas', payload.jenisKertas)
    form.append('jumlahCetak', String(payload.jumlahCetak))
    // Content-Type multipart (dengan boundary) diisi otomatis oleh browser.
    await http.post(`/orders/${orderId}/files`, form, { timeout: 120000 })
  },

  /** GET /orders/{id}/tracking → riwayat status (catatan & waktu). */
  async tracking(orderId: number): Promise<OrderTracking> {
    const response = await http.get<ApiEnvelope<OrderTracking>>(`/orders/${orderId}/tracking`)
    return unwrap(response.data)
  },

  /**
   * PATCH /orders/{id}/cancel { alasan (3–255) }. Customer hanya saat menunggu_pembayaran/diterima.
   * 409 ERR-BTL-01 sudah diproses, 404 ERR-BTL-02 tidak ditemukan, 422 ERR-BTL-04 alasan kosong.
   */
  async cancel(orderId: number, alasan: string): Promise<CancelledOrder> {
    const response = await http.patch<ApiEnvelope<CancelledOrder>>(`/orders/${orderId}/cancel`, { alasan })
    return unwrap(response.data)
  },

  /**
   * POST /orders/{id}/payment (multipart): bukti_pembayaran + metode (QRIS|transfer).
   * 415 ERR-PAY-01 format, 413 ERR-PAY-02 ukuran, 422 ERR-PAY-03 belum lengkap, 503 ERR-PAY-04 gagal simpan,
   * 409 ERR-PAY-05 bukan menunggu_pembayaran. Unggah ulang mengganti bukti yang masih menunggu.
   */
  async pay(orderId: number, metode: PaymentMethod, proof: File): Promise<SubmittedPayment> {
    const form = new FormData()
    form.append('bukti_pembayaran', proof)
    form.append('metode', metode)
    const response = await http.post<ApiEnvelope<SubmittedPayment>>(`/orders/${orderId}/payment`, form, {
      timeout: 120000,
    })
    return unwrap(response.data)
  },
}

/** Notifikasi pesanan (customer & super_admin), mis. pembayaran diterima / pesanan siap diambil. */
/** Bukti pembayaran milik sendiri (TSD #35): URL bertanda tangan, berlaku 300 detik. */
export const paymentApi = {
  async proofUrl(paymentId: number): Promise<string> {
    const response = await http.get<ApiEnvelope<{ url: string; expires_in: number }>>(`/payments/${paymentId}/proof`)
    return unwrap(response.data).url
  },
}

export const notificationApi = {
  async list(unreadOnly = false): Promise<AppNotification[]> {
    const response = await http.get<ApiEnvelope<AppNotification[]>>('/notifications', {
      params: unreadOnly ? { unread: 'true' } : undefined,
    })
    return response.data.data ?? []
  },

  async markRead(notificationId: number): Promise<void> {
    await http.patch(`/notifications/${notificationId}/read`)
  },
}
