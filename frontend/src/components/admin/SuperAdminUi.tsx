import type { ReactNode } from 'react'
import { Icon } from '../Icon'
import { ACCOUNT_STATUS_LABELS, ACCOUNT_STATUS_TONES, LOG_TONE_CLASSES, ROLE_SHORT_LABELS, logActionInfo } from '../../lib/superAdmin'
import type { UserRole } from '../../types/auth'
import type { AccountStatus } from '../../types/superAdmin'

/** Chip aktivitas log (ikon + label Indonesia, warna sesuai jenis). */
export function LogActionChip({ action }: { action: string }) {
  const info = logActionInfo(action)
  return (
    <span
      title={action}
      className={`inline-flex max-w-full items-center gap-1 rounded-full px-2.5 py-1 text-label-sm font-semibold whitespace-nowrap ${LOG_TONE_CLASSES[info.tone]}`}
    >
      <Icon name={info.icon} className="text-[14px]" />
      <span className="truncate">{info.label}</span>
    </span>
  )
}

export function AccountStatusChip({ status }: { status: AccountStatus }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-label-sm font-semibold ${ACCOUNT_STATUS_TONES[status]}`}>
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${status === 'aktif' ? 'bg-secondary' : 'bg-error'}`} />
      {ACCOUNT_STATUS_LABELS[status]}
    </span>
  )
}

export function RoleChip({ role }: { role: UserRole }) {
  const tone = role === 'super_admin' ? 'bg-primary-container text-on-primary' : role === 'admin' ? 'bg-primary-fixed/50 text-primary' : 'bg-surface-container-high text-on-surface-variant'
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-label-sm font-semibold whitespace-nowrap ${tone}`}>{ROLE_SHORT_LABELS[role]}</span>
}

/** Panel putih bertajuk (gaya "Panel" di desain: judul + isi). */
export function AdminPanel({
  title,
  description,
  action,
  children,
  id,
  className = '',
}: {
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
  id?: string
  className?: string
}) {
  const headingId = id ? `${id}-judul` : undefined
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={`flex min-w-0 scroll-mt-24 flex-col gap-5 rounded-2xl border border-outline-variant/40 bg-surface-container-lowest p-5 shadow-sm sm:p-6 ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id={headingId} className="text-headline-md text-on-surface">
            {title}
          </h2>
          {description && <p className="text-body-sm text-on-surface-variant">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

/** Satu baris "label ...... nilai" (gaya "Summary line" di desain). */
export function SummaryLine({ label, value, strong = false }: { label: string; value: ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-4 text-body-md">
      <span className="text-on-surface-variant">{label}</span>
      <span className={`text-right ${strong ? 'font-bold text-on-surface' : 'font-medium text-on-surface'}`}>{value}</span>
    </div>
  )
}
