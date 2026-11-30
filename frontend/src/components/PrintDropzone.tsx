import { useRef, useState } from 'react'
import type { DragEvent } from 'react'
import { Icon } from './Icon'
import { MAX_FILES_PER_ITEM, MAX_PRINT_FILE_MB, PRINT_FILE_ACCEPT } from '../lib/printing'

interface PrintDropzoneProps {
  onFiles: (files: File[]) => void
  /** Sisa slot file untuk item yang dipilih (maks 20 per item). */
  remaining: number
  disabled?: boolean
}

/** Area tarik & lepas + tombol pilih file. Validasi dilakukan oleh halaman (validatePrintFile). */
export function PrintDropzone({ onFiles, remaining, disabled = false }: PrintDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const isBlocked = disabled || remaining <= 0

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    if (!isBlocked) setIsDragging(true)
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDragging(false)
    if (isBlocked) return
    const files = Array.from(event.dataTransfer.files)
    if (files.length > 0) onFiles(files)
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed px-5 py-10 text-center transition-colors ${
        isBlocked
          ? 'border-outline-variant/50 bg-surface-container-low/40 opacity-70'
          : isDragging
            ? 'border-primary bg-primary-fixed/30'
            : 'border-primary-container/40 bg-surface-container-low/60'
      }`}
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-container-lowest text-primary shadow-sm">
        <Icon name="cloud_upload" className="text-[30px]" />
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-headline-sm text-on-surface">
          {isDragging ? 'Lepaskan file di sini' : 'Tarik File ke Sini atau Pilih dari Perangkat'}
        </p>
        <p className="text-body-sm text-on-surface-variant">
          JPG, JPEG, PNG • Maksimal {MAX_PRINT_FILE_MB} MB per file • Hingga {MAX_FILES_PER_ITEM} file per item
        </p>
      </div>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={isBlocked}
        className="mt-1 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-6 text-label-lg text-on-primary shadow-md shadow-primary/20 transition-all hover:-translate-y-0.5 hover:bg-primary-container disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Icon name="add" className="text-[20px]" />
        Tambah File
      </button>
      <span className="text-label-sm text-outline" aria-live="polite">
        {disabled
          ? 'Unggah file tidak tersedia untuk pesanan ini.'
          : remaining <= 0
            ? `Batas ${MAX_FILES_PER_ITEM} file untuk item ini sudah tercapai.`
            : `Sisa ${remaining} file lagi untuk item ini.`}
      </span>
      <input
        ref={inputRef}
        type="file"
        accept={PRINT_FILE_ACCEPT}
        multiple
        hidden
        aria-label="Pilih file untuk dicetak"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? [])
          // Kosongkan agar file yang sama bisa dipilih lagi setelah dihapus.
          event.target.value = ''
          if (files.length > 0) onFiles(files)
        }}
      />
    </div>
  )
}
