import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  ADMIN_CARD,
  ADMIN_DANGER_BUTTON,
  ADMIN_PRIMARY_BUTTON,
  ADMIN_SECONDARY_BUTTON,
  AdminNotice,
  AdminPageHeader,
  AdminSearch,
  MetricCard,
} from '../../components/admin/AdminUi'
import { BusyLabel, FormFeedback } from '../../components/FormFeedback'
import { Icon } from '../../components/Icon'
import { LoadingPanel } from '../../components/LoadingPanel'
import { Modal } from '../../components/Modal'
import { Pagination } from '../../components/Pagination'
import { useApiData } from '../../hooks/useApiData'
import { NEXT_STATUS_ACTIONS, STAFF_CANCELLABLE_STATUSES, nextOrderStatus } from '../../lib/admin'
import { adminOrderApi, adminPaymentApi } from '../../lib/adminApi'
import { orderApi, paymentApi } from '../../lib/api'
import { toApiError } from '../../lib/errors'
import { formatDateTime, formatRupiah } from '../../lib/format'
import { ROUTES } from '../../lib/navigation'
import { ORDER_STATUS_TONES, orderIdFromSearch } from '../../lib/orders'
import { ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS, formatFileSize, printServiceOf } from '../../lib/printing'
import { SITE, customerWhatsappUrl } from '../../lib/site'
import { validateOptionalNote, validateRejectNote } from '../../lib/validation'
import type { OrderDetail, OrderStatus, PaymentStatus } from '../../types/order'

/*
 * Kelola Pesanan & Pembayaran (admin & super_admin; SRS FR-014, FR-015, FR-019). TERSAMBUNG KE BACKEND.
 *   Angka ringkas : GET /payments?status=menunggu&per_page=1, GET /orders?status=…&per_page=1 (meta.total)
 *   Antrean       : GET /payments?status=menunggu (paling lama di atas; berisi nama pelanggan)
 *   Pelanggan     : namaCustomer di GET /orders; nama, No. HP, email di GET /orders/{id}.pelanggan (hanya untuk staf)
 *   Tabel         : GET /orders?status=&page=&per_page=10 (staf melihat semua pesanan)
 *   Detail        : GET /orders/{id} + GET /orders/{id}/tracking; berkas cetak GET /order-files/{id}
 *   Verifikasi    : PATCH /payments/{id}/verify (setujui → pesanan "diterima" + notifikasi; tolak → alasan wajib)
 *   Status        : PATCH /orders/{id}/status (urutan backend; notifikasi otomatis ke pelanggan, catatan ikut
 *                   untuk dikirim/siap diambil), batal: PATCH /orders/{id}/cancel (menunggu bayar/diterima/dikemas)
 */

const PER_PAGE = 10

type Filter = 'semua' | OrderStatus

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'semua', label: 'Semua' },
  { value: 'menunggu_pembayaran', label: 'Menunggu Pembayaran' },
  { value: 'diterima', label: 'Diterima' },
  { value: 'dikemas', label: 'Dikemas' },
  { value: 'dikirim', label: 'Dikirim' },
  { value: 'siap_diambil', label: 'Siap Diambil' },
  { value: 'selesai', label: 'Selesai' },
  { value: 'dibatalkan', label: 'Dibatalkan' },
]

const PAYMENT_TONES: Record<PaymentStatus, string> = {
  menunggu: 'bg-primary-fixed/50 text-primary',
  terverifikasi: 'bg-secondary-container/30 text-secondary',
  ditolak: 'bg-error-container/40 text-error',
}

