import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  ADMIN_CARD,
  ADMIN_PRIMARY_BUTTON,
  ADMIN_SECONDARY_BUTTON,
  AdminPageHeader,
  AdminSearch,
  MetricCard,
} from '../../components/admin/AdminUi'
import { AccountStatusChip, RoleChip } from '../../components/admin/SuperAdminUi'
import { FormFeedback } from '../../components/FormFeedback'
import { Icon } from '../../components/Icon'
import { Pagination } from '../../components/Pagination'
import { useAuth } from '../../context/AuthContext'
import { useApiData } from '../../hooks/useApiData'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { formatDateTime } from '../../lib/format'
import { ROUTES } from '../../lib/navigation'
import { initialsOf } from '../../lib/profile'
import { accountDetailUrl, accountListNotice } from '../../lib/superAdmin'
import { accountApi } from '../../lib/superAdminApi'
import type { AccountStatus, StaffRole } from '../../types/superAdmin'

/*
 * Kelola Akun (khusus super_admin; SRS FR-017 & FR-018). TERSAMBUNG KE BACKEND. Satu komponen, dua halaman:
 *   scope="staf"      → /admin/akun      : akun Admin & Super Admin (tambah, ubah data + peran, blokir, hapus)
 *   scope="pelanggan" → /admin/pelanggan : akun Pelanggan (blokir / aktifkan, hapus). Data pribadi pelanggan
 *                                          TIDAK bisa diubah super admin (backend PUT → 403), jadi tidak ada form ubah.
 *   Halaman ini hanya DAFTAR. Tombol "Kelola" membuka halaman sendiri (…/kelola?id=<id>, AdminAccountDetailPage),
 *   "Tambah Admin" membuka /admin/akun/tambah (permintaan Naila 26 Nov: ganti halaman, bukan muncul di bawah).
 *   Pesan hasil (akun dibuat/dihapus/tidak ditemukan) dibawa lewat ?pesan= dari halaman itu.
 *   Daftar : GET /admin/users?role=&status_akun=&search=&page=&per_page=10 (search = nama atau email)
 *   Angka  : GET /admin/users?...&per_page=1 → meta.total
 *   Aturan backend yang dicerminkan di tombol: tidak bisa memblokir/menghapus akun sendiri atau akun Super Admin
 *   (409 ERR-ACC-04); Super Admin terakhir tidak bisa diturunkan perannya (409 ERR-ADM-04).
 */

export type AccountScope = 'staf' | 'pelanggan'
type Scope = AccountScope
type StatusFilter = AccountStatus | ''

const PER_PAGE = 10

const COPY: Record<Scope, { eyebrow: string; title: string; description: string; search: string; empty: string; item: string }> = {
  staf: {
    eyebrow: 'Super Admin • Kelola Akun',
    title: 'Kelola Admin',
    description: 'Tambah admin baru, ubah data dan peran Admin / Super Admin, serta blokir atau hapus akun staf.',
    search: 'Cari nama atau email staf',
    empty: 'Belum ada akun dengan peran ini.',
    item: 'akun',
  },
  pelanggan: {
    eyebrow: 'Super Admin • Kelola Akun',
    title: 'Kelola Pelanggan',
    description: 'Lihat akun pelanggan, blokir akun yang bermasalah, aktifkan kembali, atau hapus akun atas permintaan pemiliknya.',
    search: 'Cari nama atau email pelanggan',
    empty: 'Belum ada pelanggan terdaftar.',
    item: 'pelanggan',
  },
}

