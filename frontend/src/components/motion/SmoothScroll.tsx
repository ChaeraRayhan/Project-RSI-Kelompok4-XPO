import { useEffect } from 'react'
import Lenis from 'lenis'
import { useLocation } from 'react-router-dom'
import { ScrollTrigger, gsap, prefersReducedMotion } from '../../lib/motion'
import { setLenis } from '../../lib/smoothScroll'

/**
 * Scroll halus (Lenis) yang disinkronkan dengan GSAP ScrollTrigger.
 * Tidak aktif di panel admin (layar kerja dengan banyak tabel) dan saat pengguna meminta gerak dikurangi.
 * Layar sentuh tetap memakai scroll bawaan perangkat.
 * Area scroll sendiri (pop-up, daftar panjang) diberi atribut data-lenis-prevent.
 */
export function SmoothScroll() {
  const isAdmin = useLocation().pathname.startsWith('/admin')

  useEffect(() => {
    if (isAdmin || prefersReducedMotion()) return
    const lenis = new Lenis({ lerp: 0.11 })
    const raf = (time: number) => lenis.raf(time * 1000)
    lenis.on('scroll', ScrollTrigger.update)
    gsap.ticker.add(raf)
    gsap.ticker.lagSmoothing(0)
    setLenis(lenis)
    return () => {
      setLenis(null)
      gsap.ticker.remove(raf)
      gsap.ticker.lagSmoothing(500, 33)
      lenis.destroy()
    }
  }, [isAdmin])

  // Tinggi halaman berubah setelah data API / gambar masuk → posisi pemicu scroll dihitung ulang.
  useEffect(() => {
    let timer = 0
    let lastHeight = document.body.offsetHeight
    const observer = new ResizeObserver(() => {
      if (document.body.offsetHeight === lastHeight) return
      lastHeight = document.body.offsetHeight
      window.clearTimeout(timer)
      timer = window.setTimeout(() => ScrollTrigger.refresh(), 150)
    })
    observer.observe(document.body)
    return () => {
      window.clearTimeout(timer)
      observer.disconnect()
    }
  }, [])

  return null
}
