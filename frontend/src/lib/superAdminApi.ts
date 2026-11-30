import { cleanParams, unwrapPage } from './api'
import type { Page } from './api'
import { unwrap } from './errors'
import { http } from './http'
import type { ApiEnvelope } from '../types/api'
import type {
  AccountListQuery,
  AccountStatus,
  AdminAccount,
  AuditLogEntry,
  AuditLogQuery,
  CreateAdminPayload,
  SystemDashboard,
  UpdateAccountPayload,
} from '../types/superAdmin'

/*
 * API khusus super_admin (SRS FR-016 log, FR-017 kelola akun, FR-018 ubah akun admin, FR-022 dashboard).
 * TERSAMBUNG KE BACKEND: routes/adminRouter.ts → authenticate + authorize('super_admin').
 * Role lain mendapat 403 ERR-AUTH-02 (frontend sudah menjaga dengan RequireAuth roles=['super_admin']).
 */

export const accountApi = {
  /** GET /admin/users. search mencari nama ATAU email. Akun yang sudah dihapus tidak ikut. */
  async list(query: AccountListQuery = {}): Promise<Page<AdminAccount>> {
    const response = await http.get<ApiEnvelope<AdminAccount[]>>('/admin/users', { params: cleanParams({ ...query }) })
    return unwrapPage(response.data)
  },

  /**
   * Satu akun berdasarkan id. Backend tidak punya GET /admin/users/{id}, jadi daftar per peran dibaca
   * per 100 akun sampai id itu ketemu (null bila tidak ada / sudah dihapus).
   */
  async findById(id: number, roles: AccountListQuery['role'][]): Promise<AdminAccount | null> {
    for (const role of roles) {
      for (let page = 1; ; page += 1) {
        const result = await accountApi.list({ role, page, per_page: 100 })
        const found = result.data.find((account) => account.id === id)
        if (found) return found
        if (page >= result.meta.last_page) break
      }
    }
    return null
  },

  /** Jumlah akun untuk kartu angka: GET /admin/users?per_page=1 → meta.total. */
  async count(query: Omit<AccountListQuery, 'page' | 'per_page'> = {}): Promise<number> {
    const page = await accountApi.list({ ...query, page: 1, per_page: 1 })
    return page.meta.total
  },

  /**
   * POST /admin/users → akun ADMIN baru (role selalu admin; naikkan ke super admin lewat ubah data).
   * 409 ERR-CNF-01 email/no. HP sudah terdaftar, 422 ERR-ADM-02 data tidak valid.
   */
  async create(payload: CreateAdminPayload): Promise<AdminAccount> {
    const response = await http.post<ApiEnvelope<AdminAccount>>('/admin/users', payload)
    return unwrap(response.data)
  },

  /**
   * PUT /admin/users/{id} (hanya admin & super_admin; customer → 403).
   * 403 ERR-ADM-01 verifikasi salah, 409 ERR-ADM-04 super admin terakhir diturunkan, 409 ERR-CNF-01 no. HP dipakai.
   */
  async update(id: number, payload: UpdateAccountPayload): Promise<AdminAccount> {
    const response = await http.put<ApiEnvelope<AdminAccount>>(`/admin/users/${id}`, payload)
    return unwrap(response.data)
  },

  /**
   * PATCH /admin/users/{id}/status { status, alasanStatus (3–255) }.
   * 409 ERR-ACC-04: memblokir akun sendiri atau akun super admin.
   */
  async setStatus(id: number, status: AccountStatus, alasanStatus: string): Promise<{ id: number; status: AccountStatus }> {
    const response = await http.patch<ApiEnvelope<{ id: number; status: AccountStatus }>>(`/admin/users/${id}/status`, {
      status,
      alasanStatus: alasanStatus.trim(),
    })
    return unwrap(response.data)
  },

  /**
   * DELETE /admin/users/{id} { alasanStatus } → soft delete (riwayat pesanan & log tetap ada).
   * 409 ERR-ACC-04: akun sendiri atau akun super admin.
   */
  async remove(id: number, alasanStatus: string): Promise<void> {
    await http.delete(`/admin/users/${id}`, { data: { alasanStatus: alasanStatus.trim() } })
  },
}

export const auditLogApi = {
  /** GET /admin/logs (terbaru di atas). 422 bila tanggal_akhir sebelum tanggal_mulai. */
  async list(query: AuditLogQuery = {}): Promise<Page<AuditLogEntry>> {
    const response = await http.get<ApiEnvelope<AuditLogEntry[]>>('/admin/logs', { params: cleanParams({ ...query }) })
    return unwrapPage(response.data)
  },
}

export const dashboardApi = {
  /** GET /admin/dashboard. Backend mencatat setiap pemanggilan sebagai ADMIN_PANEL_ACCESS, jadi panggil seperlunya. */
  async get(): Promise<SystemDashboard> {
    const response = await http.get<ApiEnvelope<SystemDashboard>>('/admin/dashboard')
    return unwrap(response.data)
  },
}