function StatusChip({ status }: { status: OrderStatus }) {
  return (
    <span className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-label-sm font-semibold ${ORDER_STATUS_TONES[status]}`}>
      {ORDER_STATUS_LABELS[status]}
    </span>
  )
}

/** Buka URL bertanda tangan di tab baru (tab dibuka dulu supaya tidak diblokir browser). */
async function openSignedUrl(getUrl: () => Promise<string>): Promise<string | null> {
  const tab = window.open('', '_blank')
  try {
    const url = await getUrl()
    if (tab) tab.location.href = url
    else window.location.href = url
    return null
  } catch (error) {
    tab?.close()
    return toApiError(error).message
  }
}

export function AdminOrdersPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const selectedId = orderIdFromSearch(location.search)

  const [filter, setFilter] = useState<Filter>('semua')
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const refresh = () => setRefreshKey((key) => key + 1)

  const metrics = useApiData(async () => {
    const count = (status: OrderStatus) => orderApi.list({ status, per_page: 1 }).then((result) => result.meta.total)
    const [menunggu, diterima, dikemas, dikirim, siapDiambil] = await Promise.all([
      adminPaymentApi.list('menunggu', 1, 1).then((result) => result.meta.total),
      count('diterima'),
      count('dikemas'),
      count('dikirim'),
      count('siap_diambil'),
    ])
    return { menunggu, diterima, dikemas, dikirimAtauAmbil: dikirim + siapDiambil }
  }, [refreshKey])

  const queue = useApiData(() => adminPaymentApi.list('menunggu', 1, 5), [refreshKey])
  const orders = useApiData(
    () => orderApi.list({ status: filter === 'semua' ? undefined : filter, page, per_page: PER_PAGE }),
    [filter, page, refreshKey],
  )
  const detail = useApiData(
    () => Promise.all([orderApi.get(selectedId as number), orderApi.tracking(selectedId as number)]),
    [selectedId, refreshKey],
    selectedId !== null,
  )

  const keyword = search.trim().toLowerCase()
  const visibleOrders = (orders.data?.data ?? []).filter(
    (order) =>
      !keyword ||
      order.nomorPesanan.toLowerCase().includes(keyword) ||
      (order.namaCustomer ?? '').toLowerCase().includes(keyword),
  )

  function changeFilter(next: Filter) {
    setFilter(next)
    setPage(1)
  }

  function selectOrder(id: number) {
    navigate(`${ROUTES.adminOrders}?order=${id}`)
    window.setTimeout(() => document.getElementById('kelola-pesanan')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  const [order, tracking] = detail.data ?? [null, null]

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-7">
      <AdminPageHeader
        eyebrow="Pesanan & Pembayaran"
        title="Kelola Pesanan & Pembayaran"
        description="Verifikasi bukti pembayaran, perbarui status pesanan, dan beri kabar ke pelanggan dalam satu tempat."
        action={
          <button type="button" onClick={refresh} className={ADMIN_PRIMARY_BUTTON}>
            <Icon name="refresh" className="text-[20px]" />
            Muat Ulang Data
          </button>
        }
      />

      <section aria-label="Ringkasan pesanan" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <MetricCard
          label="Menunggu Verifikasi"
          value={metrics.data?.menunggu ?? '–'}
          context="Bukti bayar perlu diperiksa"
          icon="receipt_long"
        />
        <MetricCard
          label="Perlu Dikemas"
          value={metrics.data?.diterima ?? '–'}
          context="Sudah lunas, siap diproses"
          icon="pending_actions"
          active={filter === 'diterima'}
          onClick={() => changeFilter('diterima')}
        />
        <MetricCard
          label="Sedang Dikemas"
          value={metrics.data?.dikemas ?? '–'}
          context="Dicetak & disiapkan"
          icon="inventory_2"
          active={filter === 'dikemas'}
          onClick={() => changeFilter('dikemas')}
        />
        <MetricCard
          label="Dikirim / Siap Diambil"
          value={metrics.data?.dikirimAtauAmbil ?? '–'}
          context="Menunggu diterima pelanggan"
          icon="local_shipping"
          active={filter === 'dikirim'}
          onClick={() => changeFilter('dikirim')}
        />
      </section>
      <FormFeedback error={metrics.error} />

      {/* Antrean verifikasi */}
      <section aria-labelledby="antrean-heading" className={`${ADMIN_CARD} p-5 sm:p-6`}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 id="antrean-heading" className="text-headline-sm text-on-surface">
            Antrean Verifikasi Pembayaran
          </h2>
          <span className="text-body-sm text-on-surface-variant">Diurutkan dari yang paling lama menunggu</span>
        </div>
        {queue.isLoading && !queue.data ? (
          <p className="text-body-sm text-on-surface-variant">Memuat antrean…</p>
        ) : queue.error ? (
          <FormFeedback error={queue.error} />
        ) : (queue.data?.data ?? []).length === 0 ? (
          <p className="flex items-center gap-2 text-body-sm text-on-surface-variant">
            <Icon name="task_alt" className="text-[18px] text-secondary" />
            Tidak ada bukti pembayaran yang menunggu verifikasi.
          </p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {(queue.data?.data ?? []).map((payment) => (
              <li key={payment.id}>
                <button
                  type="button"
                  onClick={() => selectOrder(payment.orderId)}
                  className={`flex w-full flex-col gap-1 rounded-xl border p-3 text-left transition-colors hover:border-primary-container ${
                    payment.orderId === selectedId ? 'border-primary-container bg-primary-fixed/25' : 'border-outline-variant/50 bg-surface-container-low/40'
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-label-md text-on-surface">{payment.nomorPesanan}</span>
                    <span className="text-label-md text-primary">{formatRupiah(payment.jumlah)}</span>
                  </span>
                  <span className="truncate text-body-sm text-on-surface-variant">
                    {payment.namaCustomer ?? 'Pelanggan'} • {payment.metode === 'QRIS' ? 'QRIS' : 'Transfer Bank'}
                  </span>
                  <span className="text-body-sm text-outline">Dikirim {formatDateTime(payment.createdAt)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {(queue.data?.meta.total ?? 0) > 5 && (
          <p className="mt-3 text-body-sm text-on-surface-variant">
            Menampilkan 5 dari {queue.data?.meta.total} antrean. Selesaikan yang teratas dulu.
          </p>
        )}
      </section>

      {/* Tabel pesanan */}
      <section aria-labelledby="daftar-heading" className="flex flex-col gap-4">
        <h2 id="daftar-heading" className="sr-only">
          Daftar Pesanan
        </h2>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <AdminSearch id="cari-pesanan" value={search} onChange={setSearch} placeholder="Cari nomor pesanan atau nama pelanggan di halaman ini" />
          <label htmlFor="filter-status" className="flex items-center gap-2">
            <span className="text-label-md text-on-surface-variant">Status</span>
            <select
              id="filter-status"
              value={filter}
              onChange={(event) => changeFilter(event.target.value as Filter)}
              className="h-11 rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-body-md text-on-surface"
            >
              {FILTERS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className={`${ADMIN_CARD} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-body-sm">
              <thead className="bg-surface-container text-label-sm tracking-wide text-on-surface-variant uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3">Nomor Pesanan</th>
                  <th scope="col" className="px-4 py-3">Pelanggan</th>
                  <th scope="col" className="px-4 py-3">Tanggal</th>
                  <th scope="col" className="px-4 py-3">Pengambilan</th>
                  <th scope="col" className="px-4 py-3 text-right">Total</th>
                  <th scope="col" className="px-4 py-3">Status</th>
                  <th scope="col" className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {orders.isLoading && !orders.data ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-on-surface-variant">
                      Memuat pesanan…
                    </td>
                  </tr>
                ) : orders.error ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-6">
                      <FormFeedback error={orders.error} />
                    </td>
                  </tr>
                ) : visibleOrders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-on-surface-variant">
                      {keyword ? 'Tidak ada pesanan yang cocok di halaman ini.' : 'Belum ada pesanan untuk status ini.'}
                    </td>
                  </tr>
                ) : (
                  visibleOrders.map((row, index) => (
                    <tr
                      key={row.id}
                      className={`border-t border-outline-variant/40 ${row.id === selectedId ? 'bg-primary-fixed/25' : index % 2 === 1 ? 'bg-surface-container-low/40' : ''}`}
                    >
                      <td className="px-4 py-3 font-semibold text-on-surface">{row.nomorPesanan}</td>
                      <td className="px-4 py-3 text-on-surface">{row.namaCustomer ?? '—'}</td>
                      <td className="px-4 py-3 text-on-surface-variant">{formatDateTime(row.createdAt)}</td>
                      <td className="px-4 py-3 text-on-surface">{row.metodePengambilan === 'kirim' ? 'Dikirim' : 'Ambil di studio'}</td>
                      <td className="px-4 py-3 text-right font-semibold text-on-surface">{formatRupiah(row.totalHarga)}</td>
                      <td className="px-4 py-3">
                        <StatusChip status={row.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => selectOrder(row.id)}
                          aria-label={`Kelola pesanan ${row.nomorPesanan}`}
                          className="inline-flex items-center gap-1 text-label-md text-primary-container hover:underline"
                        >
                          Kelola
                          <Icon name="chevron_right" className="text-[18px]" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        {orders.data && orders.data.meta.last_page > 1 && (
          <Pagination meta={orders.data.meta} itemLabel="pesanan" onPageChange={setPage} />
        )}
      </section>

      {/* Detail pesanan terpilih */}
      <div id="kelola-pesanan" className="scroll-mt-24">
        {selectedId === null ? (
          <AdminNotice title="Pilih pesanan untuk dikelola">
            Klik "Kelola" pada tabel atau salah satu antrean verifikasi untuk memeriksa pembayaran dan memperbarui status.
          </AdminNotice>
        ) : detail.isLoading && !detail.data ? (
          <LoadingPanel label="Memuat detail pesanan…" />
        ) : detail.error || !order || !tracking ? (
          <FormFeedback error={detail.error ?? 'Pesanan tidak ditemukan.'} />
        ) : (
          <OrderManager
            key={order.id}
            order={order}
            riwayat={tracking.riwayat}
            onChanged={refresh}
          />
        )}
      </div>
    </div>
  )
}

interface OrderManagerProps {
  order: OrderDetail
  riwayat: { status: OrderStatus; catatan: string | null; waktu: string }[]
  onChanged: () => void
}

/** Dua panel seperti desain: Verifikasi Pembayaran + Status & Kabar Pelanggan, lalu rincian & riwayat. */
function OrderManager({ order, riwayat, onChanged }: OrderManagerProps) {
  const payment = order.pembayaran ?? null
  const customer = order.pelanggan ?? null
  const whatsapp = customer?.noHp
    ? customerWhatsappUrl(customer.noHp, `Halo ${customer.nama}, kami dari ${SITE.name} terkait pesanan ${order.nomorPesanan}.`)
    : null
  const next = nextOrderStatus(order.status, order.metodePengambilan)
  const canCancel = STAFF_CANCELLABLE_STATUSES.includes(order.status)

  const [verifyNote, setVerifyNote] = useState('')
  const [verifyError, setVerifyError] = useState<string | null>(null)
  const [verifyBusy, setVerifyBusy] = useState<'setujui' | 'tolak' | null>(null)
  const [proofUrl, setProofUrl] = useState<string | null>(null)
  const [proofError, setProofError] = useState<string | null>(null)
  const [isProofLoading, setIsProofLoading] = useState(false)

  const [statusNote, setStatusNote] = useState('')
  const [statusError, setStatusError] = useState<string | null>(null)
  const [isStatusBusy, setIsStatusBusy] = useState(false)

  const [isCancelOpen, setIsCancelOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [cancelError, setCancelError] = useState<string | null>(null)
  const [isCancelBusy, setIsCancelBusy] = useState(false)

  const [success, setSuccess] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)

  async function showProof() {
    if (!payment) return
    setProofError(null)
    setIsProofLoading(true)
    try {
      setProofUrl(await paymentApi.proofUrl(payment.id))
    } catch (error) {
      setProofError(toApiError(error).message)
    } finally {
      setIsProofLoading(false)
    }
  }

  async function verify(approve: boolean) {
    if (!payment || verifyBusy) return
    const error = approve ? validateOptionalNote(verifyNote) : validateRejectNote(verifyNote)
    if (error) {
      setVerifyError(error)
      document.getElementById('catatan-verifikasi')?.focus()
      return
    }
    setVerifyBusy(approve ? 'setujui' : 'tolak')
    setVerifyError(null)
    setSuccess(null)
    try {
      await adminPaymentApi.verify(payment.id, approve, verifyNote)
      setVerifyNote('')
      setSuccess(
        approve
          ? `Pembayaran ${order.nomorPesanan} disetujui. Status pesanan menjadi Diterima dan pelanggan mendapat notifikasi.`
          : `Pembayaran ${order.nomorPesanan} ditolak. Pelanggan diminta mengunggah ulang bukti pembayaran.`,
      )
      onChanged()
    } catch (caught) {
      const apiError = toApiError(caught)
      setVerifyError(apiError.details.find((detail) => detail.field === 'catatan')?.message ?? apiError.message)
      if (apiError.code === 'ERR-VER-03') onChanged()
    } finally {
      setVerifyBusy(null)
    }
  }

  async function updateStatus() {
    if (!next || isStatusBusy) return
    const error = validateOptionalNote(statusNote)
    if (error) {
      setStatusError(error)
      return
    }
    setIsStatusBusy(true)
    setStatusError(null)
    setSuccess(null)
    try {
      await adminOrderApi.updateStatus(order.id, next, statusNote)
      setStatusNote('')
      setSuccess(`Status ${order.nomorPesanan} menjadi "${ORDER_STATUS_LABELS[next]}". Notifikasi sudah dikirim ke pelanggan.`)
      onChanged()
    } catch (caught) {
      const apiError = toApiError(caught)
      setStatusError(apiError.message)
      if (['ERR-STS-01', 'ERR-STS-03', 'ERR-STS-04'].includes(apiError.code)) onChanged()
    } finally {
      setIsStatusBusy(false)
    }
  }

  async function cancelOrder() {
    const reason = cancelReason.trim()
    if (reason.length < 3 || reason.length > 255) {
      setCancelError('Alasan pembatalan wajib 3–255 karakter.')
      return
    }
    setIsCancelBusy(true)
    setCancelError(null)
    try {
      const result = await adminOrderApi.cancel(order.id, reason)
      setIsCancelOpen(false)
      setCancelReason('')
      setSuccess(
        result.perluRefund
          ? `Pesanan ${order.nomorPesanan} dibatalkan. Pembayaran sudah lunas, jadi lakukan pengembalian dana ke pelanggan.`
          : `Pesanan ${order.nomorPesanan} dibatalkan.`,
      )
      onChanged()
    } catch (caught) {
      setCancelError(toApiError(caught).message)
    } finally {
      setIsCancelBusy(false)
    }
  }

  async function openFile(fileId: number) {
    setFileError(await openSignedUrl(() => adminOrderApi.fileUrl(fileId)))
  }

  const nextAction = next ? NEXT_STATUS_ACTIONS[next] : null

  return (
    <section aria-labelledby="kelola-heading" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-label-sm tracking-[0.18em] text-primary-container uppercase">Pesanan Terpilih</p>
          <h2 id="kelola-heading" className="text-headline-md text-on-surface">
            {order.nomorPesanan}
          </h2>
          <p className="text-body-sm text-on-surface-variant">
            {customer?.nama ?? (order.userId ? `Pelanggan #${order.userId}` : 'Pelanggan')} • Dipesan {formatDateTime(order.createdAt)}
          </p>
        </div>
        <StatusChip status={order.status} />
      </div>

      <FormFeedback success={success} />

      <div className="grid gap-5 xl:grid-cols-2">
        {/* Panel verifikasi pembayaran */}
        <section aria-labelledby="verifikasi-heading" className={`${ADMIN_CARD} flex flex-col gap-4 p-5 sm:p-6`}>
          <h3 id="verifikasi-heading" className="text-headline-sm text-on-surface">
            Verifikasi Pembayaran
          </h3>
          {!payment ? (
            <AdminNotice title={order.status === 'menunggu_pembayaran' ? 'Belum ada bukti pembayaran' : 'Tidak ada data pembayaran'}>
              {order.status === 'menunggu_pembayaran'
                ? 'Pelanggan belum mengunggah bukti pembayaran. Panel ini terisi otomatis setelah bukti dikirim.'
                : 'Pesanan ini tidak memiliki bukti pembayaran.'}
            </AdminNotice>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-label-lg text-on-surface">
                  {payment.metode === 'QRIS' ? 'QRIS' : 'Transfer Bank'} • {formatRupiah(order.totalHarga)}
                </span>
                <span className={`rounded-full px-2.5 py-1 text-label-sm font-semibold ${PAYMENT_TONES[payment.status]}`}>
                  {PAYMENT_STATUS_LABELS[payment.status]}
                </span>
              </div>
              <dl className="flex flex-col gap-2 text-body-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-on-surface-variant">Total yang harus dibayar</dt>
                  <dd className="font-semibold text-on-surface">{formatRupiah(order.totalHarga)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-on-surface-variant">Bukti dikirim</dt>
                  <dd className="text-on-surface">{formatDateTime(payment.createdAt)}</dd>
                </div>
                {payment.catatan && (
                  <div className="flex justify-between gap-3">
                    <dt className="shrink-0 text-on-surface-variant">Catatan verifikasi</dt>
                    <dd className="text-right text-on-surface">{payment.catatan}</dd>
                  </div>
                )}
              </dl>
              <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-container p-4">
                <span className="text-body-sm text-on-surface-variant">Cocokkan nominal & waktu pada bukti dengan mutasi rekening / QRIS.</span>
                <button
                  type="button"
                  onClick={showProof}
                  disabled={isProofLoading}
                  className="inline-flex shrink-0 items-center gap-1 text-label-md text-primary-container hover:underline disabled:opacity-60"
                >
                  <Icon name="image" className="text-[18px]" />
                  {isProofLoading ? 'Memuat…' : 'Lihat Bukti'}
                </button>
              </div>
              <FormFeedback error={proofError} />

              {payment.status === 'menunggu' && order.status === 'menunggu_pembayaran' ? (
                <>
                  <label htmlFor="catatan-verifikasi" className="flex flex-col gap-2">
                    <span className="text-label-md text-on-surface">Catatan Verifikasi</span>
                    <textarea
                      id="catatan-verifikasi"
                      rows={2}
                      maxLength={255}
                      value={verifyNote}
                      onChange={(event) => {
                        setVerifyNote(event.target.value)
                        setVerifyError(null)
                      }}
                      aria-invalid={verifyError ? true : undefined}
                      placeholder="Wajib diisi bila menolak, mis. nominal transfer kurang Rp 2.000"
                      className="rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-2.5 text-body-md text-on-surface outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20"
                    />
                  </label>
                  <FormFeedback error={verifyError} />
                  <div className="flex flex-wrap gap-3">
                    <button type="button" onClick={() => verify(true)} disabled={verifyBusy !== null} className={ADMIN_PRIMARY_BUTTON}>
                      <BusyLabel busy={verifyBusy === 'setujui'} idle="Setujui Pembayaran" busyText="Menyimpan…" />
                    </button>
                    <button type="button" onClick={() => verify(false)} disabled={verifyBusy !== null} className={ADMIN_DANGER_BUTTON}>
                      <BusyLabel busy={verifyBusy === 'tolak'} idle="Tolak" busyText="Menyimpan…" />
                    </button>
                  </div>
                </>
              ) : payment.status === 'ditolak' ? (
                <AdminNotice title="Menunggu bukti baru">Pelanggan sudah diberi tahu alasan penolakan dan dapat mengunggah ulang bukti.</AdminNotice>
              ) : (
                <AdminNotice title="Pembayaran sudah diverifikasi">Lanjutkan proses pesanan di panel Status & Kabar Pelanggan.</AdminNotice>
              )}
            </>
          )}
        </section>

        {/* Panel status */}
        <section aria-labelledby="status-heading" className={`${ADMIN_CARD} flex flex-col gap-4 p-5 sm:p-6`}>
          <h3 id="status-heading" className="text-headline-sm text-on-surface">
            Status & Kabar Pelanggan
          </h3>
          {customer && (
            <div className="flex flex-col gap-2 rounded-xl bg-surface-container-low/60 p-4 text-body-sm">
              <p className="text-label-md text-on-surface">Kontak Pelanggan</p>
              <dl className="flex flex-col gap-1.5">
                <div className="flex justify-between gap-3">
                  <dt className="text-on-surface-variant">Nama</dt>
                  <dd className="text-right break-words text-on-surface">{customer.nama}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-on-surface-variant">No. HP</dt>
                  <dd className="text-right text-on-surface">{customer.noHp ?? 'Belum diisi'}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-on-surface-variant">Email</dt>
                  <dd className="min-w-0 text-right break-all text-on-surface">{customer.email}</dd>
                </div>
              </dl>
              {whatsapp && (
                <a
                  href={whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 self-start text-label-md text-primary-container hover:underline"
                >
                  <Icon name="chat" className="text-[18px]" />
                  Hubungi lewat WhatsApp
                </a>
              )}
            </div>
          )}

          <dl className="flex flex-col gap-2 text-body-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-on-surface-variant">Status sekarang</dt>
              <dd>
                <StatusChip status={order.status} />
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-on-surface-variant">Pengambilan</dt>
              <dd className="text-on-surface">{order.metodePengambilan === 'kirim' ? 'Dikirim ke alamat' : 'Ambil di studio'}</dd>
            </div>
            {order.metodePengambilan === 'kirim' && order.alamatKirim && (
              <div className="flex justify-between gap-3">
                <dt className="shrink-0 text-on-surface-variant">Alamat</dt>
                <dd className="text-right break-words text-on-surface">{order.alamatKirim}</dd>
              </div>
            )}
            {order.catatan && (
              <div className="flex justify-between gap-3">
                <dt className="shrink-0 text-on-surface-variant">Catatan pelanggan</dt>
                <dd className="text-right break-words text-on-surface">{order.catatan}</dd>
              </div>
            )}
            {order.alasanBatal && (
              <div className="flex justify-between gap-3">
                <dt className="shrink-0 text-on-surface-variant">Alasan batal</dt>
                <dd className="text-right text-error">{order.alasanBatal}</dd>
              </div>
            )}
          </dl>

          {nextAction && next ? (
            <>
              <label htmlFor="catatan-status" className="flex flex-col gap-2">
                <span className="text-label-md text-on-surface">Catatan untuk Pelanggan (opsional)</span>
                <input
                  id="catatan-status"
                  type="text"
                  maxLength={255}
                  value={statusNote}
                  onChange={(event) => {
                    setStatusNote(event.target.value)
                    setStatusError(null)
                  }}
                  placeholder={next === 'dikirim' ? 'Contoh: JNE REG, resi 0123456789' : next === 'siap_diambil' ? 'Contoh: bisa diambil mulai pukul 13.00' : 'Catatan internal'}
                  className="h-12 rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-body-md text-on-surface outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20"
                />
              </label>
              <FormFeedback error={statusError} />
              <button type="button" onClick={updateStatus} disabled={isStatusBusy} className={`${ADMIN_PRIMARY_BUTTON} self-start`}>
                {isStatusBusy ? <BusyLabel busy idle="" busyText="Memperbarui…" /> : (
                  <>
                    <Icon name={nextAction.icon} className="text-[20px]" />
                    {nextAction.label}
                  </>
                )}
              </button>
              <AdminNotice title="Pelanggan otomatis mendapat notifikasi">{nextAction.hint}</AdminNotice>
            </>
          ) : order.status === 'menunggu_pembayaran' ? (
            <AdminNotice title="Menunggu pembayaran">Pesanan baru bisa diproses setelah pembayaran disetujui di panel Verifikasi Pembayaran.</AdminNotice>
          ) : (
            <AdminNotice title={order.status === 'selesai' ? 'Pesanan selesai' : 'Pesanan dibatalkan'}>Tidak ada langkah lanjutan untuk pesanan ini.</AdminNotice>
          )}

          {canCancel && (
            <button
              type="button"
              onClick={() => {
                setIsCancelOpen(true)
                setCancelError(null)
              }}
              className={`${ADMIN_SECONDARY_BUTTON} self-start text-error`}
            >
              <Icon name="cancel" className="text-[18px]" />
              Batalkan Pesanan
            </button>
          )}
        </section>
      </div>

      <div className="grid gap-5 xl:grid-cols-[3fr_2fr]">
        <section aria-labelledby="rincian-heading" className={`${ADMIN_CARD} p-5 sm:p-6`}>
          <h3 id="rincian-heading" className="mb-3 text-headline-sm text-on-surface">
            Rincian & Berkas Cetak
          </h3>
          <FormFeedback error={fileError} />
          <ul className="flex flex-col divide-y divide-outline-variant/40">
            {order.items.map((item) => (
              <li key={item.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-label-lg text-on-surface">{item.namaProduk}</p>
                    <p className="text-body-sm text-on-surface-variant">
                      {item.qty} × {formatRupiah(item.hargaSatuan)}
                    </p>
                  </div>
                  <span className="text-label-lg text-on-surface">{formatRupiah(item.subtotal)}</span>
                </div>
                {item.butuhFile && item.files.length === 0 && (
                  <p className="flex items-center gap-2 rounded-lg bg-error-container/30 px-3 py-2 text-body-sm text-error">
                    <Icon name="image_not_supported" className="text-[18px]" />
                    Foto belum diunggah pelanggan, pesanan belum bisa dikemas.
                  </p>
                )}
                {item.files.length > 0 && (
                  <ul className="flex flex-col gap-1.5">
                    {item.files.map((file) => (
                      <li key={file.id} className="flex items-center gap-2 rounded-lg bg-surface-container-low/60 px-3 py-2 text-body-sm">
                        <Icon name="image" className="text-[18px] text-secondary" />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-on-surface" title={file.namaAsli}>
                            {file.namaAsli}
                          </span>
                          <span className="font-semibold text-primary">
                            {file.ukuranCetak ?? 'Ukuran belum diisi'} • {file.jenisKertas ?? 'Kertas belum diisi'} •{' '}
                            {file.jumlahCetak != null ? `${file.jumlahCetak} lembar` : 'Jumlah belum diisi'}
                          </span>
                          <span className="text-on-surface-variant">
                            {printServiceOf(file.jenisLayanan).label} • {formatFileSize(file.ukuranByte)}
                          </span>
                        </span>
                        <button type="button" onClick={() => openFile(file.id)} className="shrink-0 text-label-md text-primary-container hover:underline">
                          Unduh
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-end justify-between border-t border-outline-variant/40 pt-3">
            <span className="text-label-lg text-on-surface">Total</span>
            <span className="text-headline-md font-extrabold text-primary">{formatRupiah(order.totalHarga)}</span>
          </div>
        </section>

        <section aria-labelledby="riwayat-heading" className={`${ADMIN_CARD} p-5 sm:p-6`}>
          <h3 id="riwayat-heading" className="mb-3 text-headline-sm text-on-surface">
            Riwayat Status
          </h3>
          <ol className="flex flex-col">
            {[...riwayat].reverse().map((entry, index) => (
              <li key={`${entry.status}-${entry.waktu}-${index}`} className="flex gap-3 pb-4 last:pb-0">
                <span className="flex flex-col items-center">
                  <span className={`mt-1 h-3 w-3 shrink-0 rounded-full ${index === 0 ? 'bg-primary-container ring-4 ring-primary-container/20' : 'bg-outline-variant'}`} />
                  <span aria-hidden="true" className="w-px flex-1 bg-outline-variant/50" />
                </span>
                <div className="min-w-0 flex-1 text-body-sm">
                  <p className="text-label-md text-on-surface">{ORDER_STATUS_LABELS[entry.status]}</p>
                  {entry.catatan && <p className="text-on-surface-variant">{entry.catatan}</p>}
                  <p className="text-outline">{formatDateTime(entry.waktu)}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <Modal
        open={proofUrl !== null}
        onClose={() => setProofUrl(null)}
        eyebrow={`Bukti Pembayaran ${order.nomorPesanan}`}
        title={`${payment?.metode === 'QRIS' ? 'QRIS' : 'Transfer Bank'} • ${formatRupiah(order.totalHarga)}`}
        footer={
          proofUrl ? (
            <a href={proofUrl} target="_blank" rel="noreferrer" className={ADMIN_SECONDARY_BUTTON}>
              <Icon name="open_in_new" className="text-[18px]" />
              Buka Ukuran Penuh
            </a>
          ) : undefined
        }
      >
        {proofUrl && <img src={proofUrl} alt={`Bukti pembayaran ${order.nomorPesanan}`} className="max-h-[60vh] w-full rounded-xl object-contain" />}
      </Modal>

      <Modal
        open={isCancelOpen}
        onClose={() => !isCancelBusy && setIsCancelOpen(false)}
        eyebrow="Batalkan Pesanan"
        title={`Batalkan ${order.nomorPesanan}?`}
        footer={
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setIsCancelOpen(false)} disabled={isCancelBusy} className={ADMIN_SECONDARY_BUTTON}>
              Kembali
            </button>
            <button type="button" onClick={cancelOrder} disabled={isCancelBusy} className={`${ADMIN_PRIMARY_BUTTON} bg-error hover:bg-error`}>
              <BusyLabel busy={isCancelBusy} idle="Ya, Batalkan" busyText="Membatalkan…" />
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-3 text-body-md text-on-surface-variant">
          <p>Stok produk dikembalikan dan pelanggan mendapat pemberitahuan. Pembatalan tidak dapat diurungkan.</p>
          {order.status !== 'menunggu_pembayaran' && (
            <p className="rounded-xl bg-error-container/30 p-3 text-body-sm text-error">
              Pesanan ini sudah dibayar. Setelah dibatalkan, lakukan pengembalian dana ke pelanggan.
            </p>
          )}
          <label htmlFor="alasan-batal-admin" className="flex flex-col gap-2">
            <span className="text-label-md text-on-surface">Alasan Pembatalan</span>
            <textarea
              id="alasan-batal-admin"
              rows={3}
              maxLength={255}
              value={cancelReason}
              onChange={(event) => {
                setCancelReason(event.target.value)
                setCancelError(null)
              }}
              placeholder="Contoh: stok bahan cetak habis, pelanggan meminta pembatalan lewat WhatsApp"
              className="rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-2.5 text-body-md text-on-surface outline-none focus:border-primary-container"
            />
          </label>
          <FormFeedback error={cancelError} />
        </div>
      </Modal>
    </section>
  )
}
