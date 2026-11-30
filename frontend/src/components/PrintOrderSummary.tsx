import { Link } from 'react-router-dom'
import { Icon } from './Icon'
import { formatRupiah } from '../lib/format'
import { ROUTES } from '../lib/navigation'
import { MAX_FILES_PER_ITEM, ORDER_STATUS_LABELS } from '../lib/printing'
import type { OrderDetail } from '../types/order'

export interface ItemFileStats {
  /** File baru di browser (belum diunggah). */
  draftCount: number
  /** Total lembar dari file baru (jumlah jumlahCetak). */
  draftCopies: number
}

interface PrintOrderSummaryProps {
  order: OrderDetail
  statsByItem: Record<number, ItemFileStats>
  canSubmit: boolean
  onSubmit: () => void
  submitError: string | null
  submitted: { files: number; copies: number } | null
  /** Kemajuan unggah (null bila tidak sedang mengunggah). */
  progress?: { done: number; total: number } | null
}

/** Ringkasan pesanan di kanan halaman Percetakan. Total harga selalu dari server (totalHarga). */
export function PrintOrderSummary({
  order,
  statsByItem,
  canSubmit,
  onSubmit,
  submitError,
  submitted,
  progress = null,
}: PrintOrderSummaryProps) {

  return (
    <aside aria-label="Ringkasan pesanan" className="w-full shrink-0 lg:sticky lg:top-24 lg:w-80 xl:w-96">
      <div className="flex flex-col gap-5 rounded-2xl bg-surface-container-lowest p-6 shadow-sm">
        <div className="flex flex-col gap-2">
          <h2 className="text-headline-sm text-on-surface">Ringkasan Pesanan</h2>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-primary-fixed/50 px-2.5 py-1 text-label-sm font-bold text-primary">
              {order.nomorPesanan}
            </span>
            <span className="rounded-full bg-surface-container-high px-2.5 py-1 text-label-sm font-semibold text-on-surface-variant">
              {ORDER_STATUS_LABELS[order.status]}
            </span>
          </div>
          <p className="flex items-start gap-1.5 text-body-sm text-on-surface-variant">
            <Icon
              name={order.metodePengambilan === 'kirim' ? 'local_shipping' : 'storefront'}
              className="mt-0.5 shrink-0 text-[16px] text-secondary"
            />
            {order.metodePengambilan === 'kirim'
              ? `Dikirim ke ${order.alamatKirim ?? 'alamat pelanggan'}`
              : 'Diambil di studio'}
          </p>
        </div>

        <ul className="flex flex-col gap-3">
          {order.items.map((item) => {
            const stats = statsByItem[item.id] ?? { draftCount: 0, draftCopies: 0 }
            const fileTotal = item.files.length + stats.draftCount
            return (
              <li key={item.id} className="flex flex-col gap-1 rounded-xl bg-surface-container-low/60 p-3">
                <div className="flex items-start justify-between gap-3">
                  <span className="text-label-md text-on-surface">{item.namaProduk}</span>
                  <span className="shrink-0 text-label-md font-semibold text-on-surface">
                    {formatRupiah(item.subtotal)}
                  </span>
                </div>
                <span className="text-body-sm text-on-surface-variant">
                  {item.qty} × {formatRupiah(item.hargaSatuan)}
                </span>
                <span className="text-label-sm text-secondary">
                  File: {fileTotal}/{MAX_FILES_PER_ITEM}
                  {item.files.length > 0 && ` (${item.files.length} sudah diunggah)`}
                  {stats.draftCount > 0 && ` • ${stats.draftCopies} lembar baru`}
                </span>
              </li>
            )
          })}
        </ul>

        <div className="flex items-end justify-between gap-3 border-t border-surface-container-high pt-4">
          <span className="text-label-lg text-on-surface">Total Harga</span>
          <span className="text-headline-md font-extrabold text-primary">{formatRupiah(order.totalHarga)}</span>
        </div>

        <p className="text-body-sm text-on-surface-variant">
          Total mengikuti item pesanan. Estimasi cetak 1–2 hari kerja setelah pembayaran terverifikasi.
        </p>

        {submitError && (
          <p role="alert" className="flex items-start gap-2 rounded-xl bg-error-container/40 p-3 text-body-sm text-error">
            <Icon name="error" className="mt-0.5 shrink-0 text-[18px]" />
            {submitError}
          </p>
        )}

        {submitted && (
          <div role="status" className="flex items-start gap-2 rounded-xl bg-secondary-container/30 p-3 text-body-sm text-on-surface">
            <Icon name="task_alt" className="mt-0.5 shrink-0 text-[18px] text-secondary" />
            <span>
              {submitted.files} file ({submitted.copies} lembar) berhasil diunggah dan tersimpan di pesanan ini.
              Langkah berikutnya: pembayaran.
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={onSubmit}
          disabled={!canSubmit}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 text-label-lg text-on-primary shadow-lg shadow-primary/20 transition-all hover:-translate-y-0.5 hover:bg-primary-container disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {progress ? (
            <>
              <Icon name="progress_activity" className="animate-spin text-[20px]" />
              Mengunggah {progress.done}/{progress.total}…
            </>
          ) : (
            <>
              Unggah File
              <Icon name="cloud_upload" className="text-[20px]" />
            </>
          )}
        </button>

      </div>

      <Link
        to={ROUTES.catalog}
        className="mt-4 inline-flex items-center gap-1 text-label-md text-on-surface-variant transition-colors hover:text-primary"
      >
        <Icon name="arrow_back" className="text-[16px]" />
        Kembali ke Katalog
      </Link>
    </aside>
  )
}
