import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { BusyLabel, FormFeedback } from '../components/FormFeedback'
import { Icon } from '../components/Icon'
import { LoadingPanel } from '../components/LoadingPanel'
import { Modal } from '../components/Modal'
import { OrderInfoCard } from '../components/OrderInfoCard'
import { PageHero } from '../components/PageHero'
import { TextField } from '../components/TextField'
import { useApiData } from '../hooks/useApiData'
import { orderApi } from '../lib/api'
import { toApiError } from '../lib/errors'
import { formatRupiah } from '../lib/format'
import { ROUTES } from '../lib/navigation'
import { CANCEL_REASONS, orderIdFromSearch } from '../lib/orders'
import { CANCELLABLE_ORDER_STATUSES, ORDER_STATUS_LABELS } from '../lib/printing'
import { whatsappUrl } from '../lib/site'
import {
  CANCEL_FIELD_ORDER,
  CANCEL_OTHER_LABEL,
  CANCEL_REASON_MAX,
  EMPTY_CANCEL_FORM,
  firstErrorField,
  toCancelReason,
  validateCancelForm,
} from '../lib/validation'
import type { CancelErrors, CancelFormValues } from '../lib/validation'

/*
 * Pembatalan Pesanan (SCR-12, customer & super_admin). TERSAMBUNG KE BACKEND.
 *   GET /orders/{id} → ringkasan + cek apakah masih bisa dibatalkan (menunggu_pembayaran / diterima).
 *   Konfirmasi → PATCH /orders/{id}/cancel { alasan } (3–255 karakter).
 *     Sukses → /pesanan?order=<id>&dibatalkan=1[&refund=1] (perluRefund = sudah lunas, refund manual oleh admin).
 *     409 ERR-BTL-01 sudah diproses, 404 ERR-BTL-02 tidak ditemukan, 422 ERR-BTL-04 alasan tidak valid.
 */

const CARD = 'rounded-2xl bg-surface-container-lowest p-5 shadow-sm sm:p-6'

