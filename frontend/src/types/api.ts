import type { PaginationMeta } from './catalog'

/** Bentuk semua respons backend XPO: { status, data, message, errors, error_code? }. */
export interface ApiEnvelope<T> {
  status: 'success' | 'error'
  data: T | null
  message: string
  errors: unknown
  meta?: PaginationMeta
  error_code?: string
}

/** Isi `errors` saat validasi gagal (422). */
export interface ApiFieldError {
  field: string
  message: string
}
