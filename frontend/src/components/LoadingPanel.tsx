import { Icon } from './Icon'

/** Tampilan tunggu singkat, mis. saat sesi login sedang dicek (GET /auth/me). */
export function LoadingPanel({ label = 'Memuat…' }: { label?: string }) {
  return (
    <div role="status" className="flex w-full flex-col items-center justify-center gap-3 py-24 text-on-surface-variant">
      <Icon name="progress_activity" className="animate-spin text-[36px] text-primary" />
      <span className="text-body-md">{label}</span>
    </div>
  )
}
