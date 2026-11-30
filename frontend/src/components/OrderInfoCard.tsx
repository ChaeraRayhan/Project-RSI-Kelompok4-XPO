import type { ReactNode } from 'react'
import { Icon } from './Icon'
import { formatDateTime, formatRupiah } from '../lib/format'
import { ORDER_STATUS_TONES } from '../lib/orders'
import { ORDER_STATUS_LABELS } from '../lib/printing'
import type { OrderDetail } from '../types/order'

interface OrderInfoCardProps {
  order: OrderDetail
  title?: string
  children?: ReactNode
}

/** Ringkasan satu pesanan (kanan halaman Pembayaran, Status, Pembatalan). Total dari server. */
export function OrderInfoCard({ order, title = 'Ringkasan Pesanan', children }: OrderInfoCardProps) {
  return (
    <aside aria-label={title} className="w-full shrink-0 lg:sticky lg:top-24 lg:w-80 xl:w-96">
      <div className="flex flex-col gap-4 rounded-2xl bg-surface-container-lowest p-6 shadow-sm">
        <h2 className="text-headline-sm text-on-surface">{title}</h2>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-label-lg text-on-surface">{order.nomorPesanan}</span>
          <span className={`rounded-full px-2.5 py-1 text-label-sm font-semibold ${ORDER_STATUS_TONES[order.status]}`}>
            {ORDER_STATUS_LABELS[order.status]}
          </span>
        </div>
        <p className="-mt-2 text-body-sm text-on-surface-variant">Dipesan {formatDateTime(order.createdAt)}</p>

        <ul className="flex flex-col gap-2">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-start gap-3 text-body-sm">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-container-low">
                <Icon name={item.files.length > 0 ? 'print' : 'inventory_2'} className="text-[20px] text-secondary" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-label-md text-on-surface">{item.namaProduk}</span>
                <span className="text-on-surface-variant">
                  {item.qty} × {formatRupiah(item.hargaSatuan)}
                  {item.files.length > 0 && ` • ${item.files.length} berkas`}
                </span>
              </span>
              <span className="shrink-0 font-semibold text-on-surface">{formatRupiah(item.subtotal)}</span>
            </li>
          ))}
        </ul>

        <dl className="flex flex-col gap-2 border-t border-surface-container-high pt-3 text-body-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-on-surface-variant">Pengambilan</dt>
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
            <dt className="text-on-surface-variant">Biaya Layanan</dt>
            <dd className="font-medium text-secondary">Gratis</dd>
          </div>
        </dl>
        <div className="flex items-end justify-between gap-3 border-t border-surface-container-high pt-3">
          <span className="text-label-lg text-on-surface">Total</span>
          <span className="text-headline-md font-extrabold text-primary">{formatRupiah(order.totalHarga)}</span>
        </div>
        {children}
      </div>
    </aside>
  )
}
