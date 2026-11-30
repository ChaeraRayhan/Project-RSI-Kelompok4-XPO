import type { ReactNode } from 'react'
import { Icon } from '../Icon'

/** Kartu putih standar panel admin. */
export const ADMIN_CARD = 'rounded-2xl border border-outline-variant/40 bg-surface-container-lowest shadow-sm'

export const ADMIN_PRIMARY_BUTTON =
  'inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary-container px-5 text-label-lg text-on-primary shadow-md transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-60'
export const ADMIN_SECONDARY_BUTTON =
  'inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest px-5 text-label-lg text-on-surface transition-colors hover:bg-surface-container-low disabled:cursor-not-allowed disabled:opacity-60'
export const ADMIN_DANGER_BUTTON =
  'inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-error/40 px-5 text-label-lg text-error transition-colors hover:bg-error-container/40 disabled:cursor-not-allowed disabled:opacity-60'

/** Judul halaman admin: eyebrow, judul, keterangan, tombol aksi di kanan. */
export function AdminPageHeader({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-label-sm tracking-[0.18em] text-primary-container uppercase">{eyebrow}</p>
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex max-w-3xl flex-col gap-2">
          <h1 className="text-[30px] leading-tight font-extrabold tracking-tight text-on-surface sm:text-[36px]">{title}</h1>
          <p className="text-body-md text-on-surface-variant">{description}</p>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </div>
  )
}

/** Kartu angka ringkas (dapat diklik untuk menyaring). */
export function MetricCard({
  label,
  value,
  context,
  icon,
  active = false,
  onClick,
}: {
  label: string
  value: ReactNode
  context: string
  icon: string
  active?: boolean
  onClick?: () => void
}) {
  const body = (
    <>
      <span className="flex items-center justify-between gap-2">
        <span className="text-body-sm text-on-surface-variant">{label}</span>
        <Icon name={icon} className="text-[20px] text-primary-container" />
      </span>
      <span className="text-[28px] leading-none font-bold tracking-tight text-on-surface">{value}</span>
      <span className="text-body-sm text-primary-container">{context}</span>
    </>
  )
  const className = `${ADMIN_CARD} flex min-w-0 flex-col gap-3 overflow-hidden p-5 text-left transition-all ${
    active ? 'ring-2 ring-primary-container' : ''
  } ${onClick ? 'hover:border-primary-container/60 hover:shadow-md' : ''}`
  return onClick ? (
    <button type="button" onClick={onClick} aria-pressed={active} className={className}>
      {body}
    </button>
  ) : (
    <div className={className}>{body}</div>
  )
}

/** Kotak informasi krem (gaya "Information notice" di desain). */
export function AdminNotice({ title, children, tone = 'info' }: { title: string; children: ReactNode; tone?: 'info' | 'warning' }) {
  return (
    <div className={`flex items-start gap-3 rounded-xl p-4 ${tone === 'warning' ? 'bg-error-container/30' : 'bg-primary-fixed/35'}`}>
      <Icon name={tone === 'warning' ? 'warning' : 'info'} className={`mt-0.5 shrink-0 text-[20px] ${tone === 'warning' ? 'text-error' : 'text-primary-container'}`} />
      <div className="flex flex-col gap-1 text-body-sm">
        <p className={`text-label-md ${tone === 'warning' ? 'text-error' : 'text-primary'}`}>{title}</p>
        <div className="text-on-surface-variant">{children}</div>
      </div>
    </div>
  )
}

/** Input cari dengan ikon. */
export function AdminSearch({ id, value, onChange, placeholder }: { id: string; value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <label htmlFor={id} className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest px-3 focus-within:border-primary-container focus-within:ring-2 focus-within:ring-primary-container/20">
      <Icon name="search" className="text-[20px] text-primary-container" />
      <span className="sr-only">{placeholder}</span>
      <input
        id={id}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-full min-w-0 flex-1 bg-transparent text-body-md text-on-surface outline-none placeholder:text-outline"
      />
    </label>
  )
}
