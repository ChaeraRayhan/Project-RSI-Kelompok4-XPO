import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'

/*
 * Aturan gerak situs (satu sumber supaya semua animasi terasa seragam).
 * Pembagian tugas:
 *   GSAP + ScrollTrigger → gerak yang dipicu scroll (judul per kata, kartu muncul, parallax).
 *   Motion               → gerak komponen (pop-up, menu, keranjang, daftar yang berubah).
 *   Lenis                → scroll halus (lihat components/motion/SmoothScroll.tsx).
 *   CSS (index.css)      → kartu terangkat, tombol ditekan, panah bergeser.
 */
gsap.registerPlugin(ScrollTrigger, useGSAP)

export { gsap, ScrollTrigger, useGSAP }

/** Kurva "cepat lalu mengendap" untuk Motion. */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const

export const SPRING_SOFT = { type: 'spring', stiffness: 380, damping: 32 } as const

/** Pengguna meminta gerak dikurangi di pengaturan perangkatnya. */
export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
