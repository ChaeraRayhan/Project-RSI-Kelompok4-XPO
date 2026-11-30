import axios from 'axios'
import type { ApiEnvelope, ApiFieldError } from '../types/api'

/** Error yang sudah dirapikan: status HTTP (0 = jaringan), kode error backend, pesan, detail field. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: ApiFieldError[]

  constructor(status: number, code: string, message: string, details: ApiFieldError[] = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

function isFieldError(value: unknown): value is ApiFieldError {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as ApiFieldError).field === 'string' &&
    typeof (value as ApiFieldError).message === 'string'
  )
}

/** Ubah error apa pun (Axios, jaringan, timeout) menjadi ApiError dengan pesan yang aman ditampilkan. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error

  if (axios.isAxiosError(error)) {
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return new ApiError(0, 'TIMEOUT', 'Server terlalu lama merespons. Silakan coba lagi.')
    }
    if (!error.response) {
      return new ApiError(
        0,
        'NETWORK_ERROR',
        'Tidak dapat terhubung ke server. Pastikan backend sudah berjalan, lalu coba lagi.',
      )
    }

    const { status } = error.response
    const body = error.response.data as Partial<ApiEnvelope<unknown>> | undefined
    const details = Array.isArray(body?.errors) ? body.errors.filter(isFieldError) : []
    const code = body?.error_code ?? `HTTP_${status}`
    // 503 berkode (mis. ERR-UFT-04 / ERR-PAY-04 penyimpanan Garage bermasalah) membawa pesan yang jelas dari backend;
    // error 5xx lain disamarkan supaya detail server tidak tampil ke pelanggan.
    const isKnownUnavailable = status === 503 && Boolean(body?.error_code) && Boolean(body?.message)
    const message =
      status >= 500 && !isKnownUnavailable
        ? 'Server sedang bermasalah. Silakan coba beberapa saat lagi.'
        : body?.message || 'Permintaan tidak dapat diproses.'
    return new ApiError(status, code, message, details)
  }

  return new ApiError(0, 'UNKNOWN', 'Terjadi kesalahan. Silakan coba lagi.')
}

/** Ambil `data` dari envelope; data null dianggap respons rusak. */
export function unwrap<T>(body: ApiEnvelope<T>): T {
  if (body.data === null || body.data === undefined) {
    throw new ApiError(500, 'EMPTY_RESPONSE', 'Respons server tidak lengkap.')
  }
  return body.data
}
