import { useEffect, useId, useRef, useState } from 'react'
import { Icon } from '../Icon'
import { ADMIN_IMAGE_ACCEPT } from '../../lib/admin'
import { validateImageFile } from '../../lib/validation'

interface ImagePickerProps {
  /** Gambar yang tersimpan di server (mode ubah). */
  currentUrl: string | null
  file: File | null
  onChange: (file: File | null) => void
  maxMb: number
  error?: string
  onError: (message: string | undefined) => void
  label: string
  aspect?: 'square' | 'wide'
}

/** Pratinjau + pilih/ganti gambar (JPG/PNG, batas ukuran dari backend). */
export function ImagePicker({ currentUrl, file, onChange, maxMb, error, onError, label, aspect = 'wide' }: ImagePickerProps) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)

  useEffect(() => {
    if (!file) {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  function choose(next: File | undefined) {
    if (!next) return
    const message = validateImageFile(next, maxMb)
    onError(message)
    if (!message) onChange(next)
    if (inputRef.current) inputRef.current.value = ''
  }

  const shown = preview ?? currentUrl
  return (
    <div className="flex flex-col gap-3">
      <span className="text-label-md text-on-surface">{label}</span>
      <div
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault()
          choose(event.dataTransfer.files[0])
        }}
        className={`relative flex items-center justify-center overflow-hidden rounded-xl border-2 border-dashed bg-surface-container-low ${
          aspect === 'square' ? 'aspect-square' : 'aspect-[4/3]'
        } ${error ? 'border-error' : 'border-outline-variant'}`}
      >
        {shown ? (
          <img src={shown} alt={`Pratinjau ${label.toLowerCase()}`} className="h-full w-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-1 p-4 text-center text-body-sm text-on-surface-variant">
            <Icon name="add_photo_alternate" className="text-[32px] text-outline" />
            Tarik gambar ke sini
          </span>
        )}
        {file && (
          <span className="absolute top-2 left-2 rounded-full bg-primary-container px-2 py-0.5 text-label-sm text-on-primary">Baru</span>
        )}
      </div>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ADMIN_IMAGE_ACCEPT}
        className="sr-only"
        aria-invalid={error ? true : undefined}
        onChange={(event) => choose(event.target.files?.[0])}
      />
      <div className="flex flex-wrap gap-2">
        <label
          htmlFor={inputId}
          className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest px-4 text-label-md text-on-surface hover:bg-surface-container-low"
        >
          <Icon name="upload" className="text-[18px]" />
          {shown ? 'Ganti Gambar' : 'Pilih Gambar'}
        </label>
        {file && (
          <button
            type="button"
            onClick={() => {
              onChange(null)
              onError(undefined)
            }}
            className="inline-flex h-10 items-center rounded-xl px-3 text-label-md text-on-surface-variant hover:text-error"
          >
            Batalkan Ganti
          </button>
        )}
      </div>
      {error ? (
        <p role="alert" className="text-body-sm text-error">
          {error}
        </p>
      ) : (
        <p className="text-body-sm text-on-surface-variant">JPG, JPEG, atau PNG, maksimal {maxMb} MB.</p>
      )}
    </div>
  )
}
