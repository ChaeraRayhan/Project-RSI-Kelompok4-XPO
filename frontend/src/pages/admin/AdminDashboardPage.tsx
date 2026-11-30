import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ADMIN_CARD,
  ADMIN_SECONDARY_BUTTON,
  AdminNotice,
  AdminPageHeader,
  MetricCard,
} from '../../components/admin/AdminUi'
import { AdminPanel, LogActionChip, SummaryLine } from '../../components/admin/SuperAdminUi'
import { FormFeedback } from '../../components/FormFeedback'
import { Icon } from '../../components/Icon'
import { Pagination } from '../../components/Pagination'
import { useApiData } from '../../hooks/useApiData'
import { formatDateTime, formatRupiah } from '../../lib/format'
import { ROUTES } from '../../lib/navigation'
import { ORDER_STATUS_TONES } from '../../lib/orders'
import { ORDER_STATUS_LABELS } from '../../lib/printing'
import {
  LOG_ACTION_GROUPS,
  SYSTEM_STATUS_LABELS,
  TARGET_TABLE_LABELS,
  describeTarget,
  formatUptime,
  isSystemHealthy,
  logActionInfo,
  metadataRows,
  summarizeLog,
  todayIso,
} from '../../lib/superAdmin'
import { auditLogApi, dashboardApi } from '../../lib/superAdminApi'
import { validateLogDateRange } from '../../lib/validation'
import type { OrderStatus } from '../../types/order'
import type { AuditLogEntry, SystemDashboard } from '../../types/superAdmin'

/*
 * Dashboard Sistem & Log Aktivitas (khusus super_admin; SRS FR-016 & FR-022). TERSAMBUNG KE BACKEND.
 * Dashboard dan log digabung dalam satu halaman (permintaan Naila):
 *   Dashboard : GET /admin/dashboard → status sistem, pesanan per status, pembayaran menunggu, pendapatan,
 *               jumlah pengguna per peran, stok menipis, 10 pesanan terbaru.
 *               Backend mencatat SETIAP pemanggilan sebagai log ADMIN_PANEL_ACCESS, jadi data dashboard hanya
 *               dimuat saat halaman dibuka atau tombol "Muat Ulang" ditekan (tidak ikut berubah saat filter log diganti).
 *   Log       : GET /admin/logs?aktivitas=&targetTable=&tanggal_mulai=&tanggal_akhir=&id_user=&page=&per_page=15
 *               (terbaru di atas). 422 bila tanggal akhir < tanggal mulai (dicegah di frontend lebih dulu).
 *               ?pengguna=<id> di URL (dari Kelola Admin / Kelola Pelanggan) → log langsung difilter ke akun itu.
 */

const LOG_PER_PAGE = 15
const SELECT_CLASS =
  'h-11 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-body-md text-on-surface outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20'

/** Urutan bar "Pesanan per Status" mengikuti alur pesanan. */
const STATUS_ORDER: OrderStatus[] = ['menunggu_pembayaran', 'diterima', 'dikemas', 'dikirim', 'siap_diambil', 'selesai', 'dibatalkan']

function userIdFromSearch(search: string): number | null {
  const value = Number(new URLSearchParams(search).get('pengguna'))
  return Number.isInteger(value) && value > 0 ? value : null
}

/** ?nama= dikirim bersama ?pengguna= dari halaman Kelola Akun supaya chip filter menampilkan nama. */
function userNameFromSearch(search: string): string | null {
  const value = new URLSearchParams(search).get('nama')?.trim()
  return value ? value.slice(0, 100) : null
}

function daysAgoIso(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() - days)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

// ------------------------------------------------------------------ Bagian dashboard

