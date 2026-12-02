import { Icon } from './Icon'

/** Kotak pesan hasil simpan: sukses (hijau) atau gagal (merah). */
export function FormFeedback({ success, error }: { success?: string | null; error?: string | null }) {
  if (error) {
    return (
      <p role="alert" className="alert-in flex items-start gap-2 rounded-xl bg-error-container/40 p-3 text-body-sm text-error">
        <Icon name="error" className="mt-0.5 shrink-0 text-[18px]" />
        {error}
      </p>
    )
  }
  if (success) {
    return (
      <p role="status" className="flex items-start gap-2 rounded-xl bg-secondary-container/30 p-3 text-body-sm text-on-surface">
        <Icon name="task_alt" className="mt-0.5 shrink-0 text-[18px] text-secondary" />
        {success}
      </p>
    )
  }
  return null
}

/** Ikon putar + teks untuk tombol yang sedang memproses. */
export function BusyLabel({ busy, idle, busyText = 'Menyimpan…' }: { busy: boolean; idle: string; busyText?: string }) {
  return busy ? (
    <>
      <Icon name="progress_activity" className="animate-spin text-[18px]" />
      <span>{busyText}</span>
    </>
  ) : (
    <span>{idle}</span>
  )
}
