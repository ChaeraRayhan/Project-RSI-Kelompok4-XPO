import { useState } from 'react'
import { motion } from 'motion/react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { FailedUploadsNotice } from '../components/FailedUploadsNotice'
import { FormFeedback } from '../components/FormFeedback'
import { Icon } from '../components/Icon'
import { LoadingPanel } from '../components/LoadingPanel'
import { PageHero } from '../components/PageHero'
import { useApiData } from '../hooks/useApiData'
import { useFailedUploads } from '../hooks/useFailedUploads'
import { notificationApi, orderApi } from '../lib/api'
import { toApiError } from '../lib/errors'
import { formatDateTime, formatRupiah } from '../lib/format'
import { EASE_OUT, SPRING_SOFT } from '../lib/motion'
import { ROUTES } from '../lib/navigation'
import { scrollToElement } from '../lib/smoothScroll'
import { ORDER_STATUS_MESSAGES, ORDER_STATUS_TONES, orderIdFromSearch, orderTimeline, timelineIndex } from '../lib/orders'
import { CANCELLABLE_ORDER_STATUSES, ORDER_STATUS_LABELS, PAYMENT_STATUS_LABELS, UPLOADABLE_ORDER_STATUSES } from '../lib/printing'
import type { OrderStatus, OrderSummary } from '../types/order'

/*
 * Lihat Status Pesanan (SCR-13, customer & super_admin). TERSAMBUNG KE BACKEND.
 *   GET /orders?per_page=100 → daftar pesanan milik pengguna (tab disaring di sisi klien).
 *   GET /orders/{id} + GET /orders/{id}/tracking → detail & riwayat status pesanan terpilih.
 *   GET /notifications + PATCH /notifications/{id}/read → pemberitahuan (verifikasi bayar, perubahan status).
 * Alur status: Menunggu Pembayaran → Diterima → Dikemas → Dikirim / Siap Diambil → Selesai (atau Dibatalkan).
 */

const CARD = 'rounded-2xl bg-surface-container-lowest p-5 shadow-sm sm:p-6'

type TabKey = 'semua' | 'belum_bayar' | 'diproses' | 'selesai'

const TABS: { key: TabKey; label: string; statuses: OrderStatus[] | null }[] = [
  { key: 'semua', label: 'Semua', statuses: null },
  { key: 'belum_bayar', label: 'Belum Dibayar', statuses: ['menunggu_pembayaran'] },
  { key: 'diproses', label: 'Diproses', statuses: ['diterima', 'dikemas', 'dikirim', 'siap_diambil'] },
  { key: 'selesai', label: 'Selesai & Batal', statuses: ['selesai', 'dibatalkan'] },
]

function tabOf(status: OrderStatus): TabKey {
  return TABS.find((tab) => tab.statuses?.includes(status))?.key ?? 'semua'
}

function StatusChip({ status }: { status: OrderStatus }) {
  return (
    <span className={`shrink-0 rounded-full px-2.5 py-1 text-label-sm font-semibold ${ORDER_STATUS_TONES[status]}`}>
      {ORDER_STATUS_LABELS[status]}
    </span>
  )
}

function OrderListCard({ order, active, onSelect }: { order: OrderSummary; active: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={active ? 'true' : undefined}
      className={`flex w-full flex-col gap-2 rounded-xl border p-3 text-left transition-all ${
        active ? 'border-primary bg-primary-fixed/20 shadow-sm' : 'border-surface-container-high bg-surface-container-lowest hover:border-primary-fixed'
      }`}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="truncate text-label-md text-on-surface">{order.nomorPesanan}</span>
        <StatusChip status={order.status} />
      </span>
      <span className="flex items-center justify-between gap-2 text-body-sm text-on-surface-variant">
        <span>{formatDateTime(order.createdAt)}</span>
        <span className="font-semibold text-on-surface">{formatRupiah(order.totalHarga)}</span>
      </span>
    </button>
  )
}

