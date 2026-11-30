import type Lenis from 'lenis'

/*
 * Pintu tunggal untuk menggerakkan scroll. Bila Lenis aktif, perintah scroll harus lewat Lenis
 * supaya tidak berebut posisi dengan scroll bawaan browser.
 */
let lenis: Lenis | null = null
let lockCount = 0
let overflowBeforeLock = ''

export function setLenis(instance: Lenis | null) {
  lenis = instance
  if (instance && lockCount > 0) instance.stop()
}

/** Langsung ke atas tanpa animasi (pindah halaman). */
export function jumpToTop() {
  if (lenis) lenis.scrollTo(0, { immediate: true, force: true })
  else window.scrollTo(0, 0)
}

/** Ke atas dengan animasi (ganti halaman daftar). */
export function scrollToTop() {
  if (lenis) lenis.scrollTo(0)
  else window.scrollTo({ top: 0, behavior: 'smooth' })
}

/** Ke elemen dengan animasi; scroll-margin & scroll-padding tetap dihormati. */
export function scrollToElement(element: Element | null | undefined) {
  if (!element) return
  if (!lenis) {
    element.scrollIntoView({ behavior: 'smooth', block: 'start' })
    return
  }
  const margin = parseFloat(getComputedStyle(element).scrollMarginTop) || 0
  const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
  lenis.scrollTo(Math.max(0, element.getBoundingClientRect().top + window.scrollY - margin - padding))
}

/** Kunci scroll halaman saat pop-up terbuka. Aman dipanggil bertumpuk; panggil hasilnya untuk membuka. */
export function lockScroll(): () => void {
  if (lockCount === 0) {
    overflowBeforeLock = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    lenis?.stop()
  }
  lockCount += 1
  let released = false
  return () => {
    if (released) return
    released = true
    lockCount -= 1
    if (lockCount === 0) {
      document.body.style.overflow = overflowBeforeLock
      lenis?.start()
    }
  }
}
