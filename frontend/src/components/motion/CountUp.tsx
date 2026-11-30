import { useRef } from 'react'
import { gsap, prefersReducedMotion, useGSAP } from '../../lib/motion'

/** Angka naik saat terlihat, mis. "50rb+". Teks akhir selalu sama persis dengan `value`. */
export function CountUp({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null)

  useGSAP(
    () => {
      const element = ref.current
      const match = /^(\d+)(.*)$/.exec(value)
      if (!element || !match || prefersReducedMotion()) return
      const [, digits, suffix] = match
      const counter = { current: 0 }
      element.textContent = `0${suffix}`
      gsap.to(counter, {
        current: Number(digits),
        duration: 1.4,
        ease: 'power2.out',
        scrollTrigger: { trigger: element, start: 'top 92%', once: true },
        onUpdate: () => {
          element.textContent = `${Math.round(counter.current)}${suffix}`
        },
      })
      return () => {
        element.textContent = value
      }
    },
    { dependencies: [value], revertOnUpdate: true },
  )

  return (
    <span className="tabular-nums">
      <span className="sr-only">{value}</span>
      <span ref={ref} aria-hidden="true">
        {value}
      </span>
    </span>
  )
}
