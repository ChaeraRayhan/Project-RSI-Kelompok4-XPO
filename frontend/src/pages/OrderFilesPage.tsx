import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { PageHero } from '../components/PageHero'
import { PrintDropzone } from '../components/PrintDropzone'
import { PrintFileCard } from '../components/PrintFileCard'
import { PrintOrderSummary } from '../components/PrintOrderSummary'
import type { ItemFileStats } from '../components/PrintOrderSummary'
import { useAuth } from '../context/AuthContext'
import { LoadingPanel } from '../components/LoadingPanel'
import { useApiData } from '../hooks/useApiData'
import { useFailedUploads } from '../hooks/useFailedUploads'
import { orderApi } from '../lib/api'
import { toApiError } from '../lib/errors'
import { formatRupiah } from '../lib/format'
import { ROUTES } from '../lib/navigation'
import {
  MAX_FILES_PER_ITEM,
  MAX_PRINT_COPIES,
  MAX_PRINT_FILE_MB,
  MIN_PRINT_COPIES,
  PRINT_SERVICES,
  UPLOADABLE_ORDER_STATUSES,
  clampCopies,
  defaultPrintSpec,
  draftKeyOf,
  formatFileSize,
  printServiceOf,
  sizesForProduct,
  specForProduct,
  suggestPrintService,
  toPrintFilePayload,
  validatePrintFile,
} from '../lib/printing'
import type { DraftPrintFile, PrintSpec } from '../lib/printing'
import { inputClass } from '../lib/styles'
import type { OrderDetail, PrintService } from '../types/order'

/*
 * Unggah Berkas Pesanan (/pesanan/berkas?order=<id>): menambah / mengunggah ulang berkas cetak
 * untuk pesanan yang SUDAH dibuat (mis. bila ada berkas gagal terunggah saat checkout).
 * Alur utama sekarang lewat Percetakan (Keranjang Cetak) → Pemesanan → Pengiriman. TERSAMBUNG KE BACKEND.
 *
 * Syarat file: JPG/JPEG/PNG, maksimal MAX_PRINT_FILE_MB (20 MB) per file, maksimal 20 file per item pesanan.
 *
 *   Pesanan yang dibuka (loadOrder):
 *     ?order=<id>   → GET /api/v1/orders/{id}  (dari halaman Pemesanan / Riwayat Pesanan)
 *     tanpa ?order  → GET /api/v1/orders?status=menunggu_pembayaran&per_page=1 → pesanan terbaru;
 *                     tidak ada → keadaan kosong + tombol ke Katalog / Riwayat Pesanan.
 *   Unggah (handleSubmit), satu request per file, berurutan:
 *     POST /api/v1/orders/{id}/files  multipart: file_foto + orderItemId, jenisLayanan, ukuranCetak,
 *     jenisKertas, jumlahCetak (toPrintFilePayload). Berhasil → keluar dari draf; gagal → pesan di kartu file.
 *     Error: 415 ERR-UFT-01 format, 413 ERR-UFT-02 ukuran, 422 ERR-UFT-03 spesifikasi,
 *            503 ERR-UFT-04 penyimpanan gagal, 409 batas 20 file / status pesanan, 404 pesanan.
 *   Role: customer & super_admin mengunggah; admin hanya melihat (tombol dinonaktifkan).
 *   Langkah berikutnya (Pembayaran, POST /orders/{id}/payment) menunggu halaman Pembayaran.
 */

const CARD = 'rounded-2xl bg-surface-container-lowest p-5 shadow-sm sm:p-6'
const VISIBLE_FILES = 8

const HERO_RULES = [
  { value: 'JPG/PNG', label: 'Format JPG, JPEG, PNG' },
  { value: `${MAX_PRINT_FILE_MB} MB`, label: 'Ukuran Maksimal per File' },
  { value: `${MAX_FILES_PER_ITEM} File`, label: 'Maksimal per Item' },
  { value: 'Privat', label: 'Hanya untuk Pesanan Ini' },
]

interface RejectedFile {
  name: string
  reason: string
}

