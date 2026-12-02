import type { AuthUser, UserRole } from '../types/auth'
import { ROUTES } from './navigation'
import type { AccountStatus, AdminAccount, AuditLogEntry } from '../types/superAdmin'

/*
 * Aturan & label untuk halaman super admin. Aturan blokir/hapus disalin dari
 * backend/src/repositories/userRepository.ts (updateAdminUserStatus, softDeleteAdminUser) supaya
 * tombol sudah dinonaktifkan sebelum backend menolak (409 ERR-ACC-04). Backend tetap penentu akhir.
 */

export const ACCOUNT_STATUS_LABELS: Record<AccountStatus, string> = {
  aktif: 'Aktif',
  blokir: 'Diblokir',
}

export const ACCOUNT_STATUS_TONES: Record<AccountStatus, string> = {
  aktif: 'bg-secondary-container/30 text-secondary',
  blokir: 'bg-error-container/40 text-error',
}

/** Label peran singkat untuk tabel. */
export const ROLE_SHORT_LABELS: Record<UserRole, string> = {
  customer: 'Pelanggan',
  admin: 'Admin',
  super_admin: 'Super Admin',
}

/** Alasan tombol Blokir tidak bisa dipakai (null = boleh). Mengaktifkan kembali selalu boleh. */
export function blockRestriction(target: AdminAccount, me: AuthUser): string | null {
  if (target.id === me.id) return 'Anda tidak dapat memblokir akun sendiri.'
  if (target.role === 'super_admin') return 'Akun Super Admin tidak dapat diblokir. Ubah perannya menjadi Admin terlebih dahulu.'
  return null
}

/** Alasan tombol Hapus tidak bisa dipakai (null = boleh). */
export function deleteRestriction(target: AdminAccount, me: AuthUser): string | null {
  if (target.id === me.id) return 'Anda tidak dapat menghapus akun sendiri.'
  if (target.role === 'super_admin') return 'Akun Super Admin tidak dapat dihapus. Ubah perannya menjadi Admin terlebih dahulu.'
  return null
}

// ------------------------------------------------------------------ Navigasi Kelola Akun

/** staf → /admin/akun, pelanggan → /admin/pelanggan */
export function accountListUrl(scope: 'staf' | 'pelanggan'): string {
  return scope === 'staf' ? ROUTES.adminAccounts : ROUTES.adminCustomers
}

/** Halaman kelola satu akun: /admin/akun/kelola?id=9 atau /admin/pelanggan/kelola?id=24 */
export function accountDetailUrl(scope: 'staf' | 'pelanggan', id: number): string {
  return `${scope === 'staf' ? ROUTES.adminAccountDetail : ROUTES.adminCustomerDetail}?id=${id}`
}

/** Kembali ke daftar dengan pesan hasil: dibuat / dihapus / hilang (akun sudah tidak ada). */
export function accountListUrlWithNotice(scope: 'staf' | 'pelanggan', pesan: 'dibuat' | 'dihapus' | 'hilang', nama?: string, email?: string): string {
  const params = new URLSearchParams({ pesan })
  if (nama) params.set('nama', nama)
  if (email) params.set('email', email)
  return `${accountListUrl(scope)}?${params.toString()}`
}

/** Pesan di atas daftar akun dari ?pesan= (lihat accountListUrlWithNotice). */
export function accountListNotice(search: string): { type: 'success' | 'error'; text: string } | null {
  const params = new URLSearchParams(search)
  const nama = params.get('nama')?.slice(0, 100) ?? 'Akun'
  const email = params.get('email')?.slice(0, 100)
  switch (params.get('pesan')) {
    case 'dibuat':
      return { type: 'success', text: `Akun admin ${nama}${email ? ` (${email})` : ''} dibuat dan sudah bisa dipakai masuk.` }
    case 'dihapus':
      return { type: 'success', text: `Akun ${nama}${email ? ` (${email})` : ''} dihapus. Riwayat pesanan dan log aktivitasnya tetap tersimpan.` }
    case 'hilang':
      return { type: 'error', text: 'Akun tersebut sudah tidak ada (mungkin baru dihapus). Daftar sudah dimuat ulang.' }
    default:
      return null
  }
}

// ------------------------------------------------------------------ Log aktivitas

