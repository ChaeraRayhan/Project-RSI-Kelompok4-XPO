import type { UserRole } from './auth'

/** data dari GET /profile dan PUT /profile (customer & super_admin). */
export interface Profile {
  id: number
  nama: string
  noHp: string
  alamat: string | null
  email: string
  role: UserRole
  createdAt: string
}

/** Body PUT /profile (strict: hanya tiga field ini, email tidak bisa diubah). */
export interface UpdateProfilePayload {
  nama: string
  noHp: string
  alamat: string
}

/** Body PUT /profile/password. */
export interface ChangePasswordPayload {
  passwordLama: string
  passwordBaru: string
  konfirmasiPassword: string
}
