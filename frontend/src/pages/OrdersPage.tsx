import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CheckoutSummary } from '../components/CheckoutSummary'
import { FormFeedback } from '../components/FormFeedback'
import { Icon } from '../components/Icon'
import { LoadingPanel } from '../components/LoadingPanel'
import { OrderSteps } from '../components/OrderSteps'
import { PageHero } from '../components/PageHero'
import { useAuth } from '../context/AuthContext'
import { usePrintCart } from '../context/PrintCartContext'
import { isOrderingClosedFor, OUTSIDE_OPERATING_HOURS_MESSAGE } from '../lib/operatingHours'
import { useApiData } from '../hooks/useApiData'
import { useCart } from '../hooks/useCart'
import { formatRupiah } from '../lib/format'
import { ROUTES } from '../lib/navigation'
import { jobCopies, jobSubtotal } from '../lib/printCart'
import { printServiceOf } from '../lib/printing'
import { describeStockProblem, findStockProblems, loadPrintStock } from '../lib/stock'

/*
 * Pemesanan (SCR-04, customer & super_admin). TERSAMBUNG KE BACKEND.
 * Menghimpun Keranjang Katalog (GET /cart, ubah di Katalog) dan Keranjang Cetak (perangkat, dari Percetakan),
 * lalu lanjut ke Pengiriman. Hapus item Katalog → DELETE /cart/{itemId}.
 * Stok dicek sebelum lanjut: Katalog dari GET /cart (stok terbaru), produk cetak dari GET /products/{id}.
 * Jumlah Katalog + Cetak untuk produk yang sama dijumlahkan (backend menggabungkannya saat checkout).
 */

const CARD = 'rounded-2xl bg-surface-container-lowest p-5 shadow-sm sm:p-6'
const REMOVE_BUTTON =
  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-container-low text-outline transition-colors hover:bg-error-container/40 hover:text-error disabled:opacity-50'

