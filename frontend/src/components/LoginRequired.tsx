import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from './Icon'
import { ROUTES, pageLabelOf } from '../lib/navigation'

export type LoginRequiredReason = 'login' | 'forbidden'

interface LoginRequiredProps {
  open: boolean
  onClose: () => void
  /**
   * 'login'     → belum masuk (backend akan membalas 401).
   * 'forbidden' → sudah masuk tapi role tidak diizinkan, mis. admin membuka Keranjang (403).
   */
  reason?: LoginRequiredReason
  /** Halaman yang ingin dibuka; dibawa sebagai ?redirect= agar kembali ke sana setelah login. */
  redirectTo?: string
  /** Kalimat aksi, mis. "memesan produk". Default: "membuka halaman {nama}". */
  action?: string
}

/*
 * Peringatan "harus masuk" berbentuk pop-up di tengah layar, latar halaman diburamkan.
 * Halaman yang sedang dibuka TIDAK diganti: user tetap di halaman asal, lalu memilih
 * Masuk (→ /login) atau Daftar (→ /registrasi). Dipanggil lewat useLoginPrompt().
 */
export function LoginRequired({ open, onClose, reason = 'login', redirectTo, action }: LoginRequiredProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current()
    }
    window.addEventListener('keydown', handleKeyDown)
    panelRef.current?.focus()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [open])

  if (!open) return null

  const pageLabel = redirectTo ? pageLabelOf(redirectTo) : undefined
  const actionText = action ?? (pageLabel ? `membuka halaman ${pageLabel}` : 'melanjutkan')
  const query = redirectTo ? `?redirect=${encodeURIComponent(redirectTo)}` : ''
  const isForbidden = reason === 'forbidden'

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-inverse-surface/40 p-4 backdrop-blur-md"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="login-required-title"
        aria-describedby="login-required-desc"
        tabIndex={-1}
        className="relative w-full max-w-md rounded-2xl border border-surface-container-high/50 bg-surface-container-lowest p-6 text-center shadow-2xl outline-none sm:p-8"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full bg-surface-container-low text-secondary transition-colors hover:bg-surface-container hover:text-on-surface"
        >
          <Icon name="close" className="text-[20px]" />
        </button>

        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-container text-on-primary shadow-md">
          <Icon name={isForbidden ? 'block' : 'lock'} className="text-[28px]" />
        </div>

        <h2 id="login-required-title" className="text-headline-lg-mobile text-on-surface sm:text-headline-lg">
          {isForbidden ? 'Akses Tidak Tersedia' : 'Silakan Masuk Terlebih Dahulu'}
        </h2>
        <p id="login-required-desc" className="mt-2 text-body-md text-on-surface-variant">
          {isForbidden
            ? 'Peran akun Anda tidak memiliki izin untuk membuka halaman ini. Hubungi Super Admin bila Anda memerlukan akses.'
            : `Masuk atau daftar akun untuk ${actionText}.`}
        </p>

        <div className="mt-6 flex flex-col gap-3">
          {isForbidden ? (
            <button
              type="button"
              onClick={onClose}
              className="flex h-11 w-full items-center justify-center rounded-xl bg-primary-container text-label-lg font-semibold text-on-primary shadow-md transition-all hover:bg-primary"
            >
              Mengerti
            </button>
          ) : (
            <>
              <Link
                to={`${ROUTES.login}${query}`}
                onClick={onClose}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary-container text-label-lg font-semibold text-on-primary shadow-md transition-all hover:bg-primary"
              >
                <Icon name="login" className="text-[18px]" />
                Masuk
              </Link>
              <Link
                to={ROUTES.register}
                onClick={onClose}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-surface-container text-label-lg font-semibold text-primary-container transition-colors hover:bg-surface-container-high"
              >
                <Icon name="person_add" className="text-[18px]" />
                Daftar Akun Baru
              </Link>
              <button
                type="button"
                onClick={onClose}
                className="mt-1 text-label-md text-on-surface-variant transition-colors hover:text-primary-container"
              >
                Nanti saja
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