export function AdminAccountsPage({ scope }: { scope: Scope }) {
  const { user } = useAuth()
  const location = useLocation()
  const notice = accountListNotice(location.search)
  const copy = COPY[scope]
  const isStaff = scope === 'staf'

  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search.trim(), 400)
  const [roleFilter, setRoleFilter] = useState<StaffRole>('admin')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('')
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const refresh = () => setRefreshKey((key) => key + 1)

  const role = isStaff ? roleFilter : 'customer'
  const accounts = useApiData(
    () => accountApi.list({ role, status_akun: statusFilter || undefined, search: debouncedSearch, page, per_page: PER_PAGE }),
    [role, statusFilter, debouncedSearch, page, refreshKey],
  )
  const counts = useApiData(
    () =>
      isStaff
        ? Promise.all([accountApi.count({ role: 'admin' }), accountApi.count({ role: 'super_admin' }), accountApi.count({ role: 'admin', status_akun: 'blokir' })])
        : Promise.all([accountApi.count({ role: 'customer' }), accountApi.count({ role: 'customer', status_akun: 'aktif' }), accountApi.count({ role: 'customer', status_akun: 'blokir' })]),
    [scope, refreshKey],
  )

  if (!user) return null
  const list = accounts.data?.data ?? []

  function changeFilter(apply: () => void) {
    apply()
    setPage(1)
  }

  const [first, second, third] = counts.data ?? []
  const metric = (value: number | undefined) => (value === undefined ? '–' : value)
  const hasFilter = Boolean(debouncedSearch || statusFilter)

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-7">
      <AdminPageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        description={copy.description}
        action={
          isStaff ? (
            <Link to={ROUTES.adminCreateAdmin} className={ADMIN_PRIMARY_BUTTON}>
              <Icon name="person_add" className="text-[20px]" />
              Tambah Admin
            </Link>
          ) : (
            <Link to={ROUTES.adminAccounts} className={ADMIN_SECONDARY_BUTTON}>
              <Icon name="admin_panel_settings" className="text-[20px]" />
              Kelola Admin
            </Link>
          )
        }
      />

      <section aria-label="Ringkasan akun" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {isStaff ? (
          <>
            <MetricCard
              label="Admin"
              value={metric(first)}
              context="Mengelola pesanan, katalog, portofolio"
              icon="badge"
              active={roleFilter === 'admin' && !statusFilter}
              onClick={() => changeFilter(() => {
                setRoleFilter('admin')
                setStatusFilter('')
              })}
            />
            <MetricCard
              label="Super Admin"
              value={metric(second)}
              context="Akses penuh + kelola akun"
              icon="admin_panel_settings"
              active={roleFilter === 'super_admin' && !statusFilter}
              onClick={() => changeFilter(() => {
                setRoleFilter('super_admin')
                setStatusFilter('')
              })}
            />
            <MetricCard
              label="Admin Diblokir"
              value={metric(third)}
              context="Tidak bisa masuk"
              icon="block"
              active={roleFilter === 'admin' && statusFilter === 'blokir'}
              onClick={() => changeFilter(() => {
                setRoleFilter('admin')
                setStatusFilter('blokir')
              })}
            />
          </>
        ) : (
          <>
            <MetricCard label="Total Pelanggan" value={metric(first)} context="Akun yang belum dihapus" icon="group" active={!statusFilter} onClick={() => changeFilter(() => setStatusFilter(''))} />
            <MetricCard label="Aktif" value={metric(second)} context="Bisa masuk & berbelanja" icon="how_to_reg" active={statusFilter === 'aktif'} onClick={() => changeFilter(() => setStatusFilter('aktif'))} />
            <MetricCard label="Diblokir" value={metric(third)} context="Tidak bisa masuk" icon="block" active={statusFilter === 'blokir'} onClick={() => changeFilter(() => setStatusFilter('blokir'))} />
          </>
        )}
      </section>

      {notice && (notice.type === 'success' ? <FormFeedback success={notice.text} /> : <FormFeedback error={notice.text} />)}

      <section aria-labelledby="daftar-akun-heading" className="flex flex-col gap-4">
        <h2 id="daftar-akun-heading" className="sr-only">
          Daftar {copy.item}
        </h2>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <AdminSearch id="cari-akun" value={search} onChange={(value) => changeFilter(() => setSearch(value))} placeholder={copy.search} />
          {isStaff && (
            <div role="group" aria-label="Peran" className="flex rounded-xl border border-outline-variant bg-surface-container-lowest p-1">
              {(['admin', 'super_admin'] as StaffRole[]).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={roleFilter === value}
                  onClick={() => changeFilter(() => setRoleFilter(value))}
                  className={`h-9 flex-1 rounded-lg px-4 text-label-md whitespace-nowrap transition-colors ${
                    roleFilter === value ? 'bg-primary-container text-on-primary shadow-sm' : 'text-on-surface-variant hover:bg-surface-container-low'
                  }`}
                >
                  {value === 'admin' ? 'Admin' : 'Super Admin'}
                </button>
              ))}
            </div>
          )}
          <label htmlFor="filter-status-akun" className="flex items-center gap-2">
            <span className="text-label-md text-on-surface-variant">Status</span>
            <select
              id="filter-status-akun"
              value={statusFilter}
              onChange={(event) => changeFilter(() => setStatusFilter(event.target.value as StatusFilter))}
              className="h-11 rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-body-md text-on-surface"
            >
              <option value="">Semua</option>
              <option value="aktif">Aktif</option>
              <option value="blokir">Diblokir</option>
            </select>
          </label>
        </div>

        <div className={`${ADMIN_CARD} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-body-sm">
              <thead className="bg-surface-container text-label-sm tracking-wide text-on-surface-variant uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3">Nama & Email</th>
                  <th scope="col" className="px-4 py-3">No. HP</th>
                  <th scope="col" className="px-4 py-3">Peran</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3">Terdaftar</th>
                  <th scope="col" className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {accounts.isLoading && !accounts.data ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-on-surface-variant">
                      Memuat akun…
                    </td>
                  </tr>
                ) : accounts.error ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6">
                      <div className="flex flex-col items-start gap-3">
                        <FormFeedback error={accounts.error} />
                        <button type="button" onClick={refresh} className={ADMIN_SECONDARY_BUTTON}>
                          Coba Lagi
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : list.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-on-surface-variant">
                      {hasFilter ? 'Tidak ada akun yang cocok dengan pencarian atau filter.' : copy.empty}
                    </td>
                  </tr>
                ) : (
                  list.map((account, index) => {
                    const isSelf = account.id === user.id
                    return (
                      <tr
                        key={account.id}
                        className={`border-t border-outline-variant/40 ${
                          index % 2 === 1 ? 'bg-surface-container-low/40' : ''
                        }`}
                      >
                        <td className="px-4 py-3">
                          <span className="flex items-center gap-3">
                            <span
                              aria-hidden="true"
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-fixed/60 text-label-sm font-bold text-primary"
                            >
                              {initialsOf(account.nama)}
                            </span>
                            <span className="flex min-w-0 flex-col">
                              <span className="font-semibold text-on-surface">
                                {account.nama}
                                {isSelf && <span className="ml-1.5 text-label-sm font-semibold text-primary-container">(Anda)</span>}
                              </span>
                              <span className="truncate text-on-surface-variant">{account.email}</span>
                            </span>
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-on-surface">{account.noHp ?? '—'}</td>
                        <td className="px-4 py-3">
                          <RoleChip role={account.role} />
                        </td>
                        <td className="px-4 py-3">
                          <AccountStatusChip status={account.status} />
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-on-surface-variant">{formatDateTime(account.createdAt)}</td>
                        <td className="px-4 py-3 text-right">
                          <Link
                            to={accountDetailUrl(scope, account.id)}
                            aria-label={`Kelola akun ${account.nama}`}
                            className="inline-flex items-center gap-1 text-label-md text-primary-container hover:underline"
                          >
                            <Icon name="manage_accounts" className="text-[16px]" />
                            Kelola
                          </Link>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
        {accounts.data && accounts.data.meta.last_page > 1 && <Pagination meta={accounts.data.meta} itemLabel={copy.item} onPageChange={setPage} />}
      </section>

    </div>
  )
}