function initialSpecs(order: OrderDetail): Record<number, PrintSpec> {
  return Object.fromEntries(
    order.items.map((item) => {
      const uploaded = item.files[0]?.jenisLayanan
      return [item.id, specForProduct(defaultPrintSpec(uploaded ?? suggestPrintService(item.namaProduk)), item.namaProduk)]
    }),
  )
}

/** ?order=<id> dari URL (dari halaman Pemesanan), null bila tidak ada. */
function orderIdFromSearch(search: string) {
  const value = Number(new URLSearchParams(search).get('order'))
  return Number.isInteger(value) && value > 0 ? value : null
}

/** Pesanan yang dibuka: ?order=<id>, atau pesanan terbaru yang masih menunggu pembayaran. */
async function loadOrder(orderId: number | null): Promise<OrderDetail | null> {
  if (orderId) return orderApi.get(orderId)
  const latest = await orderApi.list({ status: 'menunggu_pembayaran', per_page: 1 })
  return latest.data[0] ? orderApi.get(latest.data[0].id) : null
}

export function OrderFilesPage() {
  const { user } = useAuth()
  const location = useLocation()
  const orderId = orderIdFromSearch(location.search)
  const orderData = useApiData(() => loadOrder(orderId), [orderId])
  const order = orderData.data
  // Berkas yang gagal terunggah saat pesanan dibuat (disimpan di perangkat oleh halaman Pengiriman).
  const failed = useFailedUploads(order?.id ?? null)
  const [retryResult, setRetryResult] = useState<string | null>(null)

  const [activeItemId, setActiveItemId] = useState<number>(0)
  const [specs, setSpecs] = useState<Record<number, PrintSpec>>({})
  const [isUploading, setIsUploading] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [failures, setFailures] = useState<Record<string, string>>({})
  const [drafts, setDrafts] = useState<Record<number, DraftPrintFile[]>>({})
  const [rejected, setRejected] = useState<RejectedFile[]>([])
  const [showAll, setShowAll] = useState(false)
  const [bulkCopies, setBulkCopies] = useState(1)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState<{ files: number; copies: number } | null>(null)

  // Cabut semua URL pratinjau saat halaman ditinggalkan (mencegah kebocoran memori).
  const draftsRef = useRef(drafts)
  useEffect(() => {
    draftsRef.current = drafts
  }, [drafts])
  useEffect(() => {
    return () => {
      Object.values(draftsRef.current)
        .flat()
        .forEach((draft) => URL.revokeObjectURL(draft.previewUrl))
    }
  }, [])

  // Pesanan dimuat / berganti → item pertama aktif dan spesifikasi awal disiapkan.
  // Spesifikasi yang sudah dipilih user dipertahankan saat pesanan dimuat ulang setelah unggah.
  useEffect(() => {
    if (!order) return
    setActiveItemId((current) => (order.items.some((item) => item.id === current) ? current : (order.items[0]?.id ?? 0)))
    setSpecs((current) => ({ ...initialSpecs(order), ...current }))
  }, [order])

  const statsByItem = useMemo<Record<number, ItemFileStats>>(
    () =>
      Object.fromEntries(
        Object.entries(drafts).map(([itemId, list]) => [
          Number(itemId),
          { draftCount: list.length, draftCopies: list.reduce((sum, draft) => sum + draft.jumlahCetak, 0) },
        ]),
      ),
    [drafts],
  )

  if (orderData.isLoading && !order) return <LoadingPanel label="Memuat pesanan…" />

  if (orderData.error) {
    return (
      <div role="alert" className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 px-margin-mobile py-24 text-center">
        <Icon name="cloud_off" className="text-[48px] text-outline" />
        <p className="text-body-md text-on-surface">{orderData.error}</p>
        <button type="button" onClick={orderData.reload} className="rounded-xl bg-primary px-6 py-3 text-label-lg text-on-primary">
          Coba Lagi
        </button>
      </div>
    )
  }

  if (!order) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 px-margin-mobile py-24 text-center">
        <Icon name="print_disabled" className="text-[48px] text-outline" />
        <h1 className="text-headline-lg text-on-surface">Belum Ada Pesanan untuk Dicetak</h1>
        <p className="text-body-md text-on-surface-variant">
          Pilih produk di Katalog, selesaikan pemesanan, lalu kembali ke sini untuk mengunggah file.
          Pesanan lama bisa dibuka dari Riwayat Pesanan.
        </p>
        <Link to={ROUTES.orderStatus} className="text-label-lg text-primary hover:underline">
          Lihat Status Pesanan
        </Link>
        <Link to={ROUTES.catalog} className="rounded-xl bg-primary px-6 py-3 text-label-lg text-on-primary">
          Buka Katalog
        </Link>
      </div>
    )
  }

  const activeItem = order.items.find((item) => item.id === activeItemId) ?? order.items[0]
  const activeSpec = specForProduct(specs[activeItem.id] ?? defaultPrintSpec(suggestPrintService(activeItem.namaProduk)), activeItem.namaProduk)
  const activeService = printServiceOf(activeSpec.jenisLayanan)
  const activeDrafts = drafts[activeItem.id] ?? []
  // Total lembar semua berkas tidak boleh melebihi jumlah yang dibayar (backend: 409 ERR-UFT-05).
  const uploadedCopies = activeItem.files.reduce((sum, file) => sum + (file.jumlahCetak ?? 1), 0)
  const draftCopies = activeDrafts.reduce((sum, draft) => sum + draft.jumlahCetak, 0)
  const remainingCopies = Math.max(0, activeItem.qty - uploadedCopies - draftCopies)
  const remaining = Math.min(MAX_FILES_PER_ITEM - activeItem.files.length - activeDrafts.length, remainingCopies)
  const visibleDrafts = showAll ? activeDrafts : activeDrafts.slice(0, VISIBLE_FILES)
  const activeBytes = activeDrafts.reduce((sum, draft) => sum + draft.file.size, 0)

  const canUpload = user?.role !== 'admin' && UPLOADABLE_ORDER_STATUSES.includes(order.status)

  function resetFeedback() {
    setSubmitError(null)
    setSubmitted(null)
  }

  function selectItem(itemId: number) {
    setActiveItemId(itemId)
    setShowAll(false)
    setRejected([])
  }

  function changeService(jenisLayanan: PrintService) {
    setSpecs((current) => ({ ...current, [activeItem.id]: defaultPrintSpec(jenisLayanan) }))
    resetFeedback()
  }

  function changeSpec(field: 'ukuranCetak' | 'jenisKertas', value: string) {
    setSpecs((current) => ({ ...current, [activeItem.id]: { ...activeSpec, [field]: value } }))
    resetFeedback()
  }

  function addFiles(files: File[]) {
    if (!canUpload) return
    const existingKeys = new Set(activeDrafts.map((draft) => draft.key))
    let slots = remaining
    const accepted: DraftPrintFile[] = []
    const refused: RejectedFile[] = []

    for (const file of files) {
      const key = draftKeyOf(file)
      const reason =
        validatePrintFile(file) ??
        (existingKeys.has(key) ? 'File yang sama sudah ada di daftar.' : null) ??
        (slots <= 0
          ? remainingCopies <= accepted.length
            ? `Jumlah cetak sudah mencapai ${activeItem.qty} lembar yang dipesan.`
            : `Melewati batas ${MAX_FILES_PER_ITEM} file untuk item ini.`
          : null)
      if (reason) {
        refused.push({ name: file.name, reason })
        continue
      }
      existingKeys.add(key)
      slots -= 1
      accepted.push({ key, file, previewUrl: URL.createObjectURL(file), jumlahCetak: MIN_PRINT_COPIES })
    }

    if (accepted.length > 0) {
      setDrafts((current) => ({ ...current, [activeItem.id]: [...(current[activeItem.id] ?? []), ...accepted] }))
    }
    setRejected(refused)
    resetFeedback()
  }

  function updateActiveDrafts(update: (list: DraftPrintFile[]) => DraftPrintFile[]) {
    setDrafts((current) => ({ ...current, [activeItem.id]: update(current[activeItem.id] ?? []) }))
    resetFeedback()
  }

  function removeFile(key: string) {
    const target = activeDrafts.find((draft) => draft.key === key)
    if (target) URL.revokeObjectURL(target.previewUrl)
    updateActiveDrafts((list) => list.filter((draft) => draft.key !== key))
  }

  function removeAll() {
    activeDrafts.forEach((draft) => URL.revokeObjectURL(draft.previewUrl))
    updateActiveDrafts(() => [])
    setShowAll(false)
  }

  function changeCopies(key: string, copies: number) {
    updateActiveDrafts((list) =>
      list.map((draft) =>
        draft.key === key ? { ...draft, jumlahCetak: Math.min(clampCopies(copies), draft.jumlahCetak + remainingCopies) } : draft,
      ),
    )
  }

  function applyCopiesToAll() {
    const share = Math.floor((activeItem.qty - uploadedCopies) / Math.max(1, activeDrafts.length))
    const copies = Math.max(MIN_PRINT_COPIES, Math.min(clampCopies(bulkCopies), share))
    updateActiveDrafts((list) => list.map((draft) => ({ ...draft, jumlahCetak: copies })))
  }

  /**
   * Unggah semua file draf, satu request per file (POST /orders/{id}/files), berurutan.
   * Berhasil → keluar dari daftar draf. Gagal → tetap di daftar dengan pesan error di kartunya.
   * Setelah selesai, pesanan dimuat ulang agar bagian "Sudah Diunggah" ikut terisi.
   */
  async function handleSubmit() {
    if (!order || isUploading) return
    const jobs = order.items.flatMap((item) =>
      (drafts[item.id] ?? []).map((draft) => ({ item, draft })),
    )
    if (jobs.length === 0) {
      setSubmitted(null)
      setSubmitError('Tambahkan minimal satu file untuk dicetak.')
      return
    }
    setIsUploading(true)
    setSubmitError(null)
    setSubmitted(null)
    setFailures({})
    setProgress({ done: 0, total: jobs.length })

    let uploadedFiles = 0
    let uploadedCopies = 0
    const nextFailures: Record<string, string> = {}
    for (const [index, { item, draft }] of jobs.entries()) {
      const spec = specForProduct(specs[item.id] ?? defaultPrintSpec(suggestPrintService(item.namaProduk)), item.namaProduk)
      try {
        await orderApi.uploadFile(order.id, draft.file, toPrintFilePayload(item.id, spec, draft.jumlahCetak))
        uploadedFiles += 1
        uploadedCopies += draft.jumlahCetak
        URL.revokeObjectURL(draft.previewUrl)
        setDrafts((current) => ({
          ...current,
          [item.id]: (current[item.id] ?? []).filter((row) => row.key !== draft.key),
        }))
      } catch (error) {
        nextFailures[draft.key] = toApiError(error).message
      }
      setProgress({ done: index + 1, total: jobs.length })
    }

    setFailures(nextFailures)
    setIsUploading(false)
    setProgress(null)
    const failedCount = Object.keys(nextFailures).length
    if (uploadedFiles > 0) setSubmitted({ files: uploadedFiles, copies: uploadedCopies })
    if (failedCount > 0) {
      setSubmitError(`${failedCount} file gagal diunggah. Lihat pesan di kartu file, perbaiki, lalu coba lagi.`)
    }
    orderData.reload()
  }

  return (
    <div className="flex w-full flex-col">
      <PageHero
        crumb="Unggah Berkas Pesanan"
        title="Unggah Berkas untuk Pesanan"
        description="Unggah file asli untuk cetak foto, pas foto, atau stiker agar setiap detail terlihat indah di hasil cetak."
        stats={HERO_RULES}
      />

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-margin-mobile pt-8 sm:px-margin">

        {!canUpload && (
          <p role="status" className="flex items-start gap-2 rounded-xl bg-surface-container-high/60 p-4 text-body-sm text-on-surface">
            <Icon name="info" className="mt-0.5 shrink-0 text-[18px] text-primary" />
            {user?.role === 'admin'
              ? 'Akun admin hanya dapat melihat file pesanan. Unggah file dilakukan oleh pelanggan.'
              : 'Pesanan ini sudah diproses sehingga tidak bisa menerima file baru.'}
          </p>
        )}

        {canUpload && failed.items.length > 0 && (
          <section aria-labelledby="gagal-heading" className={`${CARD} border-l-4 border-error`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="gagal-heading" className="flex items-center gap-2 text-headline-sm text-on-surface">
                  <Icon name="cloud_off" className="text-[22px] text-error" />
                  Berkas yang Gagal Terunggah ({failed.items.length})
                </h2>
                <p className="text-body-sm text-on-surface-variant">
                  Berkas ini masih tersimpan di perangkat Anda. Tekan "Coba Unggah Lagi". Bila gagal karena ukuran terlalu besar,
                  hapus berkasnya lalu pilih versi yang lebih kecil di bagian bawah.
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  setRetryResult(null)
                  const succeeded = await failed.retryAll()
                  if (succeeded > 0) {
                    setRetryResult(`${succeeded} berkas berhasil diunggah.`)
                    orderData.reload()
                  }
                }}
                disabled={failed.isRetrying || isUploading}
                aria-busy={failed.isRetrying}
                className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-primary px-5 text-label-lg text-on-primary hover:bg-primary-container disabled:cursor-wait disabled:opacity-70"
              >
                <Icon name="refresh" className="text-[18px]" />
                {failed.progress ? `Mengunggah ${failed.progress.done + 1}/${failed.progress.total}…` : 'Coba Unggah Lagi'}
              </button>
            </div>
            <ul className="mt-4 flex flex-col gap-2">
              {failed.items.map((item) => (
                <li key={item.key} className="flex items-start gap-3 rounded-xl bg-error-container/20 p-3 text-body-sm">
                  <Icon name="image" className="mt-0.5 shrink-0 text-[20px] text-error" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-label-md text-on-surface" title={item.file.name}>
                      {item.file.name}
                    </p>
                    <p className="text-on-surface-variant">
                      {item.productName} • {item.spec.ukuranCetak} • {item.spec.jenisKertas} • {item.jumlahCetak} lembar •{' '}
                      {formatFileSize(item.file.size)}
                    </p>
                    <p className="text-error">{item.message}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => failed.remove(item.key)}
                    disabled={failed.isRetrying}
                    aria-label={`Hapus ${item.file.name} dari daftar gagal`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-on-surface-variant hover:bg-error-container/40 hover:text-error"
                  >
                    <Icon name="delete" className="text-[18px]" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {retryResult && (
          <p role="status" className="flex items-center gap-2 rounded-xl bg-secondary-container/30 p-4 text-body-sm text-on-surface">
            <Icon name="task_alt" className="text-[20px] text-secondary" />
            {retryResult}
          </p>
        )}

        <div className="flex flex-col items-start gap-gutter lg:flex-row">
          <div className="flex w-full min-w-0 flex-1 flex-col gap-gutter">
            {/* 1. Item pesanan */}
            <section aria-labelledby="item-heading" className={CARD}>
              <h2 id="item-heading" className="text-headline-sm text-on-surface">
                Pilih Item yang Akan Dicetak
              </h2>
              <p className="mb-4 text-body-sm text-on-surface-variant">
                File dan spesifikasi diatur per item pesanan {order.nomorPesanan}.
              </p>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {order.items.map((item) => {
                  const isActive = item.id === activeItem.id
                  const count = item.files.length + (drafts[item.id]?.length ?? 0)
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => selectItem(item.id)}
                      className={`flex min-w-0 flex-col gap-1 rounded-xl border p-3 text-left transition-all ${
                        isActive
                          ? 'border-primary bg-primary-fixed/30 shadow-sm'
                          : 'border-surface-container-high bg-surface-container-low/50 hover:border-primary-fixed'
                      }`}
                    >
                      <span className="line-clamp-2 text-label-md text-on-surface">{item.namaProduk}</span>
                      <span className="text-body-sm text-on-surface-variant">
                        {item.qty} × {formatRupiah(item.hargaSatuan)}
                      </span>
                      <span className={`text-label-sm font-semibold ${count > 0 ? 'text-secondary' : 'text-outline'}`}>
                        {count}/{MAX_FILES_PER_ITEM} file
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>

            {/* 2. Spesifikasi cetak */}
            <section aria-labelledby="spec-heading" className={CARD}>
              <h2 id="spec-heading" className="text-headline-sm text-on-surface">
                Spesifikasi Cetak
              </h2>
              <p className="mb-4 text-body-sm text-on-surface-variant">
                Berlaku untuk semua file pada <span className="font-semibold text-on-surface">{activeItem.namaProduk}</span>.
              </p>
              <div role="group" aria-label="Jenis layanan" className="grid gap-3 sm:grid-cols-3">
                {PRINT_SERVICES.map((service) => {
                  const isActive = service.value === activeSpec.jenisLayanan
                  return (
                    <button
                      key={service.value}
                      type="button"
                      aria-pressed={isActive}
                      disabled={!canUpload}
                      onClick={() => changeService(service.value)}
                      className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
                        isActive
                          ? 'border-primary bg-primary-fixed/30'
                          : 'border-surface-container-high bg-surface-container-low/50 hover:border-primary-fixed'
                      }`}
                    >
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                          isActive ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-primary'
                        }`}
                      >
                        <Icon name={service.icon} className="text-[22px]" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-label-md text-on-surface">{service.label}</span>
                        <span className="block text-body-sm text-on-surface-variant">{service.description}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-md text-on-surface">Ukuran Cetak</span>
                  <select
                    value={activeSpec.ukuranCetak}
                    disabled={!canUpload}
                    onChange={(event) => changeSpec('ukuranCetak', event.target.value)}
                    className={`${inputClass(false)} h-11 cursor-pointer px-3`}
                  >
                    {sizesForProduct(activeSpec.jenisLayanan, activeItem.namaProduk).map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-md text-on-surface">
                    {activeSpec.jenisLayanan === 'stiker' ? 'Jenis Bahan' : 'Jenis Kertas'}
                  </span>
                  <select
                    value={activeSpec.jenisKertas}
                    disabled={!canUpload}
                    onChange={(event) => changeSpec('jenisKertas', event.target.value)}
                    className={`${inputClass(false)} h-11 cursor-pointer px-3`}
                  >
                    {activeService.papers.map((paper) => (
                      <option key={paper} value={paper}>
                        {paper}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </section>

            {/* 3. Unggah */}
            <PrintDropzone onFiles={addFiles} remaining={remaining} disabled={!canUpload || isUploading} />

            {rejected.length > 0 && (
              <div role="alert" className="flex flex-col gap-2 rounded-xl bg-error-container/40 p-4 text-body-sm text-error">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 font-semibold">
                    <Icon name="error" className="text-[18px]" />
                    {rejected.length} file tidak ditambahkan
                  </span>
                  <button
                    type="button"
                    onClick={() => setRejected([])}
                    aria-label="Tutup pesan file ditolak"
                    className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-error-container/60"
                  >
                    <Icon name="close" className="text-[16px]" />
                  </button>
                </div>
                <ul className="flex flex-col gap-1 pl-7">
                  {rejected.map((file) => (
                    <li key={`${file.name}-${file.reason}`} className="break-all">
                      <span className="font-semibold">{file.name}</span>: {file.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 4. Daftar file */}
            <section aria-labelledby="files-heading" className={CARD}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 id="files-heading" className="text-headline-sm text-on-surface">
                    File Anda ({activeDrafts.length})
                  </h2>
                  <p className="text-body-sm text-on-surface-variant">
                    {activeDrafts.length > 0
                      ? `${activeDrafts.length} file dipilih • Total ${formatFileSize(activeBytes)}`
                      : 'Belum ada file baru untuk item ini.'}
                  </p>
                  <p className="text-body-sm text-on-surface-variant">
                    Jatah cetak: {uploadedCopies + draftCopies} dari {activeItem.qty} lembar yang dipesan.
                  </p>
                </div>
                {activeDrafts.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-secondary-container/30 px-3 py-1 text-label-sm font-semibold text-secondary">
                    <Icon name="check" className="text-[14px]" />
                    Semua file siap diunggah
                  </span>
                )}
              </div>

              {activeItem.files.length > 0 && (
                <div className="mt-4 flex flex-col gap-2">
                  <h3 className="text-label-md text-on-surface-variant">Sudah Diunggah</h3>
                  <ul className="flex flex-col gap-2">
                    {activeItem.files.map((file) => (
                      <li
                        key={file.id}
                        className="flex items-center gap-3 rounded-xl bg-surface-container-low/60 px-3 py-2 text-body-sm"
                      >
                        <Icon name="cloud_done" className="shrink-0 text-[20px] text-secondary" />
                        <span className="min-w-0 flex-1 truncate text-on-surface">{file.namaAsli}</span>
                        <span className="shrink-0 text-outline">
                          {printServiceOf(file.jenisLayanan).label} • {formatFileSize(file.ukuranByte)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {activeDrafts.length > 0 && (
                <>
                  <div className="mt-4 flex flex-wrap items-center gap-3 border-y border-surface-container-high py-3">
                    <label htmlFor="bulk-copies" className="text-label-md text-on-surface-variant">
                      Jumlah per file
                    </label>
                    <div className="w-24">
                    <input
                      id="bulk-copies"
                      type="number"
                      inputMode="numeric"
                      min={MIN_PRINT_COPIES}
                      max={MAX_PRINT_COPIES}
                      value={bulkCopies}
                      onChange={(event) => setBulkCopies(clampCopies(Number(event.target.value)))}
                      className={`${inputClass(false)} h-10 px-3`}
                    />
                    </div>
                    <button
                      type="button"
                      onClick={applyCopiesToAll}
                      className="h-10 rounded-lg border border-surface-container-high px-4 text-label-md text-on-surface transition-colors hover:border-primary hover:text-primary"
                    >
                      Terapkan ke Semua
                    </button>
                    <button
                      type="button"
                      onClick={removeAll}
                      className="ml-auto inline-flex h-10 items-center gap-1 rounded-lg px-3 text-label-md text-error transition-colors hover:bg-error-container/40"
                    >
                      <Icon name="delete_sweep" className="text-[18px]" />
                      Hapus Semua
                    </button>
                  </div>
                  <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
                    {visibleDrafts.map((draft) => (
                      <PrintFileCard
                        key={draft.key}
                        draft={draft}
                        onChangeCopies={changeCopies}
                        onRemove={removeFile}
                        error={failures[draft.key]}
                        disabled={isUploading}
                      />
                    ))}
                  </ul>
                  {activeDrafts.length > VISIBLE_FILES && (
                    <button
                      type="button"
                      onClick={() => setShowAll((value) => !value)}
                      className="mt-3 inline-flex items-center gap-1 text-label-md text-primary hover:underline"
                    >
                      {showAll ? 'Tampilkan Lebih Sedikit' : `Tampilkan Semua (${activeDrafts.length})`}
                      <Icon name={showAll ? 'expand_less' : 'expand_more'} className="text-[18px]" />
                    </button>
                  )}
                </>
              )}
            </section>

            {/* 5. Keamanan file */}
            <div className="flex items-start gap-3 rounded-2xl bg-surface-container-low p-5">
              <Icon name="verified_user" className="mt-0.5 shrink-0 text-[22px] text-primary" />
              <div>
                <p className="text-label-lg text-primary">File Anda Aman Bersama Kami</p>
                <p className="text-body-sm text-on-surface-variant">
                  File disimpan privat dan hanya digunakan untuk pesanan ini. Pastikan Anda memiliki hak penggunaan
                  atas foto atau desain yang diunggah.
                </p>
              </div>
            </div>
          </div>

          <PrintOrderSummary
            order={order}
            statsByItem={statsByItem}
            canSubmit={canUpload && !isUploading}
            onSubmit={handleSubmit}
            submitError={submitError}
            submitted={submitted}
            progress={progress}
          />
        </div>
      </div>
    </div>
  )
}
