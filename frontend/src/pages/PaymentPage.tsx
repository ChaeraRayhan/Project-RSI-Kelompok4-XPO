import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { BusyLabel, FormFeedback } from '../components/FormFeedback'
import { FailedUploadsNotice } from '../components/FailedUploadsNotice'
import { Icon } from '../components/Icon'
import { LoadingPanel } from '../components/LoadingPanel'
import { OrderInfoCard } from '../components/OrderInfoCard'
import { OrderSteps } from '../components/OrderSteps'
import { PageHero } from '../components/PageHero'
import { useApiData } from '../hooks/useApiData'
import { useFailedUploads } from '../hooks/useFailedUploads'
import { orderApi, paymentApi } from '../lib/api'
import { toApiError } from '../lib/errors'
import { formatDateTime, formatRupiah } from '../lib/format'
import { ROUTES } from '../lib/navigation'
import { loadOrderOrLatestUnpaid, orderIdFromSearch } from '../lib/orders'
import {
  MAX_PRINT_FILE_MB,
  PAYMENT_STATUS_LABELS,
  PRINT_FILE_ACCEPT,
  UPLOADABLE_ORDER_STATUSES,
  formatFileSize,
  validatePrintFile,
} from '../lib/printing'
import { PAYMENT_ACCOUNTS } from '../lib/site'
import type { PaymentMethod } from '../types/order'

/*
 * Pembayaran (SCR-11, langkah 4, customer & super_admin). TERSAMBUNG KE BACKEND.
 *   GET /orders/{id} → total, status, dan pembayaran terakhir (null / menunggu / terverifikasi / ditolak).
 *     Tanpa ?order= → pesanan terbaru yang masih menunggu_pembayaran.
 *   Kirim Bukti → POST /orders/{id}/payment (multipart: bukti_pembayaran + metode QRIS|transfer).
 *     Bukti yang masih "menunggu" boleh diganti (backend menimpa bukti lama).
 *     415 ERR-PAY-01 format, 413 ERR-PAY-02 ukuran, 422 ERR-PAY-03 kosong, 503 ERR-PAY-04 penyimpanan, 409 ERR-PAY-05 status.
 *   Lihat Bukti → GET /payments/{id}/proof (URL bertanda tangan 300 detik).
 * Catatan: backend tidak punya batas waktu bayar, jadi tidak ada hitung mundur; nama pemilik rekening &
 * tanggal transfer dari desain tidak dikirim karena body backend hanya menerima metode (+ jumlahBayar).
 */

const CARD = 'rounded-2xl bg-surface-container-lowest p-5 shadow-sm sm:p-6'

const METHODS: { value: PaymentMethod; label: string; description: string; icon: string }[] = [
  { value: 'QRIS', label: 'QRIS', description: 'Pindai dengan e-wallet atau m-banking apa pun', icon: 'qr_code_2' },
  { value: 'transfer', label: 'Transfer Bank', description: 'Transfer ke rekening BCA atau BRI', icon: 'account_balance' },
]

/** Pola QR hiasan (bukan QR sungguhan) supaya tampilan sesuai desain sampai QRIS asli tersedia. */
function QrPlaceholder() {
  const size = 21
  const cells: { x: number; y: number }[] = []
  let seed = 7
  const isFinder = (x: number, y: number) =>
    (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7)
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      seed = (seed * 9301 + 49297) % 233280
      if (!isFinder(x, y) && seed / 233280 > 0.52) cells.push({ x, y })
    }
  }
  const finder = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width={7} height={7} rx={1.2} className="fill-on-surface" />
      <rect x={x + 1} y={y + 1} width={5} height={5} rx={0.8} className="fill-surface-container-lowest" />
      <rect x={x + 2} y={y + 2} width={3} height={3} rx={0.5} className="fill-on-surface" />
    </g>
  )
  return (
    <svg viewBox={`-1 -1 ${size + 2} ${size + 2}`} role="img" aria-label="Contoh kode QRIS" className="h-48 w-48">
      <rect x={-1} y={-1} width={size + 2} height={size + 2} className="fill-surface-container-lowest" />
      {cells.map((cell) => (
        <rect key={`${cell.x}-${cell.y}`} x={cell.x} y={cell.y} width={1} height={1} className="fill-on-surface" />
      ))}
      {finder(0, 0)}
      {finder(size - 7, 0)}
      {finder(0, size - 7)}
    </svg>
  )
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false)
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value.replace(/\s/g, ''))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }
  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`Salin ${label}`}
      className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-primary-container/40 px-3 text-label-sm text-primary transition-colors hover:bg-primary-fixed/30"
    >
      <Icon name={copied ? 'check' : 'content_copy'} className="text-[16px]" />
      {copied ? 'Tersalin' : 'Salin'}
    </button>
  )
}