interface LogActionInfo {
  label: string
  icon: string
  /** Warna chip: info (krem), success (hijau), danger (merah), neutral (abu). */
  tone: 'info' | 'success' | 'danger' | 'neutral'
}

/** Semua nilai `action` yang ditulis backend (grep auditLogRepository.log di services/ & middlewares/). */
export const LOG_ACTIONS: Record<string, LogActionInfo> = {
  LOGIN_SUCCESS: { label: 'Masuk', icon: 'login', tone: 'success' },
  LOGIN_FAILED: { label: 'Gagal masuk', icon: 'gpp_maybe', tone: 'danger' },
  LOGIN_LOCKED: { label: 'Akun dibekukan', icon: 'lock_clock', tone: 'danger' },
  LOGOUT: { label: 'Keluar', icon: 'logout', tone: 'neutral' },
  RATE_LIMITED: { label: 'Terlalu banyak percobaan', icon: 'speed', tone: 'danger' },
  AKSES_DITOLAK: { label: 'Akses ditolak', icon: 'block', tone: 'danger' },
  FORGOT_PASSWORD_REQUEST: { label: 'Minta reset sandi', icon: 'mail_lock', tone: 'info' },
  RESET_PASSWORD: { label: 'Reset kata sandi', icon: 'lock_reset', tone: 'info' },
  PASSWORD_CHANGE: { label: 'Ubah kata sandi', icon: 'password', tone: 'info' },
  PROFILE_UPDATE: { label: 'Ubah profil', icon: 'person_edit', tone: 'info' },
  USER_CREATED: { label: 'Akun dibuat', icon: 'person_add', tone: 'success' },
  USER_UPDATED: { label: 'Akun diubah', icon: 'manage_accounts', tone: 'info' },
  ROLE_CHANGED: { label: 'Peran diubah', icon: 'admin_panel_settings', tone: 'info' },
  USER_STATUS_CHANGED: { label: 'Status akun diubah', icon: 'toggle_on', tone: 'danger' },
  USER_DELETED: { label: 'Akun dihapus', icon: 'person_remove', tone: 'danger' },
  ADMIN_PANEL_ACCESS: { label: 'Buka dashboard', icon: 'monitoring', tone: 'neutral' },
  DATA_EXPORTED: { label: 'Buka berkas/bukti', icon: 'download', tone: 'neutral' },
  ORDER_CREATE: { label: 'Pesanan dibuat', icon: 'shopping_cart_checkout', tone: 'success' },
  ORDER_STATUS_UPDATE: { label: 'Status pesanan', icon: 'local_shipping', tone: 'info' },
  ORDER_CANCEL: { label: 'Pesanan dibatalkan', icon: 'cancel', tone: 'danger' },
  PRINT_FILE_UPLOAD: { label: 'Unggah berkas cetak', icon: 'upload_file', tone: 'neutral' },
  PAYMENT_UPLOAD: { label: 'Unggah bukti bayar', icon: 'receipt', tone: 'neutral' },
  PAYMENT_REUPLOAD: { label: 'Ganti bukti bayar', icon: 'receipt', tone: 'neutral' },
  PAYMENT_VERIFY: { label: 'Pembayaran disetujui', icon: 'verified', tone: 'success' },
  PAYMENT_REJECT: { label: 'Pembayaran ditolak', icon: 'block', tone: 'danger' },
  PRODUCT_CREATE: { label: 'Produk ditambah', icon: 'add_box', tone: 'success' },
  PRODUCT_UPDATE: { label: 'Produk diubah', icon: 'edit', tone: 'info' },
  PRODUCT_DELETE: { label: 'Produk dihapus', icon: 'delete', tone: 'danger' },
  PRODUCT_ARCHIVE: { label: 'Produk diarsipkan', icon: 'inventory', tone: 'danger' },
  PORTFOLIO_CREATE: { label: 'Portofolio ditambah', icon: 'add_photo_alternate', tone: 'success' },
  PORTFOLIO_UPDATE: { label: 'Portofolio diubah', icon: 'edit', tone: 'info' },
  PORTFOLIO_DELETE: { label: 'Portofolio dihapus', icon: 'delete', tone: 'danger' },
  CATEGORY_CREATE: { label: 'Kategori ditambah', icon: 'add', tone: 'success' },
  CATEGORY_UPDATE: { label: 'Kategori diubah', icon: 'edit', tone: 'info' },
  CATEGORY_DELETE: { label: 'Kategori dihapus', icon: 'delete', tone: 'danger' },
}

