import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { CheckoutSummary } from '../components/CheckoutSummary'
import { BusyLabel, FormFeedback } from '../components/FormFeedback'
import { Icon } from '../components/Icon'
import { LoadingPanel } from '../components/LoadingPanel'
import { OrderSteps } from '../components/OrderSteps'
import { PageHero } from '../components/PageHero'
import { TextField } from '../components/TextField'
import { useAuth } from '../context/AuthContext'
import { usePrintCart } from '../context/PrintCartContext'
import { useApiData } from '../hooks/useApiData'
import { useCart } from '../hooks/useCart'
import { profileApi } from '../lib/api'
import { placeOrder } from '../lib/checkout'
import type { CheckoutProgress } from '../lib/checkout'
import { fieldErrorsFrom } from '../lib/formErrors'
import { saveFailedUploads } from '../lib/printCartStorage'
import { ROUTES } from '../lib/navigation'
import { CHECKOUT_FIELD_ORDER, firstErrorField, toCreateOrderPayload, validateCheckoutForm } from '../lib/validation'
import type { CheckoutErrors, CheckoutFormValues } from '../lib/validation'
import { ApiError } from '../lib/errors'

/*
 * Pengiriman / Checkout (SCR-09, langkah 3, customer & super_admin). TERSAMBUNG KE BACKEND.
 *   GET /profile → data pemesan (nama, email, HP hanya dibaca; ubah di Profil) + alamat awal.
 *   Pesan Sekarang → placeOrder(): POST /cart (produk cetak) → POST /orders → POST /orders/{id}/files.
 *     Sukses → Keranjang Cetak dikosongkan → /pemesanan/pembayaran?order=<id>[&gagal=<jumlah berkas gagal>].
 *     409 ERR-PSN-01 stok kurang, 422 ERR-PSN-02 alamat kosong / keranjang kosong, ERR-PSN-04 metode belum dipilih.
 */

const CARD = 'rounded-2xl bg-surface-container-lowest p-5 shadow-sm sm:p-6'

const METHODS = [
  { value: 'ambil', label: 'Ambil di Studio', description: 'Ambil sendiri setelah pesanan siap', icon: 'storefront' },
  { value: 'kirim', label: 'Dikirim ke Alamat', description: 'Kurir mengantar ke alamat Anda', icon: 'local_shipping' },
] as const

function progressLabel(progress: CheckoutProgress | null): string {
  if (!progress) return 'Memproses…'
  if (progress.stage === 'cart') return 'Menyiapkan keranjang…'
  if (progress.stage === 'order') return 'Membuat pesanan…'
  return `Mengunggah berkas ${progress.done}/${progress.total}…`
}

