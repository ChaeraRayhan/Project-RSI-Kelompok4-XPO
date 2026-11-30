import type { ReactNode } from 'react'
import { Icon } from './Icon'
import { inputClass } from '../lib/styles'

interface TextFieldProps {
  id: string
  label: string
  icon: string
  value: string
  onChange: (value: string) => void
  type?: 'text' | 'email' | 'tel' | 'password'
  placeholder?: string
  required?: boolean
  /** Teks kecil atau link di kanan label, mis. "Sesuai KTP" atau "Lupa Kata Sandi?". */
  hint?: ReactNode
  error?: string
  autoComplete?: string
  inputMode?: 'text' | 'email' | 'tel' | 'numeric'
  maxLength?: number
  /** Textarea bila diisi jumlah baris. */
  rows?: number
  /** Elemen di sisi kanan input, mis. tombol lihat password. */
  trailing?: ReactNode
  /** Hanya bisa dibaca (mis. email di Profil). */
  readOnly?: boolean
  /** Teks bantuan kecil di bawah input (tidak tampil bila ada error). */
  description?: string
}

/** Input berlabel dengan ikon di kiri dan pesan error di bawahnya. */
export function TextField({
  id,
  label,
  icon,
  value,
  onChange,
  type = 'text',
  placeholder,
  required = false,
  hint,
  error,
  autoComplete,
  inputMode,
  maxLength,
  rows,
  trailing,
  readOnly = false,
  description,
}: TextFieldProps) {
  const errorId = `${id}-error`
  const descriptionId = `${id}-description`
  const describedBy = error ? errorId : description ? descriptionId : undefined
  const sharedProps = {
    id,
    name: id,
    value,
    placeholder,
    maxLength,
    autoComplete,
    readOnly,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
  }
  const readOnlyClass = readOnly ? 'cursor-not-allowed opacity-70' : ''

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-label-lg text-on-surface">
          {label}
          {required && (
            <span className="text-error" aria-hidden="true">
              {' '}
              *
            </span>
          )}
        </label>
        {typeof hint === 'string' ? <span className="text-body-sm text-outline">{hint}</span> : hint}
      </div>

      <div className={`relative flex ${rows ? 'items-start' : 'items-center'}`}>
        <Icon
          name={icon}
          className={`pointer-events-none absolute left-3 text-[20px] ${error ? 'text-error' : 'text-outline'} ${
            rows ? 'top-3' : ''
          }`}
        />
        {rows ? (
          <textarea
            {...sharedProps}
            rows={rows}
            onChange={(event) => onChange(event.target.value)}
            className={`${inputClass(Boolean(error))} ${readOnlyClass} resize-none py-2.5 pr-4 pl-10`}
          />
        ) : (
          <input
            {...sharedProps}
            type={type}
            inputMode={inputMode}
            onChange={(event) => onChange(event.target.value)}
            className={`${inputClass(Boolean(error))} ${readOnlyClass} h-11 pl-10 ${trailing ? 'pr-11' : 'pr-4'}`}
          />
        )}
        {trailing}
      </div>

      {!error && description && (
        <p id={descriptionId} className="text-body-sm text-outline">
          {description}
        </p>
      )}

      {error && (
        <p id={errorId} className="flex items-center gap-1 text-body-sm text-error">
          <Icon name="error" className="text-[16px]" />
          {error}
        </p>
      )}
    </div>
  )
}