/** Pilihan filter "Aktivitas", dikelompokkan supaya mudah dicari. */
export const LOG_ACTION_GROUPS: { label: string; actions: string[] }[] = [
  {
    label: 'Keamanan & akun',
    actions: ['LOGIN_SUCCESS', 'LOGIN_FAILED', 'LOGIN_LOCKED', 'LOGOUT', 'RATE_LIMITED', 'AKSES_DITOLAK', 'FORGOT_PASSWORD_REQUEST', 'RESET_PASSWORD', 'PASSWORD_CHANGE', 'PROFILE_UPDATE'],
  },
  { label: 'Kelola akun (super admin)', actions: ['USER_CREATED', 'USER_UPDATED', 'ROLE_CHANGED', 'USER_STATUS_CHANGED', 'USER_DELETED', 'ADMIN_PANEL_ACCESS'] },
  {
    label: 'Pesanan & pembayaran',
    actions: ['ORDER_CREATE', 'ORDER_STATUS_UPDATE', 'ORDER_CANCEL', 'PRINT_FILE_UPLOAD', 'PAYMENT_UPLOAD', 'PAYMENT_REUPLOAD', 'PAYMENT_VERIFY', 'PAYMENT_REJECT', 'DATA_EXPORTED'],
  },
  {
    label: 'Katalog & portofolio',
    actions: ['PRODUCT_CREATE', 'PRODUCT_UPDATE', 'PRODUCT_DELETE', 'PRODUCT_ARCHIVE', 'PORTFOLIO_CREATE', 'PORTFOLIO_UPDATE', 'PORTFOLIO_DELETE', 'CATEGORY_CREATE', 'CATEGORY_UPDATE', 'CATEGORY_DELETE'],
  },
]

/** Nilai targetTable yang ditulis backend. */
export const TARGET_TABLE_LABELS: Record<string, string> = {
  USERS: 'Akun',
  ORDERS: 'Pesanan',
  PAYMENTS: 'Pembayaran',
  PRINT_FILES: 'Berkas cetak',
  PRODUCTS: 'Produk',
  PORTFOLIOS: 'Portofolio',
  CATEGORIES: 'Kategori',
}

export const LOG_TONE_CLASSES: Record<LogActionInfo['tone'], string> = {
  info: 'bg-primary-fixed/50 text-primary',
  success: 'bg-secondary-container/30 text-secondary',
  danger: 'bg-error-container/40 text-error',
  neutral: 'bg-surface-container-high text-on-surface-variant',
}

export function logActionInfo(action: string): LogActionInfo {
  return LOG_ACTIONS[action] ?? { label: action, icon: 'history', tone: 'neutral' }
}

/** "PAYMENTS" + 12 → "Pembayaran #12"; null → "—". */
export function describeTarget(entry: Pick<AuditLogEntry, 'targetTable' | 'targetId'>): string {
  if (!entry.targetTable) return '—'
  const label = TARGET_TABLE_LABELS[entry.targetTable] ?? entry.targetTable
  return entry.targetId !== null ? `${label} #${entry.targetId}` : label
}

const METADATA_LABELS: Record<string, string> = {
  alasan: 'Alasan',
  email: 'Email',
  ip: 'IP',
  role: 'Peran',
  status: 'Status',
  fields: 'Kolom diubah',
  dari: 'Dari',
  ke: 'Menjadi',
  from: 'Dari',
  to: 'Menjadi',
  nama: 'Nama',
  namaSebelumnya: 'Nama sebelumnya',
  judul: 'Judul',
  orderId: 'Pesanan',
  orderItemId: 'Item pesanan',
  categoryId: 'Kategori',
  mode: 'Mode',
  path: 'Alamat API',
  method: 'Metode',
  sumber: 'Sumber',
}

const METADATA_VALUES: Record<string, string> = {
  email_tidak_terdaftar: 'email tidak terdaftar',
  password_salah: 'kata sandi salah',
  akun_diblokir: 'akun diblokir',
  verifikasi_gagal: 'verifikasi super admin gagal',
  registrasi_mandiri: 'registrasi mandiri',
  customer: 'Pelanggan',
  admin: 'Admin',
  super_admin: 'Super Admin',
  blokir: 'Diblokir',
  aktif: 'Aktif',
  archived: 'diarsipkan',
  deleted: 'dihapus permanen',
}