export function OrderStatusPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const params = new URLSearchParams(location.search)
  const requestedId = orderIdFromSearch(location.search)
  const justCancelled = params.get('dibatalkan') === '1'
  const needsRefund = params.get('refund') === '1'

  const [tab, setTab] = useState<TabKey>('semua')
  const orders = useApiData(() => orderApi.list({ per_page: 100 }), [])
  const notifications = useApiData(() => notificationApi.list(), [])
  const [notifError, setNotifError] = useState<string | null>(null)

  const allOrders = orders.data?.data ?? []
  const selectedId = requestedId ?? allOrders[0]?.id ?? null
  const detail = useApiData(
    () => Promise.all([orderApi.get(selectedId as number), orderApi.tracking(selectedId as number)]),
    [selectedId],
    selectedId !== null,
  )

  const failed = useFailedUploads(selectedId)

  const visibleOrders = allOrders.filter((order) => {
    const statuses = TABS.find((item) => item.key === tab)?.statuses
    return !statuses || statuses.includes(order.status)
  })

  function selectOrder(id: number) {
    navigate(`${ROUTES.orderStatus}?order=${id}`)
    scrollToElement(document.getElementById('detail-pesanan'))
  }

  async function markRead(id: number) {
    setNotifError(null)
    try {
      await notificationApi.markRead(id)
      notifications.reload()
    } catch (error) {
      setNotifError(toApiError(error).message)
    }
  }

  const hero = (
    <PageHero
      crumb="Status Pesanan"
      title="Pantau Pesanan Anda"
      description="Lihat setiap tahap pesanan, dari pembayaran, dikemas, dikirim, sampai diterima."
      aside={
        <Link
          to={ROUTES.catalog}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-surface-container-lowest px-5 text-label-lg text-primary shadow-lg hover:bg-primary-fixed"
        >
          <Icon name="add_shopping_cart" className="text-[20px]" />
          Pesan Lagi
        </Link>
      }
    />
  )

  if (orders.isLoading && !orders.data) {
    return (
      <div className="flex w-full flex-col">
        {hero}
        <LoadingPanel label="Memuat pesanan…" />
      </div>
    )
  }

  if (orders.error) {
    return (
      <div className="flex w-full flex-col">
        {hero}
        <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 px-margin-mobile py-16 text-center">
          <FormFeedback error={orders.error} />
          <button
            type="button"
            onClick={orders.reload}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-label-lg text-on-primary hover:bg-primary-container"
          >
            <Icon name="refresh" className="text-[18px]" />
            Coba Lagi
          </button>
        </div>
      </div>
    )
  }

  if (allOrders.length === 0) {
    return (
      <div className="flex w-full flex-col">
        {hero}
        <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 px-margin-mobile py-16 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-container-high text-primary">
            <Icon name="receipt_long" className="text-[32px]" />
          </span>
          <h2 className="text-headline-md text-on-surface">Belum Ada Pesanan</h2>
          <p className="text-body-md text-on-surface-variant">
            Pilih produk di Katalog atau unggah foto di Percetakan untuk membuat pesanan pertama Anda.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link to={ROUTES.catalog} className="inline-flex h-11 items-center rounded-xl bg-primary px-5 text-label-lg text-on-primary hover:bg-primary-container">
              Buka Katalog
            </Link>
            <Link to={ROUTES.printing} className="inline-flex h-11 items-center rounded-xl border border-primary px-5 text-label-lg text-primary hover:bg-primary-fixed/30">
              Buka Percetakan
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const [order, tracking] = detail.data ?? [null, null]
  const unreadCount = (notifications.data ?? []).filter((item) => !item.dibaca).length

  return (
    <div className="flex w-full flex-col">
      {hero}

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-margin-mobile pt-8 sm:px-margin">
        {justCancelled && (
          <FormFeedback
            success={
              needsRefund
                ? 'Pesanan berhasil dibatalkan. Karena pembayaran sudah diterima, admin akan menghubungi Anda lewat WhatsApp untuk pengembalian dana.'
                : 'Pesanan berhasil dibatalkan.'
            }
          />
        )}

        <div role="tablist" aria-label="Saring pesanan" className="flex gap-2 overflow-x-auto pb-1">
          {TABS.map((item) => {
            const count = item.statuses ? allOrders.filter((o) => item.statuses?.includes(o.status)).length : allOrders.length
            const isActive = tab === item.key
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setTab(item.key)}
                className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-label-md transition-colors ${
                  isActive ? 'bg-primary text-on-primary shadow-md' : 'bg-surface-container-low text-on-surface-variant hover:text-primary'
                }`}
              >
                {item.label}
                <span className={`rounded-full px-2 text-label-sm ${isActive ? 'bg-on-primary/20' : 'bg-surface-container-high'}`}>{count}</span>
              </button>
            )
          })}
        </div>

        <div className="flex flex-col items-start gap-gutter lg:flex-row">
          {/* Kiri: detail pesanan terpilih */}
          <div id="detail-pesanan" className="flex w-full min-w-0 flex-1 scroll-mt-24 flex-col gap-gutter">
            {detail.isLoading && !detail.data ? (
              <LoadingPanel label="Memuat detail pesanan…" />
            ) : detail.error || !order || !tracking ? (
              <div className={CARD}>
                <FormFeedback error={detail.error ?? 'Pesanan tidak ditemukan.'} />
              </div>
            ) : (
              <>
                {UPLOADABLE_ORDER_STATUSES.includes(order.status) && <FailedUploadsNotice orderId={order.id} items={failed.items} />}
                <section className={CARD} aria-labelledby="status-heading">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-label-sm tracking-wider text-on-surface-variant uppercase">Nomor Pesanan</p>
                      <h2 id="status-heading" className="text-headline-md text-on-surface">
                        {order.nomorPesanan}
                      </h2>
                      <p className="text-body-sm text-on-surface-variant">Dipesan {formatDateTime(order.createdAt)}</p>
                    </div>
                    <StatusChip status={order.status} />
                  </div>

                  {order.status === 'dibatalkan' ? (
                    <div className="mt-5 flex items-start gap-3 rounded-xl bg-error-container/30 p-4">
                      <Icon name="cancel" className="shrink-0 text-[24px] text-error" />
                      <div className="text-body-sm">
                        <p className="text-label-lg text-error">{ORDER_STATUS_MESSAGES.dibatalkan.title}</p>
                        {order.alasanBatal && <p className="text-on-surface">Alasan: {order.alasanBatal}</p>}
                        <p className="text-on-surface-variant">{ORDER_STATUS_MESSAGES.dibatalkan.body}</p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <ol className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-5 sm:gap-0" aria-label="Tahap pesanan">
                        {orderTimeline(order.metodePengambilan).map((step, index) => {
                          const current = timelineIndex(order.status, order.metodePengambilan)
                          const isDone = index < current || order.status === 'selesai'
                          const isCurrent = index === current && order.status !== 'selesai'
                          const logged = tracking.riwayat.filter((entry) => entry.status === step.key).at(-1)
                          return (
                            <li key={step.key} aria-current={isCurrent ? 'step' : undefined} className="relative flex items-center gap-3 sm:flex-col sm:text-center">
                              {index > 0 && (
                                <span
                                  aria-hidden="true"
                                  className="absolute top-5 right-1/2 hidden h-1 w-full -translate-y-1/2 bg-surface-container-high sm:block"
                                >
                                  {(index <= current || order.status === 'selesai') && (
                                    <motion.span
                                      key={order.id}
                                      className="block h-full origin-left bg-primary"
                                      initial={{ scaleX: 0 }}
                                      animate={{ scaleX: 1 }}
                                      transition={{ duration: 0.4, ease: EASE_OUT, delay: index * 0.18 }}
                                    />
                                  )}
                                </span>
                              )}
                              <motion.span
                                key={`${order.id}-${order.status}`}
                                initial={isCurrent ? { scale: 0.6 } : false}
                                animate={{ scale: 1 }}
                                transition={{ ...SPRING_SOFT, delay: index * 0.18 }}
                                className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                                  isDone
                                    ? 'bg-primary text-on-primary'
                                    : isCurrent
                                      ? 'bg-primary-fixed text-primary ring-4 ring-primary/20'
                                      : 'bg-surface-container-high text-on-surface-variant'
                                }`}
                              >
                                <Icon name={isDone ? 'check' : ['payments', 'verified', 'inventory_2', order.metodePengambilan === 'kirim' ? 'local_shipping' : 'storefront', 'task_alt'][index]} className="text-[20px]" />
                              </motion.span>
                              <span className="flex flex-col sm:mt-2 sm:px-1">
                                <span className={`text-label-md ${isDone || isCurrent ? 'text-on-surface' : 'text-on-surface-variant'}`}>{step.label}</span>
                                {logged && <span className="text-body-sm text-on-surface-variant">{formatDateTime(logged.waktu)}</span>}
                              </span>
                            </li>
                          )
                        })}
                      </ol>

                      <div
                        className={`mt-6 flex items-start gap-3 rounded-xl p-4 ${
                          order.status === 'siap_diambil' ? 'bg-secondary-container/40' : 'bg-surface-container-low/70'
                        }`}
                      >
                        <Icon
                          name={order.status === 'siap_diambil' ? 'notifications_active' : 'info'}
                          className="shrink-0 text-[22px] text-secondary"
                        />
                        <div className="text-body-sm">
                          <p className="text-label-lg text-on-surface">{ORDER_STATUS_MESSAGES[order.status].title}</p>
                          <p className="text-on-surface-variant">{ORDER_STATUS_MESSAGES[order.status].body}</p>
                          {order.status === 'menunggu_pembayaran' && order.pembayaran?.status === 'menunggu' && (
                            <p className="mt-1 font-medium text-secondary">Bukti pembayaran sudah dikirim dan sedang diperiksa admin.</p>
                          )}
                          {order.status === 'menunggu_pembayaran' && order.pembayaran?.status === 'ditolak' && (
                            <p className="mt-1 font-medium text-error">
                              Bukti pembayaran ditolak{order.pembayaran.catatan ? `: ${order.pembayaran.catatan}` : '.'} Silakan unggah ulang.
                            </p>
                          )}
                        </div>
                      </div>
                    </>
                  )}

                  {UPLOADABLE_ORDER_STATUSES.includes(order.status) && order.items.some((item) => item.butuhFile && item.files.length === 0) && (
                    <div role="status" className="mt-5 flex items-start gap-3 rounded-xl bg-error-container/30 p-4 text-body-sm">
                      <Icon name="add_photo_alternate" className="shrink-0 text-[22px] text-error" />
                      <p className="text-on-surface">
                        Foto belum diunggah untuk{' '}
                        <strong>{order.items.filter((item) => item.butuhFile && item.files.length === 0).map((item) => item.namaProduk).join(', ')}</strong>. Pesanan
                        belum bisa dikerjakan sebelum fotonya diunggah.
                      </p>
                    </div>
                  )}

                  <div className="mt-5 flex flex-wrap gap-2">
                    {order.status === 'menunggu_pembayaran' && (
                      <Link
                        to={`${ROUTES.payment}?order=${order.id}`}
                        className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-label-lg text-on-primary shadow-md hover:bg-primary-container"
                      >
                        <Icon name="payments" className="text-[18px]" />
                        {order.pembayaran?.status === 'menunggu' ? 'Lihat Pembayaran' : 'Bayar Sekarang'}
                      </Link>
                    )}
                    {UPLOADABLE_ORDER_STATUSES.includes(order.status) && (order.items.some((item) => item.butuhFile || item.files.length > 0) || failed.items.length > 0) && (
                      <Link
                        to={`${ROUTES.orderFiles}?order=${order.id}`}
                        className="inline-flex h-11 items-center gap-2 rounded-xl border border-primary-container/40 px-5 text-label-lg text-primary hover:bg-primary-fixed/30"
                      >
                        <Icon name="add_photo_alternate" className="text-[18px]" />
                        Tambah Berkas
                      </Link>
                    )}
                    {CANCELLABLE_ORDER_STATUSES.includes(order.status) && (
                      <Link
                        to={`${ROUTES.cancelOrder}?order=${order.id}`}
                        className="inline-flex h-11 items-center gap-2 rounded-xl px-5 text-label-lg text-error hover:bg-error-container/30"
                      >
                        <Icon name="cancel" className="text-[18px]" />
                        Ajukan Pembatalan
                      </Link>
                    )}
                  </div>
                </section>

                <section className={CARD} aria-labelledby="item-heading">
                  <h3 id="item-heading" className="mb-3 text-headline-sm text-on-surface">
                    Rincian Pesanan
                  </h3>
                  <ul className="flex flex-col divide-y divide-surface-container-high">
                    {order.items.map((item) => (
                      <li key={item.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-surface-container-low">
                          <Icon name={item.files.length > 0 ? 'print' : 'inventory_2'} className="text-[22px] text-secondary" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-label-lg text-on-surface">{item.namaProduk}</p>
                          <p className="text-body-sm text-on-surface-variant">
                            {item.qty} × {formatRupiah(item.hargaSatuan)}
                          </p>
                          {item.files.length > 0 && (
                            <p className="truncate text-body-sm text-on-surface-variant" title={item.files.map((file) => file.namaAsli).join(', ')}>
                              <Icon name="image" className="mr-1 align-middle text-[16px]" />
                              {item.files.length} berkas: {item.files.map((file) => file.namaAsli).join(', ')}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 text-label-lg text-on-surface">{formatRupiah(item.subtotal)}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 flex items-end justify-between border-t border-surface-container-high pt-3">
                    <span className="text-label-lg text-on-surface">Total</span>
                    <span className="text-headline-md font-extrabold text-primary">{formatRupiah(order.totalHarga)}</span>
                  </div>
                </section>

                <section className={CARD} aria-labelledby="riwayat-heading">
                  <h3 id="riwayat-heading" className="mb-3 text-headline-sm text-on-surface">
                    Riwayat Status
                  </h3>
                  <ol className="flex flex-col gap-0">
                    {[...tracking.riwayat].reverse().map((entry, index) => (
                      <li key={`${entry.status}-${entry.waktu}-${index}`} className="relative flex gap-3 pb-4 last:pb-0">
                        <span className="flex flex-col items-center">
                          <span className={`mt-1 h-3 w-3 shrink-0 rounded-full ${index === 0 ? 'bg-primary ring-4 ring-primary/20' : 'bg-outline-variant'}`} />
                          <span aria-hidden="true" className="w-px flex-1 bg-surface-container-high" />
                        </span>
                        <div className="min-w-0 flex-1 text-body-sm">
                          <p className="text-label-md text-on-surface">{ORDER_STATUS_LABELS[entry.status]}</p>
                          {entry.catatan && <p className="text-on-surface-variant">{entry.catatan}</p>}
                          <p className="text-on-surface-variant">{formatDateTime(entry.waktu)}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>
              </>
            )}
          </div>

          {/* Kanan: pengiriman & pembayaran, notifikasi, daftar pesanan lain */}
          <aside className="flex w-full shrink-0 flex-col gap-gutter lg:sticky lg:top-24 lg:w-80 xl:w-96">
            {order && (
              <section className={CARD} aria-labelledby="info-heading">
                <h3 id="info-heading" className="mb-3 text-headline-sm text-on-surface">
                  Pengiriman & Pembayaran
                </h3>
                <dl className="flex flex-col gap-2 text-body-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-on-surface-variant">Metode</dt>
                    <dd className="text-right font-medium text-on-surface">
                      {order.metodePengambilan === 'kirim' ? 'Dikirim ke alamat' : 'Ambil di studio'}
                    </dd>
                  </div>
                  {order.metodePengambilan === 'kirim' && order.alamatKirim && (
                    <div className="flex justify-between gap-3">
                      <dt className="shrink-0 text-on-surface-variant">Alamat</dt>
                      <dd className="text-right break-words text-on-surface">{order.alamatKirim}</dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-3">
                    <dt className="text-on-surface-variant">Pembayaran</dt>
                    <dd className="text-right font-medium text-on-surface">
                      {order.pembayaran
                        ? `${order.pembayaran.metode === 'QRIS' ? 'QRIS' : 'Transfer Bank'} • ${PAYMENT_STATUS_LABELS[order.pembayaran.status]}`
                        : order.status === 'dibatalkan'
                          ? '-'
                          : 'Belum dibayar'}
                    </dd>
                  </div>
                </dl>
              </section>
            )}

            <section className={CARD} aria-labelledby="notif-heading">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 id="notif-heading" className="text-headline-sm text-on-surface">
                  Notifikasi
                </h3>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-primary px-2 py-0.5 text-label-sm text-on-primary">{unreadCount} baru</span>
                )}
              </div>
              <FormFeedback error={notifError ?? notifications.error} />
              {(notifications.data ?? []).length === 0 && !notifications.error ? (
                <p className="text-body-sm text-on-surface-variant">Belum ada notifikasi.</p>
              ) : (
                <ul data-lenis-prevent className="flex max-h-72 flex-col gap-2 overflow-y-auto">
                  {(notifications.data ?? []).slice(0, 10).map((item) => (
                    <li key={item.id} className={`rounded-xl p-3 text-body-sm ${item.dibaca ? 'bg-surface-container-low/50' : 'bg-primary-fixed/30'}`}>
                      <p className="text-on-surface">{item.pesan}</p>
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-on-surface-variant">
                        <span>{formatDateTime(item.waktu)}</span>
                        <span className="flex gap-3">
                          {item.orderId && (
                            <button type="button" onClick={() => selectOrder(item.orderId as number)} className="text-label-sm text-primary hover:underline">
                              Lihat
                            </button>
                          )}
                          {!item.dibaca && (
                            <button type="button" onClick={() => markRead(item.id)} className="text-label-sm text-secondary hover:underline">
                              Tandai Dibaca
                            </button>
                          )}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className={CARD} aria-labelledby="daftar-heading">
              <h3 id="daftar-heading" className="mb-3 text-headline-sm text-on-surface">
                Pesanan Saya
              </h3>
              {visibleOrders.length === 0 ? (
                <p className="text-body-sm text-on-surface-variant">Tidak ada pesanan di tab ini.</p>
              ) : (
                <div data-lenis-prevent className="flex max-h-[28rem] flex-col gap-2 overflow-y-auto pr-1">
                  {visibleOrders.map((item) => (
                    <OrderListCard key={item.id} order={item} active={item.id === selectedId} onSelect={() => selectOrder(item.id)} />
                  ))}
                </div>
              )}
              {order && tab !== 'semua' && tabOf(order.status) !== tab && (
                <p className="mt-2 text-body-sm text-on-surface-variant">Pesanan yang sedang dibuka ada di tab lain.</p>
              )}
            </section>
          </aside>
        </div>
      </div>
    </div>
  )
}