function SystemHealth({ data }: { data: SystemDashboard }) {
  const healthy = isSystemHealthy(data.sistem)
  const parts = [
    `Server ${SYSTEM_STATUS_LABELS[data.sistem.server_status] ?? data.sistem.server_status}`,
    `Database ${SYSTEM_STATUS_LABELS[data.sistem.database_status] ?? data.sistem.database_status}`,
    `API ${SYSTEM_STATUS_LABELS[data.sistem.api_status] ?? data.sistem.api_status}`,
  ]
  return (
    <div
      role="status"
      className={`flex flex-col gap-3 rounded-2xl p-5 sm:flex-row sm:items-center ${healthy ? 'bg-secondary-container/25' : 'bg-error-container/35'}`}
    >
      <Icon name={healthy ? 'verified_user' : 'gpp_bad'} className={`shrink-0 text-[28px] ${healthy ? 'text-secondary' : 'text-error'}`} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className={`text-label-lg ${healthy ? 'text-secondary' : 'text-error'}`}>
          {healthy ? 'Sistem berjalan normal' : 'Ada komponen sistem yang bermasalah'}
        </p>
        <p className="text-body-sm text-on-surface-variant">
          {parts.join(' • ')} • Aktif selama {formatUptime(data.sistem.server_uptime_detik)} • Diperiksa {formatDateTime(data.sistem.last_checked)}
        </p>
      </div>
      <a href="#log-aktivitas" className="inline-flex shrink-0 items-center gap-1 text-label-md text-secondary hover:underline">
        Lihat log aktivitas
        <Icon name="arrow_downward" className="text-[16px]" />
      </a>
    </div>
  )
}

function OrderStatusBars({ data }: { data: SystemDashboard }) {
  const max = Math.max(1, ...STATUS_ORDER.map((status) => data.orders.perStatus[status] ?? 0))
  return (
    <AdminPanel
      title="Pesanan per Status"
      description={`Total ${data.orders.total} pesanan sejak sistem berjalan • ${data.orders.hariIni} masuk hari ini`}
      action={
        <Link to={ROUTES.adminOrders} className="inline-flex items-center gap-1 text-label-md text-primary-container hover:underline">
          Kelola pesanan
          <Icon name="arrow_forward" className="text-[16px]" />
        </Link>
      }
    >
      <ul className="flex flex-col gap-3.5">
        {STATUS_ORDER.map((status) => {
          const value = data.orders.perStatus[status] ?? 0
          return (
            <li key={status} className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-3 text-body-sm">
                <span className="text-on-surface-variant">{ORDER_STATUS_LABELS[status]}</span>
                <span className="font-semibold text-on-surface">{value}</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container" aria-hidden="true">
                <div
                  className={`h-full rounded-full ${status === 'dibatalkan' ? 'bg-error/70' : status === 'selesai' ? 'bg-secondary' : 'bg-primary-container'}`}
                  style={{ width: `${Math.round((value / max) * 100)}%` }}
                />
              </div>
            </li>
          )
        })}
      </ul>
    </AdminPanel>
  )
}

function UsersAndStock({ data }: { data: SystemDashboard }) {
  return (
    <AdminPanel title="Pengguna & Stok" description="Jumlah akun yang belum dihapus, per peran.">
      <div className="flex flex-col gap-3">
        <SummaryLine label="Pelanggan" value={data.pengguna.customer} />
        <SummaryLine label="Admin" value={data.pengguna.admin} />
        <SummaryLine label="Super Admin" value={data.pengguna.super_admin} />
        <SummaryLine label="Akun diblokir" value={data.pengguna.diblokir} strong />
      </div>
      <div className="flex flex-wrap gap-2">
        <Link to={ROUTES.adminCustomers} className={`${ADMIN_SECONDARY_BUTTON} h-9 px-3 text-label-md`}>
          <Icon name="group" className="text-[16px]" />
          Kelola Pelanggan
        </Link>
        <Link to={ROUTES.adminAccounts} className={`${ADMIN_SECONDARY_BUTTON} h-9 px-3 text-label-md`}>
          <Icon name="admin_panel_settings" className="text-[16px]" />
          Kelola Admin
        </Link>
      </div>
      <div className="flex flex-col gap-3 rounded-xl bg-primary-fixed/35 p-4">
        <p className="flex items-center gap-2 text-label-md text-primary">
          <Icon name="trending_down" className="text-[18px]" />
          Stok menipis (≤ 5)
        </p>
        {data.stokMenipis.length === 0 ? (
          <p className="text-body-sm text-on-surface-variant">Semua stok produk aman.</p>
        ) : (
          <ul className="flex flex-col gap-1.5 text-body-sm">
            {data.stokMenipis.map((product) => (
              <li key={product.id} className="flex items-center justify-between gap-3">
                <span className="truncate text-on-surface">{product.nama}</span>
                <span className={`shrink-0 font-semibold ${product.stok === 0 ? 'text-error' : 'text-primary'}`}>
                  {product.stok === 0 ? 'Habis' : `Sisa ${product.stok}`}
                </span>
              </li>
            ))}
          </ul>
        )}
        <Link to={ROUTES.adminCatalog} className="inline-flex items-center gap-1 self-start text-label-md text-primary-container hover:underline">
          Perbarui stok di Kelola Katalog
          <Icon name="arrow_forward" className="text-[16px]" />
        </Link>
      </div>
    </AdminPanel>
  )
}

