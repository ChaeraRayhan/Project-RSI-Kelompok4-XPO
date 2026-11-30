import { Icon } from './Icon'
import { MAX_PRINT_COPIES, MIN_PRINT_COPIES, clampCopies, formatFileSize } from '../lib/printing'
import type { DraftPrintFile } from '../lib/printing'

interface PrintFileCardProps {
  draft: DraftPrintFile
  onChangeCopies: (key: string, copies: number) => void
  onRemove: (key: string) => void
  /** Pesan gagal unggah dari backend untuk file ini. */
  error?: string
  /** true selama proses unggah berjalan. */
  disabled?: boolean
}

const STEP_BUTTON =
  'flex h-7 w-7 items-center justify-center rounded-md text-secondary transition-colors hover:bg-surface-container hover:text-primary disabled:cursor-not-allowed disabled:opacity-40'

/** Satu file yang dipilih user (belum diunggah). Pratinjau memakai URL lokal browser. */
export function PrintFileCard({ draft, onChangeCopies, onRemove, error, disabled = false }: PrintFileCardProps) {
  const name = draft.file.name

  return (
    <li
      className={`flex flex-col overflow-hidden rounded-xl border bg-surface-container-lowest ${
        error ? 'border-error' : 'border-surface-container-high'
      }`}
    >
      <div className="relative aspect-[4/3] bg-surface-container-low">
        <img src={draft.previewUrl} alt={`Pratinjau ${name}`} className="h-full w-full object-cover" />
        <button
          type="button"
          onClick={() => onRemove(draft.key)}
          disabled={disabled}
          aria-label={`Hapus ${name}`}
          className="absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-lg bg-surface-container-lowest/90 text-outline shadow-sm backdrop-blur-md transition-colors hover:text-error"
        >
          <Icon name="delete" className="text-[18px]" />
        </button>
      </div>
      <div className="flex flex-col gap-2 p-3">
        <div className="min-w-0">
          <p className="truncate text-label-md text-on-surface" title={name}>
            {name}
          </p>
          <p className="text-label-sm text-outline">{formatFileSize(draft.file.size)}</p>
          {error ? (
            <p role="alert" className="flex items-start gap-1 text-label-sm text-error">
              <Icon name="error" className="mt-px shrink-0 text-[14px]" />
              {error}
            </p>
          ) : (
            <p className="flex items-center gap-1 text-label-sm text-secondary">
              <Icon name="check_circle" className="text-[14px]" />
              Siap diunggah
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-label-sm text-on-surface-variant">Jumlah cetak</span>
          <div className="inline-flex items-center gap-1 rounded-lg bg-surface-container-low px-1 py-0.5">
            <button
              type="button"
              onClick={() => onChangeCopies(draft.key, draft.jumlahCetak - 1)}
              disabled={disabled || draft.jumlahCetak <= MIN_PRINT_COPIES}
              aria-label={`Kurangi jumlah cetak ${name}`}
              className={STEP_BUTTON}
            >
              <Icon name="remove" className="text-[16px]" />
            </button>
            <input
              type="number"
              inputMode="numeric"
              min={MIN_PRINT_COPIES}
              max={MAX_PRINT_COPIES}
              value={draft.jumlahCetak}
              disabled={disabled}
              onChange={(event) => onChangeCopies(draft.key, clampCopies(Number(event.target.value)))}
              aria-label={`Jumlah cetak ${name}`}
              className="w-12 [appearance:textfield] bg-transparent text-center text-label-md font-semibold text-on-surface focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
            <button
              type="button"
              onClick={() => onChangeCopies(draft.key, draft.jumlahCetak + 1)}
              disabled={disabled || draft.jumlahCetak >= MAX_PRINT_COPIES}
              aria-label={`Tambah jumlah cetak ${name}`}
              className={STEP_BUTTON}
            >
              <Icon name="add" className="text-[16px]" />
            </button>
          </div>
        </div>
      </div>
    </li>
  )
}
