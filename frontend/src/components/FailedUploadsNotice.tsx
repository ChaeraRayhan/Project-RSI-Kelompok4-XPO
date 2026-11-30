import { Link } from 'react-router-dom'
import { Icon } from './Icon'
import { ROUTES } from '../lib/navigation'
import type { StoredFailedUpload } from '../lib/printCartStorage'

interface FailedUploadsNoticeProps {
  orderId: number
  items: StoredFailedUpload[]
  /** Dipakai bila daftar di perangkat tidak ada (mis. IndexedDB tidak tersedia) tapi URL membawa ?gagal=n. */
  fallbackCount?: number
}

/** Peringatan berkas cetak yang belum terunggah + tautan ke halaman unggah ulang (/pesanan/berkas). */
export function FailedUploadsNotice({ orderId, items, fallbackCount = 0 }: FailedUploadsNoticeProps) {
  const count = items.length || fallbackCount
  if (count === 0) return null
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-error/30 bg-error-container/30 p-4 text-body-sm text-error">
      <div className="flex items-start gap-3">
        <Icon name="warning" className="shrink-0 text-[22px]" />
        <div className="min-w-0 flex-1">
          <p className="text-label-lg">{count} berkas cetak belum terunggah</p>
          <p className="text-on-surface">
            Pesanan sudah dibuat, tetapi berkas berikut gagal dikirim ke studio. Studio belum bisa mencetaknya sampai berkas
            diunggah ulang.
          </p>
          {items.length > 0 && (
            <ul className="mt-2 flex flex-col gap-1">
              {items.slice(0, 5).map((item) => (
                <li key={item.key} className="flex flex-wrap gap-x-1 text-on-surface">
                  <span className="max-w-full truncate font-semibold" title={item.file.name}>
                    {item.file.name}
                  </span>
                  <span className="text-on-surface-variant">— {item.message}</span>
                </li>
              ))}
              {items.length > 5 && <li className="text-on-surface-variant">dan {items.length - 5} berkas lainnya</li>}
            </ul>
          )}
        </div>
      </div>
      <Link
        to={`${ROUTES.orderFiles}?order=${orderId}`}
        className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-lg bg-error px-4 text-label-md text-on-error"
      >
        <Icon name="upload" className="text-[18px]" />
        {items.length > 0 ? 'Coba Unggah Lagi' : 'Unggah Ulang Berkas'}
      </Link>
    </div>
  )
}
