import axios from 'axios'

/** Alamat API dari .env (VITE_API_BASE_URL). Ubah .env harus restart `npm run dev`. */
export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3001/api/v1'

/** Event global saat sesi habis/tidak valid; AuthContext mendengarkannya lalu mengosongkan user. */
export const AUTH_UNAUTHORIZED_EVENT = 'auth:unauthorized'

/**
 * Satu instance Axios untuk seluruh aplikasi (pola praktikum).
 * withCredentials: true → browser otomatis mengirim cookie HttpOnly `xpo_session`.
 * Frontend TIDAK pernah membaca atau menyimpan token sendiri.
 * Content-Type tidak diset di sini: Axios mengisi JSON untuk objek dan multipart untuk FormData.
 */
export const http = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 15000,
  headers: { Accept: 'application/json' },
})

// 401 di endpoint ini adalah jawaban normal (belum login / login gagal), bukan tanda sesi habis.
const AUTH_ENDPOINTS = ['/auth/me', '/auth/login', '/auth/register', '/auth/logout']

http.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status
      const code = (error.response?.data as { error_code?: string } | undefined)?.error_code
      const url = error.config?.url ?? ''
      const isAuthEndpoint = AUTH_ENDPOINTS.some((path) => url.startsWith(path))
      // 403 ERR-LGN-04 = akun diblokir saat sesi berjalan → diperlakukan sama: keluar paksa.
      if (!isAuthEndpoint && (status === 401 || (status === 403 && code === 'ERR-LGN-04'))) {
        // detail.blocked → AuthContext membawa pengguna ke /login?alasan=diblokir (pesan akun diblokir).
        window.dispatchEvent(new CustomEvent(AUTH_UNAUTHORIZED_EVENT, { detail: { blocked: status === 403 } }))
      }
    }
    return Promise.reject(error)
  },
)
