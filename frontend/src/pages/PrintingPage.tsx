import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { FormFeedback } from '../components/FormFeedback'
import { Icon } from '../components/Icon'
import { PageHero } from '../components/PageHero'
import { LoadingPanel } from '../components/LoadingPanel'
import { OrderSteps } from '../components/OrderSteps'
import { PrintCartPanel } from '../components/PrintCartPanel'
import { PrintDropzone } from '../components/PrintDropzone'
import { PrintFileCard } from '../components/PrintFileCard'
import { useAuth } from '../context/AuthContext'
import { usePrintCart } from '../context/PrintCartContext'
import { OperatingHoursNotice } from '../components/OperatingHoursNotice'
import { isOrderingClosedFor } from '../lib/operatingHours'
import { useApiData } from '../hooks/useApiData'
import { catalogApi } from '../lib/api'
import { formatRupiah } from '../lib/format'
import { ROUTES } from '../lib/navigation'
import { toPrintProduct, usageForProduct } from '../lib/printCart'
import {
  MAX_FILES_PER_ITEM,
  MAX_PRINT_COPIES,
  MAX_PRINT_FILE_MB,
  MIN_PRINT_COPIES,
  PRINT_SERVICES,
  clampCopies,
  defaultPrintSpec,
  draftKeyOf,
  formatFileSize,
  printServiceForProduct,
  printServiceOf,
  sizesForProduct,
  specForProduct,
  validatePrintFile,
} from '../lib/printing'
import type { DraftPrintFile, PrintSpec } from '../lib/printing'
import { inputClass } from '../lib/styles'
import type { PrintService } from '../types/order'

/*
 * Percetakan (langkah 2 "Unggah Foto", customer & super_admin). TERSAMBUNG KE BACKEND.
 * Terpisah dari Katalog: punya Keranjang Cetak sendiri di kanan. Keranjang Katalog + Keranjang Cetak
 * dihimpun di halaman Pemesanan.
 *
 *   GET /categories + GET /products?per_page=100 → produk cetak (stiker, pas foto, cetak/print) beserta harga per lembar & stok.
 *   Berkas (JPG/JPEG/PNG ≤ 20 MB, maks 20 berkas per produk) + spesifikasi disimpan di Keranjang Cetak (IndexedDB).
 *   Backend baru menerima berkas setelah pesanan dibuat, jadi unggah ke server terjadi di halaman Pengiriman:
 *     POST /cart { productId, qty = total lembar } → POST /orders → POST /orders/{id}/files per berkas.
 */

const CARD = 'rounded-2xl bg-surface-container-lowest p-5 shadow-sm sm:p-6'
const VISIBLE_FILES = 8

const HERO_RULES = [
  { value: 'JPG/PNG', label: 'Format JPG, JPEG, PNG' },
  { value: `${MAX_PRINT_FILE_MB} MB`, label: 'Ukuran Maksimal per Berkas' },
  { value: `${MAX_FILES_PER_ITEM}`, label: 'Berkas per Produk' },
  { value: 'Privat', label: 'Hanya untuk Pesanan Anda' },
]

interface RejectedFile {
  name: string
  reason: string
}

