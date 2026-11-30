import type { UserRole } from './auth'
import type { OrderStatus } from './order'

/*
 * Tipe khusus super_admin (backend /api/v1/admin/*, dijaga authorize('super_admin')).
 * Bentuk data disalin dari backend: dtos/adminDto.ts, services/adminService.ts, repositories/auditlogRepository.ts.
 */

export type AccountStatus = 'aktif' | 'blokir'
export type StaffRole = Extract<UserRole, 'admin' | 'super_admin'>

/** Satu baris GET /admin/users (akun + data orang dari PELANGGAN / PEGAWAI). */
export interface AdminAccount {
  id: number
  nama: string
  email: string
  noHp: string | null
  alamat: string | null
  role: UserRole
  status: AccountStatus
  createdAt: string
}

/** Query GET /admin/users?role=&status_akun=&search=&page=&per_page= */
export interface AccountListQuery {
  role?: UserRole
  status_akun?: AccountStatus
  search?: string
  page?: number
  per_page?: number
}

/** Body POST /admin/users (akun baru selalu ber-role admin). */
export interface CreateAdminPayload {
  nama: string
  email: string
  noHp: string
  alamat: string | null
  password: string
}

/**
 * Body PUT /admin/users/{id} (hanya akun admin / super_admin).
 * Minimal satu field diubah + email & kata sandi super admin yang sedang login (ERR-ADM-01).
 */
export interface UpdateAccountPayload {
  nama?: string
  noHp?: string
  alamat?: string | null
  password?: string
  role?: StaffRole
  emailVerifikasi: string
  passwordVerifikasi: string
}

/** Satu baris GET /admin/logs. metadata sudah di-parse backend (objek, teks, atau null). */
export interface AuditLogEntry {
  id: number
  userId: number | null
  namaUser: string | null
  action: string
  targetTable: string | null
  targetId: number | null
  metadata: unknown
  createdAt: string
}

/** Query GET /admin/logs?tanggal_mulai=&tanggal_akhir=&id_user=&aktivitas=&targetTable=&page=&per_page= */
export interface AuditLogQuery {
  tanggal_mulai?: string
  tanggal_akhir?: string
  id_user?: number
  aktivitas?: string
  targetTable?: string
  page?: number
  per_page?: number
}

/** data GET /admin/dashboard (setiap pemanggilan dicatat backend sebagai ADMIN_PANEL_ACCESS). */
export interface SystemDashboard {
  sistem: {
    system_status: string
    server_status: string
    database_status: string
    api_status: string
    server_uptime_detik: number
    last_checked: string
  }
  orders: {
    total: number
    perStatus: Record<OrderStatus, number>
    hariIni: number
  }
  pembayaranMenunggu: number
  pendapatan: { total: number; bulanIni: number }
  pengguna: { customer: number; admin: number; super_admin: number; diblokir: number }
  stokMenipis: { id: number; nama: string; stok: number }[]
  pesananTerbaru: { nomorPesanan: string; namaCustomer: string | null; totalHarga: number; status: OrderStatus; createdAt: string }[]
}