function formatMetadataValue(value: unknown): string {
  if (value === null || value === undefined) return '—'
  if (Array.isArray(value)) return value.map(formatMetadataValue).join(', ')
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>
    // { dari, ke } → "lama → baru" (mis. judul portofolio).
    if ('dari' in record && 'ke' in record) return `${formatMetadataValue(record.dari)} → ${formatMetadataValue(record.ke)}`
    return JSON.stringify(value)
  }
  const text = String(value)
  return METADATA_VALUES[text] ?? text
}

/** Metadata → daftar { label, value } untuk panel detail. */
export function metadataRows(metadata: unknown): { key: string; label: string; value: string }[] {
  if (metadata === null || metadata === undefined) return []
  if (typeof metadata !== 'object' || Array.isArray(metadata)) {
    return [{ key: 'catatan', label: 'Catatan', value: formatMetadataValue(metadata) }]
  }
  return Object.entries(metadata as Record<string, unknown>).map(([key, value]) => ({
    key,
    label: METADATA_LABELS[key] ?? key,
    value: formatMetadataValue(value),
  }))
}

/** Ringkasan satu baris untuk kolom "Keterangan" di tabel log. */
export function summarizeLog(entry: AuditLogEntry): string {
  const meta = (entry.metadata && typeof entry.metadata === 'object' ? entry.metadata : {}) as Record<string, unknown>
  switch (entry.action) {
    case 'ROLE_CHANGED':
    case 'ORDER_STATUS_UPDATE': {
      const from = meta.dari ?? meta.from
      const to = meta.ke ?? meta.to
      if (from !== undefined || to !== undefined) return `${formatMetadataValue(from)} → ${formatMetadataValue(to)}`
      break
    }
    case 'USER_UPDATED':
      if (Array.isArray(meta.fields)) return `Kolom: ${formatMetadataValue(meta.fields)}`
      break
    default:
      break
  }
  const rows = metadataRows(entry.metadata).filter((row) => !['ip', 'path', 'method'].includes(row.key))
  if (rows.length === 0) return '—'
  return rows
    .slice(0, 2)
    .map((row) => `${row.label}: ${row.value}`)
    .join(' • ')
}

// ------------------------------------------------------------------ Dashboard

/** 93784 detik → "1 hari 2 jam"; < 1 menit → "baru saja dimulai". */
export function formatUptime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 60) return 'baru saja dimulai'
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const parts: string[] = []
  if (days) parts.push(`${days} hari`)
  if (hours) parts.push(`${hours} jam`)
  if (!days && minutes) parts.push(`${minutes} menit`)
  return parts.join(' ')
}

/** Nilai status sistem dari backend → teks Indonesia. */
export const SYSTEM_STATUS_LABELS: Record<string, string> = {
  aktif: 'Aktif',
  running: 'Berjalan',
  connected: 'Terhubung',
  operational: 'Beroperasi',
}

/** true bila semua komponen sistem dalam keadaan normal. */
export function isSystemHealthy(sistem: Record<string, unknown>): boolean {
  return ['system_status', 'server_status', 'database_status', 'api_status'].every((key) =>
    ['aktif', 'running', 'connected', 'operational'].includes(String(sistem[key])),
  )
}

/** Tanggal lokal hari ini "YYYY-MM-DD" (nilai bawaan input tanggal & batas max). */
export function todayIso(): string {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

// ------------------------------------------------------------------ Profil Saya super admin

/**
 * Super admin mengubah akunnya SENDIRI di halaman Kelola Admin (permintaan Naila 27 Nov), bukan halaman terpisah:
 * /admin/akun/kelola?id=<id saya>#ubah-akun (data) atau #ubah-akun-password (langsung ke kolom Kata Sandi Baru).
 */
export function myAccountUrl(id: number, part: 'data' | 'sandi' = 'data'): string {
  return `${accountDetailUrl('staf', id)}#${part === 'sandi' ? 'ubah-akun-password' : 'ubah-akun'}`
}

/** Tanggal lengkap, mis. "1 November 2026". */
export function profileDateLabel(createdAt: string): string {
  const date = new Date(createdAt)
  if (Number.isNaN(date.getTime())) return '-'
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(date)
}