export function PaymentPage() {
  const location = useLocation()
  const params = new URLSearchParams(location.search)
  const orderId = orderIdFromSearch(location.search)
  const failedUploads = Number(params.get('gagal')) || 0
  const order = useApiData(() => loadOrderOrLatestUnpaid(orderId), [orderId])
  const failed = useFailedUploads(order.data?.id ?? null)

  const [metode, setMetode] = useState<PaymentMethod>('QRIS')
  const [proof, setProof] = useState<File | null>(null)
  const [proofPreview, setProofPreview] = useState<string | null>(null)
  const [proofError, setProofError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isReplacing, setIsReplacing] = useState(false)
  const [isOpeningProof, setIsOpeningProof] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Metode awal mengikuti bukti terakhir (bila ada).
  const lastMethod = order.data?.pembayaran?.metode
  useEffect(() => {
    if (lastMethod) setMetode(lastMethod)
  }, [lastMethod])

  useEffect(() => {
    return () => {
      if (proofPreview) URL.revokeObjectURL(proofPreview)
    }
  }, [proofPreview])

  function chooseFile(file: File | undefined) {
    setFormError(null)
    setSuccess(null)
    if (!file) return
    const error = validatePrintFile(file)
    if (error) {
      setProofError(error)
      return
    }
    setProofError(null)
    setProof(file)
    setProofPreview(URL.createObjectURL(file))
  }

  function clearFile() {
    setProof(null)
    setProofPreview(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!order.data || isSubmitting) return
    if (!proof) {
      setProofError('Unggah bukti pembayaran terlebih dahulu.')
      inputRef.current?.focus()
      return
    }
    setIsSubmitting(true)
    setFormError(null)
    try {
      await orderApi.pay(order.data.id, metode, proof)
      clearFile()
      setIsReplacing(false)
      setSuccess('Bukti pembayaran terkirim, menunggu verifikasi admin. Anda akan mendapat notifikasi setelah diperiksa.')
      order.reload()
    } catch (error) {
      const apiError = toApiError(error)
      if (['ERR-PAY-01', 'ERR-PAY-02', 'ERR-PAY-03'].includes(apiError.code)) setProofError(apiError.message)
      else setFormError(apiError.message)
      if (apiError.code === 'ERR-PAY-05') order.reload()
    } finally {
      setIsSubmitting(false)
    }
  }

  async function openProof(paymentId: number) {
    // Buka tab dulu (supaya tidak diblokir browser), lalu isi URL bertanda tangan.
    const tab = window.open('', '_blank')
    setIsOpeningProof(true)
    try {
      const url = await paymentApi.proofUrl(paymentId)
      if (tab) tab.location.href = url
      else window.location.href = url
    } catch (error) {
      tab?.close()
      setFormError(toApiError(error).message)
    } finally {
      setIsOpeningProof(false)
    }
  }

  const hero = (
    <PageHero
      crumb="Pembayaran & Pengiriman"
      title="Selesaikan Pembayaran Anda"
      description="Bayar lewat QRIS atau transfer bank, lalu unggah bukti pembayaran agar pesanan segera diproses."
    />
  )

  if (order.isLoading && !order.data) {
    return (
      <div className="flex w-full flex-col">
        {hero}
        <LoadingPanel label="Memuat pesanan…" />
      </div>
    )
  }

  if (order.error || !order.data) {
    return (
      <div className="flex w-full flex-col">
        {hero}
        <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-4 px-margin-mobile py-16 text-center sm:px-margin">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-container-high text-primary">
            <Icon name={order.error ? 'error' : 'receipt_long'} className="text-[32px]" />
          </span>
          <h2 className="text-headline-md text-on-surface">
            {order.error ? 'Pesanan Tidak Dapat Dimuat' : 'Tidak Ada Pesanan yang Perlu Dibayar'}
          </h2>
          <p className="max-w-md text-body-md text-on-surface-variant">
            {order.error ?? 'Semua pesanan Anda sudah dibayar atau belum ada pesanan baru.'}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {order.error && (
              <button
                type="button"
                onClick={order.reload}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-label-lg text-on-primary hover:bg-primary-container"
              >
                <Icon name="refresh" className="text-[18px]" />
                Coba Lagi
              </button>
            )}
            <Link
              to={ROUTES.orderStatus}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-primary px-5 text-label-lg text-primary hover:bg-primary-fixed/30"
            >
              Lihat Status Pesanan
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const detail = order.data
  const payment = detail.pembayaran ?? null
  const isUnpaid = detail.status === 'menunggu_pembayaran'
  const isWaiting = isUnpaid && payment?.status === 'menunggu'
  const isRejected = isUnpaid && payment?.status === 'ditolak'
  // Form tampil bila belum ada bukti, bukti ditolak, atau pengguna memilih mengganti bukti yang menunggu.
  const showForm = isUnpaid && (!payment || isRejected || isReplacing)
  const statusUrl = `${ROUTES.orderStatus}?order=${detail.id}`

  return (
    <div className="flex w-full flex-col">
      {hero}

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-margin-mobile pt-8 sm:px-margin">
        <OrderSteps current={2} sub="pembayaran" />

        {UPLOADABLE_ORDER_STATUSES.includes(detail.status) && (
          <FailedUploadsNotice orderId={detail.id} items={failed.items} fallbackCount={failed.isReady && !failed.isStored ? failedUploads : 0} />
        )}

        <div className="flex flex-col items-start gap-gutter lg:flex-row">
          <div className="flex w-full min-w-0 flex-1 flex-col gap-gutter">
            <section className={`${CARD} flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center`}>
              <div className="flex flex-col gap-1">
                <span className="text-label-md text-on-surface-variant">Total yang harus dibayar</span>
                <span className="text-display-hero-mobile font-extrabold text-primary">{formatRupiah(detail.totalHarga)}</span>
                <span className="text-body-sm text-on-surface-variant">
                  Nomor pesanan <strong className="text-on-surface">{detail.nomorPesanan}</strong>
                </span>
              </div>
              <CopyButton value={String(detail.totalHarga)} label="total pembayaran" />
            </section>

            {!isUnpaid ? (
              <section className={`${CARD} flex flex-col items-center gap-3 text-center`}>
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary-container/30 text-secondary">
                  <Icon name={detail.status === 'dibatalkan' ? 'cancel' : 'verified'} className="text-[30px]" />
                </span>
                <h2 className="text-headline-md text-on-surface">
                  {detail.status === 'dibatalkan' ? 'Pesanan Sudah Dibatalkan' : 'Pembayaran Sudah Diterima'}
                </h2>
                <p className="max-w-md text-body-md text-on-surface-variant">
                  {detail.status === 'dibatalkan'
                    ? 'Pesanan ini tidak perlu dibayar lagi.'
                    : 'Terima kasih! Pembayaran Anda sudah diverifikasi dan pesanan sedang diproses.'}
                </p>
                <Link
                  to={statusUrl}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 text-label-lg text-on-primary hover:bg-primary-container"
                >
                  <Icon name="local_shipping" className="text-[18px]" />
                  Lihat Status Pesanan
                </Link>
              </section>
            ) : (
              <>
                {payment && (
                  <section
                    className={`${CARD} flex flex-col gap-3 border-l-4 ${isRejected ? 'border-error' : 'border-secondary'}`}
                    aria-live="polite"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Icon
                        name={isRejected ? 'report' : 'hourglass_top'}
                        className={`text-[22px] ${isRejected ? 'text-error' : 'text-secondary'}`}
                      />
                      <h2 className="text-headline-sm text-on-surface">
                        {isRejected ? 'Bukti Pembayaran Ditolak' : 'Bukti Pembayaran Sedang Diperiksa'}
                      </h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-label-sm font-semibold ${
                          isRejected ? 'bg-error-container/40 text-error' : 'bg-secondary-container/30 text-secondary'
                        }`}
                      >
                        {PAYMENT_STATUS_LABELS[payment.status]}
                      </span>
                    </div>
                    <p className="text-body-sm text-on-surface-variant">
                      Dikirim {formatDateTime(payment.createdAt)} lewat {payment.metode === 'QRIS' ? 'QRIS' : 'transfer bank'}.
                      {isRejected
                        ? ' Silakan periksa kembali pembayaran Anda lalu unggah bukti yang benar.'
                        : ' Admin akan memverifikasi bukti Anda. Anda akan mendapat notifikasi setelah diperiksa.'}
                    </p>
                    {isRejected && payment.catatan && (
                      <p className="rounded-xl bg-error-container/30 p-3 text-body-sm text-error">
                        <strong>Alasan dari admin:</strong> {payment.catatan}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openProof(payment.id)}
                        disabled={isOpeningProof}
                        className="inline-flex h-10 items-center gap-2 rounded-lg border border-outline-variant px-4 text-label-md text-on-surface hover:bg-surface-container-low disabled:opacity-60"
                      >
                        <Icon name="image" className="text-[18px]" />
                        {isOpeningProof ? 'Membuka…' : 'Lihat Bukti Terkirim'}
                      </button>
                      {isWaiting && !isReplacing && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsReplacing(true)
                            setSuccess(null)
                          }}
                          className="inline-flex h-10 items-center gap-2 rounded-lg border border-primary-container/40 px-4 text-label-md text-primary hover:bg-primary-fixed/30"
                        >
                          <Icon name="swap_horiz" className="text-[18px]" />
                          Ganti Bukti Pembayaran
                        </button>
                      )}
                    </div>
                  </section>
                )}

                <FormFeedback success={success} />

                {showForm && (
                  <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-gutter">
                    <section aria-labelledby="metode-bayar-heading" className={CARD}>
                      <fieldset className="flex flex-col gap-3">
                        <legend id="metode-bayar-heading" className="mb-3 text-headline-sm text-on-surface">
                          Pilih Metode Pembayaran
                        </legend>
                        <div className="grid gap-3 sm:grid-cols-2">
                          {METHODS.map((method) => {
                            const isActive = metode === method.value
                            return (
                              <label
                                key={method.value}
                                className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-all ${
                                  isActive ? 'border-primary bg-primary-fixed/30' : 'border-surface-container-high hover:border-primary-fixed'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name="metode"
                                  value={method.value}
                                  checked={isActive}
                                  onChange={() => setMetode(method.value)}
                                  className="sr-only"
                                />
                                <span
                                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                                    isActive ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-primary'
                                  }`}
                                >
                                  <Icon name={method.icon} className="text-[22px]" />
                                </span>
                                <span className="min-w-0">
                                  <span className="block text-label-md text-on-surface">{method.label}</span>
                                  <span className="block text-body-sm text-on-surface-variant">{method.description}</span>
                                </span>
                              </label>
                            )
                          })}
                        </div>
                      </fieldset>

                      <div className="mt-5 rounded-2xl bg-surface-container-low/60 p-4 sm:p-5">
                        {metode === 'QRIS' ? (
                          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                            <div className="rounded-2xl bg-surface-container-lowest p-3 shadow-sm">
                              <QrPlaceholder />
                            </div>
                            <div className="flex flex-col gap-2 text-body-sm text-on-surface-variant">
                              <p className="text-label-lg text-on-surface">{PAYMENT_ACCOUNTS.qris.merchant}</p>
                              <p>NMID: {PAYMENT_ACCOUNTS.qris.nmid}</p>
                              <ol className="mt-1 flex list-decimal flex-col gap-1 pl-5">
                                <li>Buka aplikasi e-wallet atau m-banking Anda.</li>
                                <li>Pindai kode QRIS di samping.</li>
                                <li>
                                  Masukkan nominal tepat <strong className="text-on-surface">{formatRupiah(detail.totalHarga)}</strong>.
                                </li>
                                <li>Simpan tangkapan layar bukti pembayaran, lalu unggah di bawah.</li>
                              </ol>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col gap-3">
                            {PAYMENT_ACCOUNTS.transfer.map((account) => (
                              <div
                                key={account.bank}
                                className="flex flex-wrap items-center gap-3 rounded-xl bg-surface-container-lowest p-3 shadow-sm"
                              >
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-fixed/40 text-primary">
                                  <Icon name="account_balance" className="text-[22px]" />
                                </span>
                                <div className="min-w-0 flex-1">
                                  <p className="text-label-sm text-on-surface-variant">{account.bank}</p>
                                  <p className="text-headline-sm tracking-wide text-on-surface">{account.number}</p>
                                  <p className="text-body-sm text-on-surface-variant">a.n. {account.holder}</p>
                                </div>
                                <CopyButton value={account.number} label={`nomor rekening ${account.bank}`} />
                              </div>
                            ))}
                            <p className="text-body-sm text-on-surface-variant">
                              Transfer tepat <strong className="text-on-surface">{formatRupiah(detail.totalHarga)}</strong> ke salah satu rekening di atas, lalu unggah bukti transfer.
                            </p>
                          </div>
                        )}
                      </div>
                    </section>

                    <section aria-labelledby="bukti-heading" className={CARD}>
                      <h2 id="bukti-heading" className="mb-1 text-headline-sm text-on-surface">
                        Unggah Bukti Pembayaran
                      </h2>
                      <p className="mb-4 text-body-sm text-on-surface-variant">
                        Format JPG, JPEG, atau PNG, maksimal {MAX_PRINT_FILE_MB} MB. Pastikan nominal dan waktu transaksi terlihat jelas.
                      </p>

                      <input
                        ref={inputRef}
                        id="bukti-pembayaran"
                        type="file"
                        accept={PRINT_FILE_ACCEPT}
                        className="sr-only"
                        aria-invalid={proofError ? true : undefined}
                        aria-describedby={proofError ? 'bukti-error' : undefined}
                        onChange={(event) => chooseFile(event.target.files?.[0])}
                      />
                      {proof && proofPreview ? (
                        <div className="flex items-center gap-3 rounded-xl border border-surface-container-high p-3">
                          <img src={proofPreview} alt="Pratinjau bukti pembayaran" className="h-20 w-20 shrink-0 rounded-lg object-cover" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-label-md text-on-surface" title={proof.name}>
                              {proof.name}
                            </p>
                            <p className="text-body-sm text-on-surface-variant">{formatFileSize(proof.size)}</p>
                          </div>
                          <button
                            type="button"
                            onClick={clearFile}
                            disabled={isSubmitting}
                            aria-label="Hapus bukti yang dipilih"
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-on-surface-variant hover:bg-error-container/40 hover:text-error"
                          >
                            <Icon name="delete" className="text-[20px]" />
                          </button>
                        </div>
                      ) : (
                        <label
                          htmlFor="bukti-pembayaran"
                          onDragOver={(event) => event.preventDefault()}
                          onDrop={(event) => {
                            event.preventDefault()
                            chooseFile(event.dataTransfer.files[0])
                          }}
                          className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-5 py-8 text-center transition-colors hover:bg-primary-fixed/20 ${
                            proofError ? 'border-error' : 'border-primary-container/40 bg-surface-container-low/60'
                          }`}
                        >
                          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-container-lowest text-primary shadow-sm">
                            <Icon name="upload_file" className="text-[26px]" />
                          </span>
                          <span className="text-label-lg text-on-surface">Pilih atau Tarik Bukti Pembayaran</span>
                          <span className="text-body-sm text-on-surface-variant">Tangkapan layar atau foto struk transfer</span>
                        </label>
                      )}
                      {proofError && (
                        <p id="bukti-error" role="alert" className="mt-2 text-body-sm text-error">
                          {proofError}
                        </p>
                      )}

                      <div className="mt-5 flex flex-col gap-3">
                        <FormFeedback error={formError} />
                        <div className="flex flex-col gap-3 sm:flex-row">
                          <button
                            type="submit"
                            disabled={isSubmitting}
                            aria-busy={isSubmitting}
                            className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-label-lg text-on-primary shadow-lg shadow-primary/20 transition-colors hover:bg-primary-container disabled:cursor-wait disabled:opacity-70"
                          >
                            <BusyLabel busy={isSubmitting} idle="Kirim Bukti Pembayaran" busyText="Mengunggah bukti…" />
                          </button>
                          {isReplacing && (
                            <button
                              type="button"
                              onClick={() => {
                                setIsReplacing(false)
                                clearFile()
                                setProofError(null)
                              }}
                              disabled={isSubmitting}
                              className="inline-flex h-12 items-center justify-center rounded-xl border border-outline-variant px-6 text-label-lg text-on-surface hover:bg-surface-container-low"
                            >
                              Batal Ganti
                            </button>
                          )}
                        </div>
                      </div>
                    </section>
                  </form>
                )}
                {!showForm && <FormFeedback error={formError} />}
              </>
            )}
          </div>

          <OrderInfoCard order={detail}>
            <div className="flex flex-col gap-2 border-t border-surface-container-high pt-3">
              <Link
                to={statusUrl}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-label-md text-on-surface-variant hover:text-primary"
              >
                Lihat Status Pesanan
              </Link>
            </div>
          </OrderInfoCard>
        </div>
      </div>
    </div>
  )
}
