export type UserRole = 'customer' | 'admin' | 'super_admin'

/** Body POST /api/v1/auth/register (backend menolak field lain, termasuk konfirmasi password). */
export interface RegisterPayload {
  nama: string
  email: string
  noHp: string
  alamat: string
  password: string
}

/** data dari POST /auth/register (201). Registrasi TIDAK otomatis login. */
export interface RegisteredUser {
  id: number
  nama: string
  email: string
  role: UserRole
  status: 'aktif'
}

/** User yang sedang login (data.user dari POST /auth/login, juga dasar GET /auth/me). */
export interface AuthUser {
  id: number
  nama: string
  email: string
  role: UserRole
}

/** data dari GET /auth/me (data akun lengkap dari sesi cookie). */
export interface AccountInfo extends AuthUser {
  noHp: string
  alamat: string | null
  status: 'aktif' | 'blokir'
}

/** Body POST /api/v1/auth/login. Backend hanya menerima email (bukan nama pengguna). */
export interface LoginPayload {
  email: string
  password: string
}

/** data dari POST /auth/login (200). Token TIDAK ada di body: dipasang sebagai cookie HttpOnly. */
export interface LoginResponse {
  expires_in: number
  user: AuthUser
}

/** Body POST /api/v1/auth/reset-password (token 64 karakter heksadesimal dari tautan email). */
export interface ResetPasswordPayload {
  token: string
  password: string
  confirmPassword: string
}
