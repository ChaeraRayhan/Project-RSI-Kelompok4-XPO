import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { EASE_OUT, SPRING_SOFT } from '../../lib/motion'
import { lockScroll } from '../../lib/smoothScroll'

interface DialogFrameProps {
  onClose: () => void
  role: 'dialog' | 'alertdialog'
  labelledBy: string
  describedBy?: string
  backdropClassName: string
  panelClassName: string
  children: ReactNode
}

/**
 * Latar + panel pop-up dengan animasi masuk/keluar. Pasang di dalam <AnimatePresence>.
 * Escape & klik latar menutup, fokus dipindah ke panel lalu dikembalikan, scroll halaman dikunci.
 */
export function DialogFrame({
  onClose,
  role,
  labelledBy,
  describedBy,
  backdropClassName,
  panelClassName,
  children,
}: DialogFrameProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  // Simpan onClose terbaru di ref supaya efek di bawah tidak berjalan ulang setiap render.
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current()
    }
    window.addEventListener('keydown', handleKeyDown)
    panelRef.current?.focus({ preventScroll: true })
    const unlock = lockScroll()
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      unlock()
      // Hanya kembalikan fokus bila belum dipindah ke tempat lain.
      const active = document.activeElement
      if (previousFocus?.isConnected && (!active || active === document.body)) {
        previousFocus.focus({ preventScroll: true })
      }
    }
  }, [])

  return (
    <motion.div
      className={backdropClassName}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.16 } }}
      transition={{ duration: 0.22, ease: EASE_OUT }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <motion.div
        ref={panelRef}
        role={role}
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        data-lenis-prevent
        className={panelClassName}
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.98, transition: { duration: 0.16 } }}
        transition={SPRING_SOFT}
      >
        {children}
      </motion.div>
    </motion.div>
  )
}
