import { Icon } from './Icon'
import type { PaginationMeta } from '../types/catalog'

interface PaginationProps {
  meta: PaginationMeta
  /** Label item, mis. "item katalog". */
  itemLabel: string
  onPageChange: (page: number) => void
}

const PAGE_BUTTON = 'flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl text-label-md transition-colors'
const PAGE_IDLE =
  'bg-surface-container-low text-secondary hover:bg-surface-container hover:text-primary disabled:cursor-not-allowed disabled:opacity-50'
const PAGE_ACTIVE = 'bg-primary-container font-bold text-on-primary shadow-md'

/**
 * Nomor yang ditampilkan: halaman pertama, terakhir, dan sekitar halaman aktif; sisanya "…".
 * Mis. 1 … 4 5 6 … 40 (supaya log dengan ratusan halaman tidak meluap ke samping).
 */
export function visiblePages(current: number, last: number): (number | 'gap')[] {
  if (last <= 7) return Array.from({ length: last }, (_, index) => index + 1)
  const wanted = new Set([1, last, current - 1, current, current + 1])
  if (current <= 3) [2, 3, 4].forEach((page) => wanted.add(page))
  if (current >= last - 2) [last - 3, last - 2, last - 1].forEach((page) => wanted.add(page))
  const sorted = [...wanted].filter((page) => page >= 1 && page <= last).sort((a, b) => a - b)
  const result: (number | 'gap')[] = []
  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) result.push('gap')
    result.push(page)
  })
  return result
}

/** Navigasi halaman berdasarkan meta pagination dari backend (TSD 7.2). */
export function Pagination({ meta, itemLabel, onPageChange }: PaginationProps) {
  const pages = visiblePages(meta.current_page, meta.last_page)
  const isFirst = meta.current_page <= 1
  const isLast = meta.current_page >= meta.last_page

  return (
    <nav
      aria-label="Navigasi halaman"
      className="flex flex-col items-center justify-between gap-4 rounded-2xl bg-surface-container-lowest p-4 shadow-sm sm:flex-row"
    >
      <p className="text-body-sm text-on-surface-variant">
        Halaman <strong className="text-on-surface">{meta.current_page}</strong> dari{' '}
        <strong className="text-on-surface">{meta.last_page}</strong> (Total {meta.total} {itemLabel})
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          disabled={isFirst}
          onClick={() => onPageChange(meta.current_page - 1)}
          aria-label="Halaman sebelumnya"
          className={`${PAGE_BUTTON} ${PAGE_IDLE}`}
        >
          <Icon name="chevron_left" className="text-[20px]" />
        </button>
        {pages.map((page, index) =>
          page === 'gap' ? (
            <span key={`gap-${index}`} aria-hidden="true" className="w-6 text-center text-on-surface-variant">
              …
            </span>
          ) : (
            <button
              key={page}
              type="button"
              onClick={() => onPageChange(page)}
              aria-current={page === meta.current_page ? 'page' : undefined}
              className={`${PAGE_BUTTON} ${page === meta.current_page ? PAGE_ACTIVE : PAGE_IDLE}`}
            >
              {page}
            </button>
          ),
        )}
        <button
          type="button"
          disabled={isLast}
          onClick={() => onPageChange(meta.current_page + 1)}
          aria-label="Halaman berikutnya"
          className={`${PAGE_BUTTON} ${PAGE_IDLE}`}
        >
          <Icon name="chevron_right" className="text-[20px]" />
        </button>
      </div>
    </nav>
  )
}