export function OrdersPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const cart = useCart(true)
  const printCart = usePrintCart()
  const [actionError, setActionError] = useState<string | null>(null)

  const catalogItems = cart.cart.items
  const isEmpty = catalogItems.length === 0 && printCart.jobs.length === 0
  const printProductKey = [...new Set(printCart.jobs.map((job) => job.product.id))].sort().join(',')
  const printStock = useApiData(() => loadPrintStock(printCart.jobs), [printProductKey], printCart.jobs.length > 0)
  const stockProblems = findStockProblems(cart.cart, printCart.jobs, printStock.data ?? undefined)
  const problemOf = (productId: number) => stockProblems.find((problem) => problem.productId === productId)
  const hasUnavailable = stockProblems.length > 0
  const isLoading = cart.isLoading || !printCart.isReady

  /** Peringatan singkat di baris produk. Jumlah dari Katalog + Cetak dijumlahkan bila produknya sama. */
  function stockWarning(productId: number): string {
    const problem = problemOf(productId)
    if (!problem) return ''
    if (!problem.tersedia) return 'Produk tidak tersedia lagi'
    const both = catalogItems.some((item) => item.product.id === productId) && printCart.jobs.some((job) => job.product.id === productId)
    if (problem.stok <= 0) return 'Stok habis'
    return `Stok tidak cukup: sisa ${problem.stok}, dipesan ${problem.diminta}${both ? ' (Katalog + Cetak)' : ''}`
  }

  async function removeCatalogItem(itemId: number) {
    setActionError(await cart.remove(itemId))
  }

  return (
    <div className="flex w-full flex-col">
      <PageHero
        crumb="Detail Pesanan"
        title="Detail Pesanan Anda"
        description="Produk dari Katalog dan pesanan cetak dari Percetakan dikumpulkan di sini, lalu lanjut ke pembayaran dan pengiriman."
        aside={
          <Link
            to={ROUTES.orderStatus}
            className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl bg-surface-container-lowest px-5 text-label-lg text-primary shadow-md transition-colors hover:bg-surface-container-low"
          >
            <Icon name="local_shipping" className="text-[20px]" />
            Lihat Status Pesanan
          </Link>
        }
      />

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-margin-mobile pt-8 sm:px-margin">
        <OrderSteps
          current={1}
          entry={catalogItems.length > 0 && printCart.jobs.length === 0 ? 'produk' : printCart.jobs.length > 0 && catalogItems.length === 0 ? 'foto' : 'semua'}
        />

        {isLoading ? (
          <LoadingPanel label="Memuat keranjang…" />
        ) : cart.error ? (
          <FormFeedback error={cart.error} />
        ) : isEmpty ? (
          <div className={`${CARD} flex flex-col items-center gap-4 py-12 text-center`}>
            <Icon name="shopping_bag" className="text-[48px] text-outline" />
            <h2 className="text-headline-md text-on-surface">Belum Ada Pesanan</h2>
            <p className="max-w-md text-body-md text-on-surface-variant">
              Pilih produk di Katalog atau unggah foto dan stiker di Percetakan, lalu kembali ke sini.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link to={ROUTES.catalog} className="rounded-xl bg-primary px-5 py-2.5 text-label-lg text-on-primary hover:bg-primary-container">
                Buka Katalog
              </Link>
              <Link
                to={ROUTES.printing}
                className="rounded-xl border border-surface-container-high px-5 py-2.5 text-label-lg text-on-surface hover:border-primary hover:text-primary"
              >
                Buka Percetakan
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-gutter lg:flex-row">
            <div className="flex w-full min-w-0 flex-1 flex-col gap-gutter">
              <section aria-labelledby="katalog-heading" className={CARD}>
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2 id="katalog-heading" className="flex items-center gap-2 text-headline-sm text-on-surface">
                    <Icon name="storefront" className="text-[22px] text-primary" />
                    Produk dari Katalog
                  </h2>
                  <Link to={ROUTES.catalog} className="text-label-md text-primary hover:underline">
                    Ubah di Katalog
                  </Link>
                </div>
                {catalogItems.length === 0 ? (
                  <p className="text-body-md text-on-surface-variant">Tidak ada produk Katalog.</p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {catalogItems.map((item) => (
                      <li key={item.id} className="flex items-center gap-3 rounded-xl bg-surface-container-low/60 p-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-container">
                          {item.product.fotoUrl ? (
                            <img src={item.product.fotoUrl} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <Icon name="image" className="text-[22px] text-outline" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-label-md text-on-surface">{item.product.nama}</p>
                          <p className="text-body-sm text-on-surface-variant">
                            {item.qty} × {formatRupiah(item.product.harga)}
                          </p>
                          {problemOf(item.product.id) && (
                            <p className="flex items-center gap-1 text-label-sm text-error">
                              <Icon name="error" className="text-[14px]" />
                              {stockWarning(item.product.id)}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 text-label-md font-bold text-primary">{formatRupiah(item.subtotal)}</span>
                        <button
                          type="button"
                          onClick={() => removeCatalogItem(item.id)}
                          disabled={cart.busyItemId === item.id}
                          aria-label={`Hapus ${item.product.nama}`}
                          className={REMOVE_BUTTON}
                        >
                          <Icon name="delete" className="text-[16px]" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section aria-labelledby="cetak-heading" className={CARD}>
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2 id="cetak-heading" className="flex items-center gap-2 text-headline-sm text-on-surface">
                    <Icon name="print" className="text-[22px] text-primary" />
                    Pesanan Cetak
                  </h2>
                  <Link to={ROUTES.printing} className="text-label-md text-primary hover:underline">
                    Tambah di Percetakan
                  </Link>
                </div>
                {printCart.jobs.length === 0 ? (
                  <p className="text-body-md text-on-surface-variant">Tidak ada pesanan cetak.</p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {printCart.jobs.map((job) => (
                      <li key={job.id} className="flex items-center gap-3 rounded-xl bg-surface-container-low/60 p-3">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-surface-container">
                          {job.files[0] && <img src={job.files[0].previewUrl} alt="" className="h-full w-full object-cover" />}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-label-md text-on-surface">{job.product.nama}</p>
                          <p className="text-body-sm text-on-surface-variant">
                            {printServiceOf(job.spec.jenisLayanan).label} • {job.spec.ukuranCetak} • {job.spec.jenisKertas}
                          </p>
                          <p className="text-body-sm text-on-surface-variant">
                            {job.files.length} berkas • {jobCopies(job)} lembar
                          </p>
                          {problemOf(job.product.id) && (
                            <p className="flex items-center gap-1 text-label-sm text-error">
                              <Icon name="error" className="text-[14px]" />
                              {stockWarning(job.product.id)}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 text-label-md font-bold text-primary">{formatRupiah(jobSubtotal(job))}</span>
                        <button
                          type="button"
                          onClick={() => printCart.removeJob(job.id)}
                          aria-label={`Hapus pesanan cetak ${job.product.nama}`}
                          className={REMOVE_BUTTON}
                        >
                          <Icon name="delete" className="text-[16px]" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            <CheckoutSummary cart={cart.cart} printJobs={printCart.jobs} printTotal={printCart.total}>
              {hasUnavailable && (
                <FormFeedback
                  error={`Stok tidak mencukupi: ${stockProblems.map(describeStockProblem).join('; ')}. Kurangi jumlah atau hapus produk tersebut sebelum melanjutkan.`}
                />
              )}
              <FormFeedback error={actionError} />
              <button
                type="button"
                onClick={() => {
                  // Di luar jam operasional customer tidak bisa lanjut membuat pesanan.
                  if (isOrderingClosedFor(user?.role)) {
                    setActionError(OUTSIDE_OPERATING_HOURS_MESSAGE)
                    return
                  }
                  navigate(ROUTES.shipping)
                }}
                disabled={hasUnavailable}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 text-label-lg text-on-primary shadow-lg shadow-primary/20 transition-colors hover:bg-primary-container disabled:cursor-not-allowed disabled:opacity-50"
              >
                Lanjut ke Pembayaran &amp; Pengiriman
                <Icon name="arrow_forward" className="text-[20px]" />
              </button>
            </CheckoutSummary>
          </div>
        )}
      </div>
    </div>
  )
}