export function PrintingPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const location = useLocation()
  const printCart = usePrintCart()
  const categoriesData = useApiData(() => catalogApi.categories(), [])
  const productsData = useApiData(() => catalogApi.products({ per_page: 100 }), [])

  const [service, setService] = useState<PrintService>('cetak_foto_besar')
  const [productId, setProductId] = useState<number | null>(null)
  const [spec, setSpec] = useState<PrintSpec>(defaultPrintSpec('cetak_foto_besar'))
  const [drafts, setDrafts] = useState<DraftPrintFile[]>([])
  const [rejected, setRejected] = useState<RejectedFile[]>([])
  const [bulkCopies, setBulkCopies] = useState(1)
  const [showAll, setShowAll] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [isClosedNoticeOpen, setIsClosedNoticeOpen] = useState(false)

  // Cabut URL pratinjau draf yang belum masuk keranjang saat halaman ditinggalkan.
  const draftsRef = useRef(drafts)
  useEffect(() => {
    draftsRef.current = drafts
  }, [drafts])
  useEffect(() => () => draftsRef.current.forEach((draft) => URL.revokeObjectURL(draft.previewUrl)), [])

  const categoryNames = useMemo(
    () => new Map((categoriesData.data ?? []).map((category) => [category.id, category.nama])),
    [categoriesData.data],
  )

  // Produk cetak untuk layanan yang dipilih (nama produk / kategori → layanan).
  const printProducts = useMemo(
    () =>
      (productsData.data?.data ?? []).filter(
        (product) => printServiceForProduct(product.nama, categoryNames.get(product.categoryId)) === service,
      ),
    [productsData.data, categoryNames, service],
  )
  const selectedProduct = printProducts.find((product) => product.id === productId) ?? null
  // Ukuran mengikuti produk yang dipilih, karena harganya untuk ukuran itu.
  const activeSpec = selectedProduct ? specForProduct(spec, selectedProduct.nama) : spec
  const sizeOptions = selectedProduct ? sizesForProduct(service, selectedProduct.nama) : [activeSpec.ukuranCetak]

  // Dari Katalog (/percetakan?produk=<id>) → layanan & produk itu langsung terpilih, sekali saja.
  const preselected = useRef(false)
  useEffect(() => {
    if (preselected.current || !productsData.data || !categoriesData.data) return
    preselected.current = true
    const wanted = productsData.data.data.find((product) => product.id === Number(new URLSearchParams(location.search).get('produk')))
    const wantedService = wanted ? printServiceForProduct(wanted.nama, categoryNames.get(wanted.categoryId)) : null
    if (!wanted || !wantedService) return
    setService(wantedService)
    setSpec(defaultPrintSpec(wantedService))
    setProductId(wanted.id)
  }, [productsData.data, categoriesData.data, categoryNames, location.search])

  // Layanan berganti / produk selesai dimuat → pilih produk pertama yang masih ada stoknya.
  useEffect(() => {
    if (printProducts.some((product) => product.id === productId)) return
    setProductId(printProducts.find((product) => product.stok > 0)?.id ?? printProducts[0]?.id ?? null)
  }, [printProducts, productId])

  const usage = selectedProduct ? usageForProduct(printCart.jobs, selectedProduct.id) : { copies: 0, files: 0 }
  const remainingFiles = MAX_FILES_PER_ITEM - usage.files - drafts.length
  const remainingStock = selectedProduct ? selectedProduct.stok - usage.copies : 0
  const draftCopies = drafts.reduce((sum, draft) => sum + draft.jumlahCetak, 0)
  const draftBytes = drafts.reduce((sum, draft) => sum + draft.file.size, 0)
  const draftSubtotal = (selectedProduct?.harga ?? 0) * draftCopies
  const serviceOption = printServiceOf(service)
  const visibleDrafts = showAll ? drafts : drafts.slice(0, VISIBLE_FILES)

  function resetFeedback() {
    setFormError(null)
    setSuccess(null)
  }

  function changeService(next: PrintService) {
    setService(next)
    setSpec(defaultPrintSpec(next))
    resetFeedback()
  }

  function addFiles(files: File[]) {
    const existing = new Set(drafts.map((draft) => draft.key))
    let slots = remainingFiles
    const accepted: DraftPrintFile[] = []
    const refused: RejectedFile[] = []
    for (const file of files) {
      const key = draftKeyOf(file)
      const reason =
        validatePrintFile(file) ??
        (existing.has(key) ? 'Berkas yang sama sudah ada di daftar.' : null) ??
        (slots <= 0 ? `Melewati batas ${MAX_FILES_PER_ITEM} berkas untuk produk ini.` : null)
      if (reason) {
        refused.push({ name: file.name, reason })
        continue
      }
      existing.add(key)
      slots -= 1
      accepted.push({ key, file, previewUrl: URL.createObjectURL(file), jumlahCetak: MIN_PRINT_COPIES })
    }
    if (accepted.length > 0) setDrafts((current) => [...current, ...accepted])
    setRejected(refused)
    resetFeedback()
  }

  function removeDraft(key: string) {
    const target = drafts.find((draft) => draft.key === key)
    if (target) URL.revokeObjectURL(target.previewUrl)
    setDrafts((current) => current.filter((draft) => draft.key !== key))
    resetFeedback()
  }

  function removeAllDrafts() {
    drafts.forEach((draft) => URL.revokeObjectURL(draft.previewUrl))
    setDrafts([])
    setShowAll(false)
    resetFeedback()
  }

  function changeCopies(key: string, copies: number) {
    setDrafts((current) => current.map((draft) => (draft.key === key ? { ...draft, jumlahCetak: clampCopies(copies) } : draft)))
    resetFeedback()
  }

  function applyCopiesToAll() {
    const copies = clampCopies(bulkCopies)
    setDrafts((current) => current.map((draft) => ({ ...draft, jumlahCetak: copies })))
    resetFeedback()
  }

  function addToPrintCart() {
    if (!selectedProduct) {
      setFormError('Pilih produk cetak terlebih dahulu.')
      return
    }
    if (drafts.length === 0) {
      setFormError('Unggah minimal satu berkas untuk dicetak.')
      return
    }
    if (draftCopies > remainingStock) {
      setFormError(
        remainingStock > 0
          ? `Stok ${selectedProduct.nama} tinggal ${remainingStock} lembar. Kurangi jumlah cetak.`
          : `Stok ${selectedProduct.nama} sedang habis. Pilih produk lain.`,
      )
      return
    }
    // URL pratinjau berpindah ke keranjang (tidak dicabut di sini).
    printCart.addJob({ product: toPrintProduct(selectedProduct), spec: activeSpec, files: drafts })
    setDrafts([])
    setShowAll(false)
    setRejected([])
    setFormError(null)
    setSuccess(`${drafts.length} berkas (${draftCopies} lembar) masuk Keranjang Cetak.`)
  }

  return (
    <div className="flex w-full flex-col">
      <PageHero
        crumb="Percetakan Foto & Stiker"
        title="Pilih Momen yang Ingin Anda Cetak"
        description="Unggah berkas asli untuk cetak foto, pas foto, atau stiker. Kumpulkan di Keranjang Cetak, lalu lanjut ke Detail Pesanan bersama produk Katalog."
        stats={HERO_RULES}
      />

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-margin-mobile pt-8 sm:px-margin">
        <OrderSteps current={0} entry="foto" />

        <div className="flex flex-col items-start gap-gutter lg:flex-row">
          <div className="flex w-full min-w-0 flex-1 flex-col gap-gutter">
            {/* 1. Layanan */}
            <section aria-labelledby="layanan-heading" className={CARD}>
              <h2 id="layanan-heading" className="mb-4 text-headline-sm text-on-surface">
                1. Pilih Layanan Cetak
              </h2>
              <div role="group" aria-label="Jenis layanan" className="grid gap-3 sm:grid-cols-3">
                {PRINT_SERVICES.map((option) => {
                  const isActive = option.value === service
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => changeService(option.value)}
                      className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                        isActive ? 'border-primary bg-primary-fixed/30' : 'border-surface-container-high bg-surface-container-low/50 hover:border-primary-fixed'
                      }`}
                    >
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                          isActive ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-primary'
                        }`}
                      >
                        <Icon name={option.icon} className="text-[22px]" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-label-md text-on-surface">{option.label}</span>
                        <span className="block text-body-sm text-on-surface-variant">{option.description}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>

            {/* 2. Produk */}
            <section aria-labelledby="produk-heading" className={CARD}>
              <h2 id="produk-heading" className="mb-1 text-headline-sm text-on-surface">
                2. Pilih Produk {serviceOption.label}
              </h2>
              <p className="mb-4 text-body-sm text-on-surface-variant">Harga dihitung per lembar cetak.</p>
              {productsData.error ? (
                <div role="alert" className="flex flex-col items-start gap-2">
                  <p className="text-body-md text-error">{productsData.error}</p>
                  <button type="button" onClick={productsData.reload} className="text-label-md text-primary hover:underline">
                    Coba Lagi
                  </button>
                </div>
              ) : productsData.isLoading ? (
                <LoadingPanel label="Memuat produk cetak…" />
              ) : printProducts.length === 0 ? (
                <p className="rounded-xl bg-surface-container-low/60 p-4 text-body-md text-on-surface-variant">
                  Belum ada produk untuk layanan {serviceOption.label}. Hubungi admin lewat WhatsApp untuk pesanan khusus.
                </p>
              ) : (
                <div role="radiogroup" aria-label="Produk cetak" className="grid gap-3 sm:grid-cols-2">
                  {printProducts.map((product) => {
                    const isActive = product.id === selectedProduct?.id
                    const isEmpty = product.stok <= 0
                    return (
                      <button
                        key={product.id}
                        type="button"
                        role="radio"
                        aria-checked={isActive}
                        disabled={isEmpty}
                        onClick={() => {
                          setProductId(product.id)
                          resetFeedback()
                        }}
                        className={`flex min-w-0 flex-col gap-1 rounded-xl border p-3 text-left transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                          isActive ? 'border-primary bg-primary-fixed/30' : 'border-surface-container-high bg-surface-container-low/50 hover:border-primary-fixed'
                        }`}
                      >
                        <span className="text-label-md text-on-surface">{product.nama}</span>
                        <span className="text-label-md font-bold text-primary">
                          {product.harga !== null ? `${formatRupiah(product.harga)} / lembar` : 'Harga tersedia setelah masuk'}
                        </span>
                        <span className={`text-label-sm ${isEmpty ? 'text-error' : 'text-on-surface-variant'}`}>
                          {isEmpty ? 'Stok habis' : `Stok ${product.stok} lembar`}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
            </section>

            {/* 3. Spesifikasi */}
            <section aria-labelledby="spec-heading" className={CARD}>
              <h2 id="spec-heading" className="mb-4 text-headline-sm text-on-surface">
                3. Spesifikasi Cetak
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-md text-on-surface">Ukuran Cetak</span>
                  <select
                    value={activeSpec.ukuranCetak}
                    onChange={(event) => setSpec((current) => ({ ...current, ukuranCetak: event.target.value }))}
                    className={`${inputClass(false)} h-11 cursor-pointer px-3`}
                  >
                    {sizeOptions.map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                  <span className="text-body-sm text-on-surface-variant">Mengikuti produk. Untuk ukuran lain, pilih produk lain di atas.</span>
                </label>
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-md text-on-surface">{service === 'stiker' ? 'Jenis Bahan' : 'Jenis Kertas'}</span>
                  <select
                    value={spec.jenisKertas}
                    onChange={(event) => setSpec((current) => ({ ...current, jenisKertas: event.target.value }))}
                    className={`${inputClass(false)} h-11 cursor-pointer px-3`}
                  >
                    {serviceOption.papers.map((paper) => (
                      <option key={paper} value={paper}>
                        {paper}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </section>

            {/* 4. Berkas */}
            <PrintDropzone onFiles={addFiles} remaining={remainingFiles} disabled={!selectedProduct} />

            {rejected.length > 0 && (
              <div role="alert" className="flex flex-col gap-2 rounded-xl bg-error-container/40 p-4 text-body-sm text-error">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 font-semibold">
                    <Icon name="error" className="text-[18px]" />
                    {rejected.length} berkas tidak ditambahkan
                  </span>
                  <button
                    type="button"
                    onClick={() => setRejected([])}
                    aria-label="Tutup pesan berkas ditolak"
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

            <section aria-labelledby="files-heading" className={CARD}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 id="files-heading" className="text-headline-sm text-on-surface">
                    4. Berkas Anda ({drafts.length})
                  </h2>
                  <p className="text-body-sm text-on-surface-variant">
                    {drafts.length > 0
                      ? `${drafts.length} berkas • ${draftCopies} lembar • ${formatFileSize(draftBytes)}`
                      : 'Belum ada berkas. Tarik berkas ke kotak di atas atau tekan Tambah File.'}
                  </p>
                </div>
                {drafts.length > 0 && (
                  <span className="text-headline-sm font-extrabold text-primary">{formatRupiah(draftSubtotal)}</span>
                )}
              </div>

              {drafts.length > 0 && (
                <>
                  <div className="mt-4 flex flex-wrap items-center gap-3 border-y border-surface-container-high py-3">
                    <label htmlFor="bulk-copies" className="text-label-md text-on-surface-variant">
                      Jumlah per berkas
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
                      onClick={removeAllDrafts}
                      className="ml-auto inline-flex h-10 items-center gap-1 rounded-lg px-3 text-label-md text-error transition-colors hover:bg-error-container/40"
                    >
                      <Icon name="delete_sweep" className="text-[18px]" />
                      Hapus Semua
                    </button>
                  </div>
                  <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
                    {visibleDrafts.map((draft) => (
                      <PrintFileCard key={draft.key} draft={draft} onChangeCopies={changeCopies} onRemove={removeDraft} />
                    ))}
                  </ul>
                  {drafts.length > VISIBLE_FILES && (
                    <button
                      type="button"
                      onClick={() => setShowAll((value) => !value)}
                      className="mt-3 inline-flex items-center gap-1 text-label-md text-primary hover:underline"
                    >
                      {showAll ? 'Tampilkan Lebih Sedikit' : `Tampilkan Semua (${drafts.length})`}
                      <Icon name={showAll ? 'expand_less' : 'expand_more'} className="text-[18px]" />
                    </button>
                  )}
                </>
              )}

              <div className="mt-5 flex flex-col gap-3">
                <FormFeedback success={success} error={formError} />
                <button
                  type="button"
                  onClick={addToPrintCart}
                  disabled={!printCart.isReady}
                  className="inline-flex h-12 items-center justify-center gap-2 self-start rounded-xl bg-primary px-6 text-label-lg text-on-primary shadow-md transition-colors hover:bg-primary-container disabled:opacity-50"
                >
                  <Icon name="add_shopping_cart" className="text-[20px]" />
                  Tambahkan ke Keranjang Cetak
                </button>
              </div>
            </section>

            <div className="flex items-start gap-3 rounded-2xl bg-surface-container-low p-5">
              <Icon name="verified_user" className="mt-0.5 shrink-0 text-[22px] text-primary" />
              <div>
                <p className="text-label-lg text-primary">Berkas Anda Aman Bersama Kami</p>
                <p className="text-body-sm text-on-surface-variant">
                  Berkas hanya dipakai untuk pesanan Anda. Butuh bingkai atau album? Pilih di{' '}
                  <Link to={ROUTES.catalog} className="font-semibold text-primary hover:underline">
                    Katalog
                  </Link>
                  , semuanya dipesan bersama di halaman Pemesanan.
                </p>
              </div>
            </div>
          </div>

          <PrintCartPanel
            jobs={printCart.jobs}
            total={printCart.total}
            isPersistent={printCart.isPersistent}
            onRemove={printCart.removeJob}
            onCheckout={() => {
              // Di luar jam operasional customer tidak diarahkan ke halaman pesanan.
              if (isOrderingClosedFor(user?.role)) {
                setIsClosedNoticeOpen(true)
                return
              }
              navigate(ROUTES.orders)
            }}
          />
          <OperatingHoursNotice open={isClosedNoticeOpen} onClose={() => setIsClosedNoticeOpen(false)} />
        </div>
      </div>
    </div>
  )
}
