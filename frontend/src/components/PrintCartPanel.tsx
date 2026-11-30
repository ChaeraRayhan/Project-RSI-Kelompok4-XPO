import { Icon } from './Icon'
import { formatRupiah } from '../lib/format'
import { jobCopies, jobSubtotal } from '../lib/printCart'
import type { PrintJob } from '../lib/printCart'
import { printServiceOf } from '../lib/printing'

interface PrintCartPanelProps {
  jobs: PrintJob[]
  total: number
  isPersistent: boolean
  onRemove: (jobId: string) => void
  onCheckout: () => void
}

export const PRINT_CART_PANEL_ID = 'keranjang-cetak'

/*
 * Panel "Keranjang Cetak" di samping halaman Percetakan (gaya sama dengan Keranjang Pesanan di Katalog).
 * Isi disimpan di perangkat (IndexedDB) sampai pesanan dibuat di halaman Pengiriman.
 */
export function PrintCartPanel({ jobs, total, isPersistent, onRemove, onCheckout }: PrintCartPanelProps) {
  return (
    <aside
      id={PRINT_CART_PANEL_ID}
      aria-label="Keranjang cetak"
      className="w-full shrink-0 scroll-mt-24 lg:sticky lg:top-24 lg:w-80 xl:w-96"
    >
      <div className="flex flex-col gap-5 rounded-2xl bg-surface-container-lowest p-6 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-container text-on-primary">
              <Icon name="print" className="text-[18px]" />
            </div>
            <div>
              <h2 className="text-headline-sm leading-tight text-on-surface">Keranjang Cetak</h2>
              <span className="text-body-sm text-on-surface-variant">Foto & stiker siap dipesan</span>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-surface-container-high px-2.5 py-1 text-label-sm font-bold text-primary">
            {jobs.length} Pesanan
          </span>
        </div>

        {jobs.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl bg-surface-container-low/60 p-5 text-center">
            <Icon name="add_photo_alternate" className="text-[32px] text-outline" />
            <p className="text-label-md text-on-surface">Keranjang cetak masih kosong</p>
            <p className="text-body-sm text-on-surface-variant">
              Pilih layanan, unggah berkas, lalu tekan "Tambahkan ke Keranjang Cetak".
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {jobs.map((job) => {
              const service = printServiceOf(job.spec.jenisLayanan)
              return (
                <li key={job.id} className="flex gap-3 rounded-xl bg-surface-container-low/60 p-3">
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-surface-container">
                    {job.files[0] && (
                      <img src={job.files[0].previewUrl} alt="" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="block text-label-sm font-semibold text-secondary">{service.label}</span>
                    <h3 className="truncate text-label-md text-on-surface" title={job.product.nama}>
                      {job.product.nama}
                    </h3>
                    <p className="text-body-sm text-on-surface-variant">
                      {job.spec.ukuranCetak} • {job.spec.jenisKertas}
                    </p>
                    <p className="text-body-sm text-on-surface-variant">
                      {job.files.length} berkas • {jobCopies(job)} lembar × {formatRupiah(job.product.harga)}
                    </p>
                    <p className="text-label-md font-bold text-primary">{formatRupiah(jobSubtotal(job))}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemove(job.id)}
                    aria-label={`Hapus ${job.product.nama} dari keranjang cetak`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-container-lowest text-outline transition-colors hover:bg-error-container/40 hover:text-error"
                  >
                    <Icon name="delete" className="text-[16px]" />
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        <div className="flex items-end justify-between gap-3 border-t border-surface-container-high pt-4">
          <span className="text-label-lg text-on-surface">Total Cetak</span>
          <span className="text-headline-md font-extrabold text-primary">{formatRupiah(total)}</span>
        </div>

        <p className="flex items-start gap-2 text-body-sm text-on-surface-variant">
          <Icon name="info" className="mt-0.5 shrink-0 text-[16px] text-secondary" />
          {isPersistent
            ? 'Berkas disimpan sementara di perangkat ini dan baru diunggah setelah pesanan dibuat.'
            : 'Peramban ini tidak bisa menyimpan berkas: jangan muat ulang halaman sebelum pesanan dibuat.'}
        </p>

        <button
          type="button"
          onClick={onCheckout}
          disabled={jobs.length === 0}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 text-label-lg text-on-primary shadow-lg shadow-primary/20 transition-all hover:-translate-y-0.5 hover:bg-primary-container disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Lanjut ke Detail Pesanan
          <Icon name="arrow_forward" className="text-[20px]" />
        </button>
      </div>
    </aside>
  )
}
