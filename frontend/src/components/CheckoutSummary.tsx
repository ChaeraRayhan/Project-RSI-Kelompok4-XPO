import type { ReactNode } from 'react'
import { Icon } from './Icon'
import { formatRupiah } from '../lib/format'
import { jobCopies, jobSubtotal } from '../lib/printCart'
import type { PrintJob } from '../lib/printCart'
import { printServiceOf } from '../lib/printing'
import type { Cart } from '../types/cart'

interface CheckoutSummaryProps {
  cart: Cart
  printJobs: PrintJob[]
  printTotal: number
  /** Tombol / pesan di bawah total. */
  children?: ReactNode
}

/** Ringkasan gabungan Keranjang Katalog + Keranjang Cetak (Pemesanan & Pengiriman). Total akhir tetap dihitung server. */
export function CheckoutSummary({ cart, printJobs, printTotal, children }: CheckoutSummaryProps) {
  const total = cart.total + printTotal

  return (
    <aside aria-label="Ringkasan pesanan" className="w-full shrink-0 lg:sticky lg:top-24 lg:w-80 xl:w-96">
      <div className="flex flex-col gap-4 rounded-2xl bg-surface-container-lowest p-6 shadow-sm">
        <h2 className="text-headline-sm text-on-surface">Ringkasan Pesanan</h2>

        <ul className="flex flex-col gap-2">
          {cart.items.map((item) => (
            <li key={`k-${item.id}`} className="flex items-start justify-between gap-3 text-body-sm">
              <span className="min-w-0">
                <span className="block truncate text-label-md text-on-surface">{item.product.nama}</span>
                <span className="text-on-surface-variant">
                  {item.qty} × {formatRupiah(item.product.harga)}
                </span>
              </span>
              <span className="shrink-0 font-semibold text-on-surface">{formatRupiah(item.subtotal)}</span>
            </li>
          ))}
          {printJobs.map((job) => (
            <li key={job.id} className="flex items-start justify-between gap-3 text-body-sm">
              <span className="min-w-0">
                <span className="flex items-center gap-1 text-label-md text-on-surface">
                  <Icon name="print" className="shrink-0 text-[14px] text-secondary" />
                  <span className="truncate">{job.product.nama}</span>
                </span>
                <span className="text-on-surface-variant">
                  {printServiceOf(job.spec.jenisLayanan).label} • {jobCopies(job)} × {formatRupiah(job.product.harga)}
                </span>
              </span>
              <span className="shrink-0 font-semibold text-on-surface">{formatRupiah(jobSubtotal(job))}</span>
            </li>
          ))}
        </ul>

        <dl className="flex flex-col gap-2 border-t border-surface-container-high pt-3 text-body-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-on-surface-variant">Produk Katalog</dt>
            <dd className="font-medium text-on-surface">{formatRupiah(cart.total)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-on-surface-variant">Pesanan Cetak</dt>
            <dd className="font-medium text-on-surface">{formatRupiah(printTotal)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-on-surface-variant">Biaya Layanan</dt>
            <dd className="font-medium text-secondary">Gratis</dd>
          </div>
        </dl>

        <div className="flex items-end justify-between gap-3 border-t border-surface-container-high pt-3">
          <span className="text-label-lg text-on-surface">Total</span>
          <span className="text-headline-md font-extrabold text-primary">{formatRupiah(total)}</span>
        </div>

        {children}
      </div>
    </aside>
  )
}