export function CancelOrderPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const orderId = orderIdFromSearch(location.search)
  const order = useApiData(() => orderApi.get(orderId as number), [orderId], orderId !== null)

  const [values, setValues] = useState<CancelFormValues>(EMPTY_CANCEL_FORM)
  const [errors, setErrors] = useState<CancelErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  function update<K extends keyof CancelFormValues>(field: K, value: CancelFormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setFormError(null)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors = validateCancelForm(values)
    setErrors(nextErrors)
    const first = firstErrorField(CANCEL_FIELD_ORDER, nextErrors)
    if (first) {
      document.getElementById(first === 'alasan' ? 'alasan-0' : 'batal-keterangan')?.focus()
      return
    }
    setIsConfirmOpen(true)
  }

  async function confirmCancel() {
    if (!order.data || isSubmitting) return
    setIsSubmitting(true)
    setFormError(null)
    try {
      const result = await orderApi.cancel(order.data.id, toCancelReason(values))
      navigate(`${ROUTES.orderStatus}?order=${result.id}&dibatalkan=1${result.perluRefund ? '&refund=1' : ''}`, { replace: true })
    } catch (error) {
      const apiError = toApiError(error)
      setIsConfirmOpen(false)
      if (apiError.code === 'ERR-BTL-04') setErrors({ keterangan: apiError.message })
      else setFormError(apiError.message)
      if (apiError.code === 'ERR-BTL-01') order.reload()
      setIsSubmitting(false)
    }
  }

  const hero = (
    <PageHero
      crumb="Pembatalan Pesanan"
      title="Batalkan Pesanan"
      description="Pesanan hanya bisa dibatalkan sebelum mulai dikemas. Beri tahu kami alasannya agar layanan kami makin baik."
    />
  )

  if (orderId === null) {
    return (
      <div className="flex w-full flex-col">
        {hero}
        <div className="mx-auto flex max-w-xl flex-col items-center gap-4 px-margin-mobile py-16 text-center">
          <p className="text-body-md text-on-surface-variant">Pilih pesanan yang ingin dibatalkan dari halaman Status Pesanan.</p>
          <Link to={ROUTES.orderStatus} className="inline-flex h-11 items-center rounded-xl bg-primary px-5 text-label-lg text-on-primary hover:bg-primary-container">
            Lihat Status Pesanan
          </Link>
        </div>
      </div>
    )
  }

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
        <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 px-margin-mobile py-16 text-center">
          <FormFeedback error={order.error ?? 'Pesanan tidak ditemukan.'} />
          <Link to={ROUTES.orderStatus} className="inline-flex h-11 items-center rounded-xl border border-primary px-5 text-label-lg text-primary hover:bg-primary-fixed/30">
            Kembali ke Status Pesanan
          </Link>
        </div>
      </div>
    )
  }

  const detail = order.data
  const canCancel = CANCELLABLE_ORDER_STATUSES.includes(detail.status)
  const isPaid = detail.status === 'diterima'
  const statusUrl = `${ROUTES.orderStatus}?order=${detail.id}`
  const isOther = values.alasan === CANCEL_OTHER_LABEL
  const reasonLength = values.alasan ? toCancelReason(values).length : 0

  return (
    <div className="flex w-full flex-col">
      {hero}

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-margin-mobile pt-8 sm:px-margin">
        <div className="flex flex-col items-start gap-gutter lg:flex-row">
          <div className="flex w-full min-w-0 flex-1 flex-col gap-gutter">
            {!canCancel ? (
              <section className={`${CARD} flex flex-col items-center gap-3 text-center`}>
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-error-container/40 text-error">
                  <Icon name="block" className="text-[30px]" />
                </span>
                <h2 className="text-headline-md text-on-surface">
                  {detail.status === 'dibatalkan' ? 'Pesanan Sudah Dibatalkan' : 'Pesanan Tidak Dapat Dibatalkan'}
                </h2>
                <p className="max-w-md text-body-md text-on-surface-variant">
                  {detail.status === 'dibatalkan'
                    ? 'Pesanan ini sudah dibatalkan sebelumnya.'
                    : `Pesanan sudah diproses (status: ${ORDER_STATUS_LABELS[detail.status]}) dan tidak dapat dibatalkan. Hubungi kami lewat WhatsApp bila ada kendala.`}
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  <Link to={statusUrl} className="inline-flex h-11 items-center rounded-xl bg-primary px-5 text-label-lg text-on-primary hover:bg-primary-container">
                    Lihat Status Pesanan
                  </Link>
                  {detail.status !== 'dibatalkan' && (
                    <a
                      href={whatsappUrl(`Halo Xpress Photo Salatiga, saya ingin bertanya tentang pembatalan pesanan ${detail.nomorPesanan}.`)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-11 items-center gap-2 rounded-xl border border-secondary px-5 text-label-lg text-secondary hover:bg-secondary-container/20"
                    >
                      <Icon name="chat" className="text-[18px]" />
                      Hubungi via WhatsApp
                    </a>
                  )}
                </div>
              </section>
            ) : (
              <form noValidate onSubmit={handleSubmit} className={`${CARD} flex flex-col gap-5`}>
                <div className="flex items-start gap-3 rounded-xl bg-primary-fixed/30 p-4 text-body-sm">
                  <Icon name="info" className="shrink-0 text-[22px] text-primary" />
                  <div className="text-on-surface">
                    <p className="text-label-lg">Sebelum membatalkan</p>
                    <ul className="mt-1 flex list-disc flex-col gap-0.5 pl-5 text-on-surface-variant">
                      <li>Pembatalan tidak dapat diurungkan; stok produk dikembalikan.</li>
                      {isPaid ? (
                        <li>
                          Pesanan ini sudah dibayar. Pengembalian dana sebesar{' '}
                          <strong className="text-on-surface">{formatRupiah(detail.totalHarga)}</strong> diproses manual oleh admin lewat WhatsApp.
                        </li>
                      ) : (
                        <li>Bukti pembayaran yang masih menunggu verifikasi akan otomatis ditolak.</li>
                      )}
                      <li>Pesanan yang sudah dikemas tidak bisa dibatalkan lagi.</li>
                    </ul>
                  </div>
                </div>

                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-2 text-headline-sm text-on-surface">
                    Alasan Pembatalan <span className="text-error">*</span>
                  </legend>
                  {CANCEL_REASONS.map((reason, index) => {
                    const isActive = values.alasan === reason
                    return (
                      <label
                        key={reason}
                        className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-all ${
                          isActive ? 'border-primary bg-primary-fixed/30' : 'border-surface-container-high hover:border-primary-fixed'
                        }`}
                      >
                        <input
                          id={`alasan-${index}`}
                          type="radio"
                          name="alasan"
                          value={reason}
                          checked={isActive}
                          onChange={() => update('alasan', reason)}
                          aria-invalid={errors.alasan ? true : undefined}
                          className="h-4 w-4 accent-primary"
                        />
                        <span className="text-body-md text-on-surface">{reason}</span>
                      </label>
                    )
                  })}
                  {errors.alasan && (
                    <p role="alert" className="text-body-sm text-error">
                      {errors.alasan}
                    </p>
                  )}
                </fieldset>

                <TextField
                  id="batal-keterangan"
                  label={isOther ? 'Tuliskan Alasan Anda' : 'Keterangan Tambahan (opsional)'}
                  icon="edit_note"
                  value={values.keterangan}
                  onChange={(value) => update('keterangan', value)}
                  rows={3}
                  maxLength={CANCEL_REASON_MAX}
                  required={isOther}
                  hint={`${reasonLength}/${CANCEL_REASON_MAX}`}
                  error={errors.keterangan}
                  description={isOther ? 'Wajib diisi bila memilih "Lainnya".' : undefined}
                />

                <FormFeedback error={formError} />

                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                  <Link
                    to={statusUrl}
                    className="inline-flex h-12 items-center justify-center rounded-xl border border-outline-variant px-6 text-label-lg text-on-surface hover:bg-surface-container-low"
                  >
                    Kembali
                  </Link>
                  <button
                    type="submit"
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-error px-6 text-label-lg text-on-error shadow-md transition-opacity hover:opacity-90"
                  >
                    <Icon name="cancel" className="text-[18px]" />
                    Ajukan Pembatalan
                  </button>
                </div>
              </form>
            )}
          </div>

          <OrderInfoCard order={detail} title="Pesanan yang Dibatalkan" />
        </div>
      </div>

      <Modal
        open={isConfirmOpen}
        onClose={() => !isSubmitting && setIsConfirmOpen(false)}
        eyebrow="Konfirmasi Pembatalan"
        title={`Batalkan Pesanan ${detail.nomorPesanan}?`}
        footer={
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setIsConfirmOpen(false)}
              disabled={isSubmitting}
              className="inline-flex h-11 items-center justify-center rounded-xl border border-outline-variant px-5 text-label-lg text-on-surface hover:bg-surface-container-low"
            >
              Tidak, Kembali
            </button>
            <button
              type="button"
              onClick={confirmCancel}
              disabled={isSubmitting}
              aria-busy={isSubmitting}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-error px-5 text-label-lg text-on-error hover:opacity-90 disabled:cursor-wait disabled:opacity-70"
            >
              <BusyLabel busy={isSubmitting} idle="Ya, Batalkan Pesanan" busyText="Membatalkan…" />
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-3 text-body-md text-on-surface-variant">
          <p>Pesanan yang dibatalkan tidak bisa dikembalikan. Alasan yang akan dikirim:</p>
          <p className="rounded-xl bg-surface-container-low p-3 text-on-surface">{values.alasan ? toCancelReason(values) : '-'}</p>
          {isPaid && <p>Admin akan menghubungi Anda untuk pengembalian dana {formatRupiah(detail.totalHarga)}.</p>}
        </div>
      </Modal>
    </div>
  )
}