function RecentOrders({ data }: { data: SystemDashboard }) {
  return (
    <AdminPanel title="Pesanan Terbaru" description="10 pesanan terakhir dari semua pelanggan.">
      {data.pesananTerbaru.length === 0 ? (
        <p className="text-body-md text-on-surface-variant">Belum ada pesanan.</p>
      ) : (
        <div className="-mx-5 overflow-x-auto sm:-mx-6">
          <table className="w-full min-w-[620px] text-left text-body-sm">
            <thead className="bg-surface-container text-label-sm tracking-wide text-on-surface-variant uppercase">
              <tr>
                <th scope="col" className="px-5 py-3 sm:px-6">No. Pesanan</th>
                <th scope="col" className="px-4 py-3">Pelanggan</th>
                <th scope="col" className="px-4 py-3 text-right">Total</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-5 py-3 sm:px-6">Waktu</th>
              </tr>
            </thead>
            <tbody>
              {data.pesananTerbaru.map((order, index) => (
                <tr key={order.nomorPesanan} className={`border-t border-outline-variant/40 ${index % 2 === 1 ? 'bg-surface-container-low/40' : ''}`}>
                  <td className="px-5 py-3 font-semibold text-on-surface sm:px-6">{order.nomorPesanan}</td>
                  <td className="px-4 py-3 text-on-surface">{order.namaCustomer ?? '—'}</td>
                  <td className="px-4 py-3 text-right text-on-surface">{formatRupiah(order.totalHarga)}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-1 text-label-sm font-semibold whitespace-nowrap ${ORDER_STATUS_TONES[order.status]}`}>
                      {ORDER_STATUS_LABELS[order.status]}
                    </span>
                  </td>
                  <td className="px-5 py-3 whitespace-nowrap text-on-surface-variant sm:px-6">{formatDateTime(order.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminPanel>
  )
}

// ------------------------------------------------------------------ Detail log

function LogDetail({ entry, onClose, onFilterUser }: { entry: AuditLogEntry; onClose: () => void; onFilterUser: (entry: AuditLogEntry) => void }) {
  const info = logActionInfo(entry.action)
  const rows = metadataRows(entry.metadata)
  const meta = (entry.metadata && typeof entry.metadata === 'object' ? entry.metadata : {}) as Record<string, unknown>
  const from = meta.dari ?? meta.from
  const to = meta.ke ?? meta.to
  const hasTransition = (from !== undefined || to !== undefined) && typeof from !== 'object'

  return (
    <div id="detail-log" tabIndex={-1} className="grid scroll-mt-24 gap-5 outline-none lg:grid-cols-2">
      <AdminPanel
        title="Detail Aktivitas"
        action={
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail log"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-low"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        }
      >
        <LogActionChip action={entry.action} />
        <div className="flex flex-col gap-3">
          <SummaryLine label="Waktu" value={formatDateTime(entry.createdAt)} />
          <SummaryLine label="Pengguna" value={entry.userId ? `${entry.namaUser ?? 'Tanpa nama'} (#${entry.userId})` : 'Tamu / sistem'} />
          <SummaryLine label="Data" value={describeTarget(entry)} />
          <SummaryLine label="Kode aktivitas" value={<code className="text-body-sm">{entry.action}</code>} />
          <SummaryLine label="ID log" value={`#${entry.id}`} />
        </div>
        {entry.userId !== null && (
          <button type="button" onClick={() => onFilterUser(entry)} className={`${ADMIN_SECONDARY_BUTTON} h-9 self-start px-3 text-label-md`}>
            <Icon name="filter_alt" className="text-[16px]" />
            Lihat semua aktivitas akun ini
          </button>
        )}
      </AdminPanel>

      <AdminPanel title="Isi Catatan" description={`Data tambahan yang disimpan backend untuk aktivitas "${info.label}".`}>
        {hasTransition && (
          <div className="flex items-center gap-4">
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <span className="text-body-sm text-on-surface-variant">Sebelum</span>
              <span className="self-start rounded-full bg-surface-container-high px-3 py-1 text-label-sm font-semibold text-on-surface-variant">
                {rows.find((row) => row.key === 'dari' || row.key === 'from')?.value ?? '—'}
              </span>
            </div>
            <Icon name="arrow_forward" className="text-[24px] text-primary-container" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <span className="text-body-sm text-on-surface-variant">Sesudah</span>
              <span className="self-start rounded-full bg-secondary-container/30 px-3 py-1 text-label-sm font-semibold text-secondary">
                {rows.find((row) => row.key === 'ke' || row.key === 'to')?.value ?? '—'}
              </span>
            </div>
          </div>
        )}
        {rows.length === 0 ? (
          <p className="text-body-md text-on-surface-variant">Tidak ada data tambahan untuk aktivitas ini.</p>
        ) : (
          <dl className="flex flex-col gap-2.5">
            {rows.map((row) => (
              <div key={row.key} className="grid grid-cols-[minmax(0,9rem)_1fr] gap-3 text-body-sm">
                <dt className="text-on-surface-variant">{row.label}</dt>
                <dd className="break-words text-on-surface">{row.value}</dd>
              </div>
            ))}
          </dl>
        )}
        <AdminNotice title="Log hanya bisa dibaca">
          Catatan aktivitas ditulis otomatis oleh backend dan tidak dapat diubah atau dihapus dari panel ini, supaya jejak audit tetap utuh.
        </AdminNotice>
      </AdminPanel>
    </div>
  )
}

// ------------------------------------------------------------------ Halaman

export function AdminDashboardPage() {
  const location = useLocation()
  const navigate = useNavigate()

  const [dashboardKey, setDashboardKey] = useState(0)
  const dashboard = useApiData(() => dashboardApi.get(), [dashboardKey])

  // Filter log
  const [action, setAction] = useState('')
  const [target, setTarget] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [userId, setUserId] = useState<number | null>(() => userIdFromSearch(location.search))
  const [userName, setUserName] = useState<string | null>(() => userNameFromSearch(location.search))
  const [page, setPage] = useState(1)
  const [logKey, setLogKey] = useState(0)
  const [selected, setSelected] = useState<AuditLogEntry | null>(null)

  // ?pengguna=<id> bisa berubah saat halaman sudah terbuka (mis. kembali dari Kelola Admin).
  useEffect(() => {
    const fromUrl = userIdFromSearch(location.search)
    if (fromUrl !== null) {
      setUserId(fromUrl)
      setUserName(userNameFromSearch(location.search))
      setPage(1)
      window.setTimeout(() => document.getElementById('log-aktivitas')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80)
    }
  }, [location.search])

  const dateError = validateLogDateRange(dateFrom, dateTo)
  const logs = useApiData(
    () =>
      auditLogApi.list({
        aktivitas: action || undefined,
        targetTable: target || undefined,
        tanggal_mulai: dateFrom || undefined,
        tanggal_akhir: dateTo || undefined,
        id_user: userId ?? undefined,
        page,
        per_page: LOG_PER_PAGE,
      }),
    [action, target, dateFrom, dateTo, userId, page, logKey],
    !dateError,
  )
  const logList = logs.data?.data ?? []
  const filteredUserName = userName ?? logList.find((entry) => entry.userId === userId)?.namaUser ?? null
  const hasFilter = Boolean(action || target || dateFrom || dateTo || userId)

  function changeFilter(apply: () => void) {
    apply()
    setPage(1)
    setSelected(null)
  }

  function resetFilters() {
    changeFilter(() => {
      setAction('')
      setTarget('')
      setDateFrom('')
      setDateTo('')
      setUserId(null)
      setUserName(null)
    })
    if (userIdFromSearch(location.search) !== null) navigate(ROUTES.adminDashboard, { replace: true })
  }

  function clearUserFilter() {
    changeFilter(() => {
      setUserId(null)
      setUserName(null)
    })
    if (userIdFromSearch(location.search) !== null) navigate(ROUTES.adminDashboard, { replace: true })
  }

  function filterByUser(entry: AuditLogEntry) {
    if (entry.userId === null) return
    const id = entry.userId
    changeFilter(() => {
      setUserId(id)
      setUserName(entry.namaUser)
    })
    document.getElementById('log-aktivitas')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function selectLog(entry: AuditLogEntry) {
    setSelected(entry)
    window.setTimeout(() => {
      const panel = document.getElementById('detail-log')
      panel?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      panel?.focus({ preventScroll: true })
    }, 50)
  }

  function reloadAll() {
    setDashboardKey((key) => key + 1)
    setLogKey((key) => key + 1)
  }

  const preset = (from: string, to: string) =>
    changeFilter(() => {
      setDateFrom(from)
      setDateTo(to)
    })
  const today = todayIso()
  const data = dashboard.data

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-7">
      <AdminPageHeader
        eyebrow="Super Admin • Pantauan Sistem"
        title="Dashboard & Log Aktivitas"
        description="Pantau kesehatan sistem, ringkasan bisnis, dan semua aktivitas yang terjadi di website dalam satu halaman."
        action={
          <button type="button" onClick={reloadAll} disabled={dashboard.isLoading} className={ADMIN_SECONDARY_BUTTON}>
            <Icon name="refresh" className={`text-[20px] ${dashboard.isLoading ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>
        }
      />

      {/* ---------------------------------------------------------- Dashboard */}
      {dashboard.error ? (
        <div className={`${ADMIN_CARD} flex flex-col items-start gap-3 p-5`}>
          <FormFeedback error={`Data dashboard gagal dimuat. ${dashboard.error}`} />
          <button type="button" onClick={() => setDashboardKey((key) => key + 1)} className={ADMIN_SECONDARY_BUTTON}>
            Coba Lagi
          </button>
        </div>
      ) : !data ? (
        <div className={`${ADMIN_CARD} p-6 text-center text-body-md text-on-surface-variant`}>Memuat data dashboard…</div>
      ) : (
        <>
          <SystemHealth data={data} />

          <section aria-label="Ringkasan bisnis" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <MetricCard label="Pesanan Hari Ini" value={data.orders.hariIni} context={`Total ${data.orders.total} pesanan`} icon="today" />
            <MetricCard
              label="Pembayaran Menunggu"
              value={data.pembayaranMenunggu}
              context={data.pembayaranMenunggu > 0 ? 'Klik untuk memverifikasi' : 'Tidak ada antrean'}
              icon="hourglass_top"
              onClick={() => navigate(ROUTES.adminOrders)}
            />
            <MetricCard label="Pendapatan Bulan Ini" value={<span className="text-[20px] sm:text-[28px]">{formatRupiah(data.pendapatan.bulanIni)}</span>} context={`Total ${formatRupiah(data.pendapatan.total)}`} icon="payments" />
            <MetricCard
              label="Pelanggan"
              value={data.pengguna.customer}
              context={`${data.pengguna.diblokir} akun diblokir`}
              icon="group"
              onClick={() => navigate(ROUTES.adminCustomers)}
            />
          </section>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <OrderStatusBars data={data} />
            <UsersAndStock data={data} />
          </div>

          <RecentOrders data={data} />
          <p className="-mt-3 text-body-sm text-outline">
            Pendapatan dihitung dari pesanan yang sudah dibayar (diterima sampai selesai), tidak termasuk pesanan dibatalkan.
          </p>
        </>
      )}

      {/* ---------------------------------------------------------- Log aktivitas */}
      <AdminPanel
        id="log-aktivitas"
        title="Log Aktivitas"
        description="Semua aktivitas penting di sistem: masuk/keluar, perubahan akun, pesanan, pembayaran, katalog, dan portofolio. Terbaru di atas."
        action={
          hasFilter ? (
            <button type="button" onClick={resetFilters} className={`${ADMIN_SECONDARY_BUTTON} h-9 px-3 text-label-md`}>
              <Icon name="filter_alt_off" className="text-[16px]" />
              Hapus Filter
            </button>
          ) : undefined
        }
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label htmlFor="filter-aktivitas" className="flex min-w-0 flex-col gap-1.5">
            <span className="text-label-md text-on-surface-variant">Aktivitas</span>
            <select id="filter-aktivitas" value={action} onChange={(event) => changeFilter(() => setAction(event.target.value))} className={SELECT_CLASS}>
              <option value="">Semua aktivitas</option>
              {LOG_ACTION_GROUPS.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.actions.map((code) => (
                    <option key={code} value={code}>
                      {logActionInfo(code).label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label htmlFor="filter-data" className="flex min-w-0 flex-col gap-1.5">
            <span className="text-label-md text-on-surface-variant">Data</span>
            <select id="filter-data" value={target} onChange={(event) => changeFilter(() => setTarget(event.target.value))} className={SELECT_CLASS}>
              <option value="">Semua data</option>
              {Object.entries(TARGET_TABLE_LABELS).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label htmlFor="filter-tanggal-mulai" className="flex min-w-0 flex-col gap-1.5">
            <span className="text-label-md text-on-surface-variant">Dari tanggal</span>
            <input
              id="filter-tanggal-mulai"
              type="date"
              value={dateFrom}
              max={today}
              onChange={(event) => changeFilter(() => setDateFrom(event.target.value))}
              className={SELECT_CLASS}
            />
          </label>
          <label htmlFor="filter-tanggal-akhir" className="flex min-w-0 flex-col gap-1.5">
            <span className="text-label-md text-on-surface-variant">Sampai tanggal</span>
            <input
              id="filter-tanggal-akhir"
              type="date"
              value={dateTo}
              max={today}
              onChange={(event) => changeFilter(() => setDateTo(event.target.value))}
              aria-invalid={dateError ? true : undefined}
              aria-describedby={dateError ? 'filter-tanggal-error' : undefined}
              className={`${SELECT_CLASS} ${dateError ? 'border-error' : ''}`}
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-body-sm text-on-surface-variant">Cepat:</span>
          {[
            { label: 'Hari ini', from: today, to: today },
            { label: '7 hari terakhir', from: daysAgoIso(6), to: today },
            { label: '30 hari terakhir', from: daysAgoIso(29), to: today },
          ].map((item) => {
            const active = dateFrom === item.from && dateTo === item.to
            return (
              <button
                key={item.label}
                type="button"
                aria-pressed={active}
                onClick={() => preset(item.from, item.to)}
                className={`rounded-full px-3 py-1.5 text-label-md transition-colors ${
                  active ? 'bg-primary-container text-on-primary' : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                }`}
              >
                {item.label}
              </button>
            )
          })}
          {userId !== null && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-fixed/50 py-1 pr-1 pl-3 text-label-md text-primary">
              <Icon name="person" className="text-[16px]" />
              Akun: {filteredUserName ? `${filteredUserName} (#${userId})` : `#${userId}`}
              <button
                type="button"
                onClick={clearUserFilter}
                aria-label="Hapus filter akun"
                className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-primary-fixed"
              >
                <Icon name="close" className="text-[14px]" />
              </button>
            </span>
          )}
        </div>
        {dateError && (
          <p id="filter-tanggal-error" role="alert" className="-mt-2 text-body-sm text-error">
            {dateError}
          </p>
        )}

        <div className="-mx-5 overflow-x-auto border-y border-outline-variant/40 sm:-mx-6">
          <table className="w-full min-w-[860px] text-left text-body-sm">
            <thead className="bg-surface-container text-label-sm tracking-wide text-on-surface-variant uppercase">
              <tr>
                <th scope="col" className="px-5 py-3 sm:px-6">Waktu</th>
                <th scope="col" className="px-4 py-3">Pengguna</th>
                <th scope="col" className="px-4 py-3">Aktivitas</th>
                <th scope="col" className="px-4 py-3">Data</th>
                <th scope="col" className="px-4 py-3">Keterangan</th>
                <th scope="col" className="px-5 py-3 text-right sm:px-6">Detail</th>
              </tr>
            </thead>
            <tbody>
              {dateError ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-on-surface-variant">
                    Perbaiki rentang tanggal untuk menampilkan log.
                  </td>
                </tr>
              ) : logs.isLoading && !logs.data ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-on-surface-variant">
                    Memuat log aktivitas…
                  </td>
                </tr>
              ) : logs.error ? (
                <tr>
                  <td colSpan={6} className="px-6 py-6">
                    <FormFeedback error={logs.error} />
                  </td>
                </tr>
              ) : logList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-on-surface-variant">
                    {hasFilter ? 'Tidak ada aktivitas yang cocok dengan filter.' : 'Belum ada aktivitas tercatat.'}
                  </td>
                </tr>
              ) : (
                logList.map((entry, index) => (
                  <tr
                    key={entry.id}
                    className={`border-t border-outline-variant/40 ${
                      selected?.id === entry.id ? 'bg-primary-fixed/25' : index % 2 === 1 ? 'bg-surface-container-low/40' : ''
                    }`}
                  >
                    <td className="px-5 py-3 whitespace-nowrap text-on-surface sm:px-6">{formatDateTime(entry.createdAt)}</td>
                    <td className="px-4 py-3">
                      {entry.userId === null ? (
                        <span className="text-on-surface-variant">Tamu / sistem</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => filterByUser(entry)}
                          title="Tampilkan aktivitas akun ini saja"
                          className="flex flex-col items-start text-left hover:underline"
                        >
                          <span className="font-semibold text-on-surface">{entry.namaUser ?? 'Tanpa nama'}</span>
                          <span className="text-body-sm text-outline">#{entry.userId}</span>
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <LogActionChip action={entry.action} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-on-surface">{describeTarget(entry)}</td>
                    <td className="max-w-72 truncate px-4 py-3 text-on-surface-variant" title={summarizeLog(entry)}>
                      {summarizeLog(entry)}
                    </td>
                    <td className="px-5 py-3 text-right sm:px-6">
                      <button
                        type="button"
                        onClick={() => selectLog(entry)}
                        aria-label={`Detail log #${entry.id}`}
                        className="inline-flex items-center gap-1 text-label-md text-primary-container hover:underline"
                      >
                        <Icon name="visibility" className="text-[16px]" />
                        Lihat
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {logs.data && !dateError && (
          <div className="flex flex-col gap-3">
            {logs.data.meta.last_page > 1 ? (
              <Pagination meta={logs.data.meta} itemLabel="aktivitas" onPageChange={setPage} />
            ) : (
              <p className="text-body-sm text-on-surface-variant">Menampilkan {logs.data.meta.total} aktivitas.</p>
            )}
          </div>
        )}
      </AdminPanel>

      {selected && <LogDetail entry={selected} onClose={() => setSelected(null)} onFilterUser={filterByUser} />}
    </div>
  )
}
