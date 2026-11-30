interface IconProps {
  /** Nama ikon Material Symbols, mis. 'photo_camera'. */
  name: string
  className?: string
}

/** Ikon dekoratif: disembunyikan dari pembaca layar, beri aria-label pada tombol/link-nya. */
export function Icon({ name, className = '' }: IconProps) {
  return (
    <span aria-hidden="true" className={`material-symbols-outlined select-none ${className}`}>
      {name}
    </span>
  )
}
