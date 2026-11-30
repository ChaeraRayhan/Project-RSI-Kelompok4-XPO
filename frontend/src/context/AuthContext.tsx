import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { authApi } from '../lib/api'
import { AUTH_UNAUTHORIZED_EVENT } from '../lib/http'
import type { AccountInfo, AuthUser, LoginPayload } from '../types/auth'

interface AuthState {
  /** null = pengunjung (belum login). */
  user: AuthUser | null
  /** false selama pengecekan sesi awal (GET /auth/me) belum selesai. */
  isReady: boolean
  /** Kirim email & kata sandi; berhasil → user terisi. Error dilempar ke pemanggil. */
  login: (payload: LoginPayload) => Promise<AuthUser>
  /** Hapus sesi di server (cookie) lalu kosongkan user. */
  logout: () => Promise<void>
  /** Perbarui data user di memori (mis. nama setelah PUT /profile) tanpa memanggil server. */
  updateUser: (changes: Partial<Pick<AuthUser, 'nama'>>) => void
}

const AuthContext = createContext<AuthState>({
  user: null,
  isReady: false,
  login: () => Promise.reject(new Error('AuthProvider belum dipasang')),
  logout: () => Promise.resolve(),
  updateUser: () => undefined,
})

function toAuthUser({ id, nama, email, role }: AccountInfo | AuthUser): AuthUser {
  return { id, nama, email, role }
}

/*
 * TERSAMBUNG KE BACKEND (cookie HttpOnly `xpo_session`, lihat lib/http.ts).
 *   - saat aplikasi dibuka: GET /auth/me → 200 user, 401 pengunjung; lalu isReady = true.
 *     (Frontend tidak bisa membaca cookie HttpOnly, jadi sesi selalu ditanyakan ke server.)
 *   - login  → POST /auth/login, user dari data.user
 *   - logout → POST /auth/logout (cookie dihapus server), user = null
 *   - event 'auth:unauthorized' dari interceptor Axios (sesi habis 24 jam / akun diblokir) → user = null
 */
/**
 * Akun diblokir di tengah sesi: cookie dihapus lewat POST /auth/logout (optionalAuthenticate, tetap berhasil),
 * lalu pindah ke /login?alasan=diblokir yang menampilkan "Akun Anda telah diblokir, silakan hubungi admin".
 * Karena cookie sudah dihapus, kunjungan berikutnya kembali menjadi pengunjung biasa (tidak dialihkan terus).
 */
function endBlockedSession() {
  authApi
    .logout()
    .catch(() => undefined)
    .finally(() => {
      if (!window.location.pathname.startsWith('/login')) window.location.assign('/login?alasan=diblokir')
    })
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isReady, setIsReady] = useState(false)

  useEffect(() => {
    let active = true
    authApi
      .me()
      .then((account) => {
        if (active) setUser(toAuthUser(account))
      })
      .catch((error: unknown) => {
        // 401 = belum login. Error jaringan juga dianggap pengunjung; halaman publik tetap bisa dibuka.
        if (active) setUser(null)
        // 403 ERR-LGN-04 = sesi milik akun yang diblokir → keluarkan & tampilkan pesan blokir.
        const code = (error as { response?: { data?: { error_code?: string } } })?.response?.data?.error_code
        if (code === 'ERR-LGN-04') endBlockedSession()
      })
      .finally(() => {
        if (active) setIsReady(true)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const handleUnauthorized = (event: Event) => {
      setUser(null)
      // Akun diblokir saat sedang masuk → halaman Masuk dengan pesan "Akun Anda telah diblokir".
      if ((event as CustomEvent<{ blocked?: boolean }>).detail?.blocked === true) endBlockedSession()
    }
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized)
    return () => window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized)
  }, [])

  const login = useCallback(async (payload: LoginPayload) => {
    const { user: loggedIn } = await authApi.login(payload)
    const next = toAuthUser(loggedIn)
    setUser(next)
    return next
  }, [])

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } finally {
      setUser(null)
    }
  }, [])

  const updateUser = useCallback((changes: Partial<Pick<AuthUser, 'nama'>>) => {
    setUser((current) => (current ? { ...current, ...changes } : current))
  }, [])

  const value = useMemo(
    () => ({ user, isReady, login, logout, updateUser }),
    [user, isReady, login, logout, updateUser],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