export function ShippingPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const cart = useCart(true)
  const printCart = usePrintCart()
  const profile = useApiData(() => profileApi.get(), [])
  const [values, setValues] = useState<CheckoutFormValues>({ metodePengambilan: 'ambil', alamatKirim: '', catatan: '' })
  const [errors, setErrors] = useState<CheckoutErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isStockError, setIsStockError] = useState(false)
  const [progress, setProgress] = useState<CheckoutProgress | null>(null)
  const isSubmitting = progress !== null

  // Alamat kirim awal dari profil (boleh diubah khusus untuk pesanan ini).
  useEffect(() => {
    const alamat = profile.data?.alamat
    if (alamat) setValues((current) => (current.alamatKirim ? current : { ...current, alamatKirim: alamat }))
  }, [profile.data?.alamat])

  const isLoading = cart.isLoading || !printCart.isReady
  const isEmpty = cart.cart.items.length === 0 && printCart.jobs.length === 0

  function updateField<K extends keyof CheckoutFormValues>(field: K, value: CheckoutFormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setFormError(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) return
    const nextErrors = validateCheckoutForm(values)
    setErrors(nextErrors)
    const firstField = firstErrorField(CHECKOUT_FIELD_ORDER, nextErrors)
    if (firstField) {
      document.getElementById(`checkout-${firstField}`)?.focus()
      return
    }
    setFormError(null)
    setIsStockError(false)
    setProgress({ stage: 'cart' })
    try {
      const result = await placeOrder(toCreateOrderPayload(values), printCart.jobs, cart.cart, setProgress)
      const failed = result.failedUploads.length
      // Berkas yang gagal (413/503/…) disimpan di perangkat agar bisa dicoba ulang tanpa memilih ulang foto.
      if (failed > 0 && user) {
        try {
          await saveFailedUploads(user.id, result.order.id, result.failedUploads)
        } catch {
          // Perangkat tidak bisa menyimpan: pelanggan tetap bisa memilih ulang berkas di /pesanan/berkas.
        }
      }
      printCart.clear()
      navigate(`${ROUTES.payment}?order=${result.order.id}${failed > 0 ? `&gagal=${failed}` : ''}`, { replace: true })
    } catch (error) {
      const apiError = error instanceof ApiError ? error : new ApiError(0, 'UNKNOWN', 'Terjadi kesalahan. Silakan coba lagi.')
      const fieldErrors = fieldErrorsFrom(apiError, CHECKOUT_FIELD_ORDER)
      if (Object.keys(fieldErrors).length > 0) setErrors(fieldErrors)
      else setFormError(apiError.message)
      setIsStockError(apiError.code === 'ERR-PSN-01')
      cart.reload()
      setProgress(null)
    }
  }

  // Tidak ada yang dipesan → kembali ke Pemesanan (kecuali sedang memproses).
  if (!isLoading && isEmpty && !isSubmitting) return <Navigate to={ROUTES.orders} replace />

  return (
    <div className="flex w-full flex-col">
      <PageHero
        crumb="Pembayaran & Pengiriman"
        title="Ke Mana Pesanan Anda Dikirim?"
        description="Langkah terakhir: pilih ambil di toko atau dikirim ke alamat, buat pesanan, lalu lanjut ke pembayaran."
      />

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-margin-mobile pt-8 sm:px-margin">
        <OrderSteps current={2} sub="pengiriman" />

        {isLoading ? (
          <LoadingPanel label="Memuat pesanan…" />
        ) : (
          <form noValidate onSubmit={handleSubmit} className="flex flex-col items-start gap-gutter lg:flex-row">
            <div className="flex w-full min-w-0 flex-1 flex-col gap-gutter">
              <section aria-labelledby="pemesan-heading" className={CARD}>
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2 id="pemesan-heading" className="text-headline-sm text-on-surface">
                    Data Pemesan
                  </h2>
                  <Link to={ROUTES.profile} className="text-label-md text-primary hover:underline">
                    Ubah di Profil
                  </Link>
                </div>
                {profile.error ? (
                  <FormFeedback error={profile.error} />
                ) : (
                  <dl className="grid gap-3 sm:grid-cols-3">
                    {[
                      { label: 'Nama Lengkap', value: profile.data?.nama, icon: 'person' },
                      { label: 'Email', value: profile.data?.email, icon: 'mail' },
                      { label: 'Nomor WhatsApp/HP', value: profile.data?.noHp, icon: 'call' },
                    ].map((row) => (
                      <div key={row.label} className="flex min-w-0 flex-col gap-1 rounded-xl bg-surface-container-low/60 p-3">
                        <dt className="flex items-center gap-1 text-label-sm text-on-surface-variant">
                          <Icon name={row.icon} className="text-[16px] text-secondary" />
                          {row.label}
                        </dt>
                        <dd className="truncate text-label-md text-on-surface" title={row.value}>
                          {row.value ?? '…'}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </section>

              <section aria-labelledby="metode-heading" className={CARD}>
                <fieldset className="flex flex-col gap-3">
                  <legend id="metode-heading" className="mb-3 text-headline-sm text-on-surface">
                    Metode Pengambilan Barang
                  </legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {METHODS.map((method) => {
                      const isActive = values.metodePengambilan === method.value
                      return (
                        <label
                          key={method.value}
                          className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-all ${
                            isActive ? 'border-primary bg-primary-fixed/30' : 'border-surface-container-high hover:border-primary-fixed'
                          }`}
                        >
                          <input
                            type="radio"
                            name="metodePengambilan"
                            value={method.value}
                            checked={isActive}
                            onChange={() => updateField('metodePengambilan', method.value)}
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

                <div className="mt-4 flex flex-col gap-4">
                  {values.metodePengambilan === 'kirim' ? (
                    <TextField
                      id="checkout-alamatKirim"
                      label="Alamat Pengiriman"
                      icon="home_pin"
                      value={values.alamatKirim}
                      onChange={(value) => updateField('alamatKirim', value)}
                      rows={3}
                      maxLength={255}
                      required
                      hint={`${values.alamatKirim.trim().length}/255`}
                      error={errors.alamatKirim}
                      description="Diisi dari profil; boleh diubah khusus untuk pesanan ini. Ongkos & jadwal kirim dikonfirmasi admin."
                    />
                  ) : (
                    <p className="flex items-start gap-2 rounded-xl bg-surface-container-low/60 p-3 text-body-sm text-on-surface-variant">
                      <Icon name="storefront" className="mt-0.5 shrink-0 text-[18px] text-secondary" />
                      Ambil di Xpress Photo Salatiga setelah status pesanan menjadi "Siap Diambil".
                    </p>
                  )}
                  <TextField
                    id="checkout-catatan"
                    label="Catatan untuk Studio (opsional)"
                    icon="edit_note"
                    value={values.catatan}
                    onChange={(value) => updateField('catatan', value)}
                    rows={2}
                    maxLength={255}
                    hint={`${values.catatan.trim().length}/255`}
                    error={errors.catatan}
                  />
                </div>
              </section>
            </div>

            <CheckoutSummary cart={cart.cart} printJobs={printCart.jobs} printTotal={printCart.total}>
              <FormFeedback error={formError} />
              {isStockError && (
                <Link
                  to={ROUTES.orders}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-primary-container/40 px-4 text-label-md text-primary hover:bg-primary-fixed/30"
                >
                  <Icon name="arrow_back" className="text-[18px]" />
                  Ubah Jumlah di Pemesanan
                </Link>
              )}
              <button
                type="submit"
                disabled={isSubmitting}
                aria-busy={isSubmitting}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 text-label-lg text-on-primary shadow-lg shadow-primary/20 transition-colors hover:bg-primary-container disabled:cursor-wait disabled:opacity-70"
              >
                <BusyLabel busy={isSubmitting} idle="Pesan & Lanjut ke Pembayaran" busyText={progressLabel(progress)} />
              </button>
              <p className="text-center text-body-sm text-on-surface-variant">
                Setelah pesanan dibuat, Anda diarahkan ke halaman Pembayaran.
              </p>
              <Link to={ROUTES.orders} className="text-center text-label-md text-on-surface-variant hover:text-primary">
                Kembali ke Pemesanan
              </Link>
            </CheckoutSummary>
          </form>
        )}
      </div>
    </div>
  )
}
