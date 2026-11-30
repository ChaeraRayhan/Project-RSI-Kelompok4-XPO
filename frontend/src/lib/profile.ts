import type { UserRole } from '../types/auth'
import type { Profile } from '../types/profile'
import type { ProfileFormValues } from './validation'

/** "Naila Zhafira Putri" → "NZ" (avatar inisial). */
export function initialsOf(nama: string): string {
  const words = nama.trim().split(/\s+/).filter(Boolean)
  const letters = words.slice(0, 2).map((word) => word[0] ?? '')
  return letters.join('').toUpperCase() || '?'
}

export const ROLE_LABELS: Record<UserRole, string> = {
  customer: 'Akun Pelanggan',
  admin: 'Admin Studio',
  super_admin: 'Super Admin',
}

const monthYearFormatter = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' })

/** createdAt dari server → "November 2026" ("-" bila tanggal tidak terbaca, supaya halaman tidak macet). */
export function joinedSince(createdAt: string): string {
  const date = new Date(createdAt)
  return Number.isNaN(date.getTime()) ? '-' : monthYearFormatter.format(date)
}

/** Data diri yang masih kosong (akun lama tanpa data pelanggan/pegawai) → daftar nama kolom untuk pengingat. */
export function missingProfileFields(profile: Profile): string[] {
  const missing: string[] = []
  if (!profile.noHp.trim()) missing.push('nomor WhatsApp/HP')
  if (!profile.alamat?.trim()) missing.push('alamat')
  return missing
}

/** Nilai form dari data profil (alamat null → string kosong). */
export function profileToForm(profile: Profile): ProfileFormValues {
  return { nama: profile.nama, noHp: profile.noHp, alamat: profile.alamat ?? '' }
}
