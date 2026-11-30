import { useRef } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { gsap, prefersReducedMotion, useGSAP } from '../../lib/motion'

interface ParallaxProps {
  className?: string
  style?: CSSProperties
  children?: ReactNode
  /** Pergeseran total (px) selama induknya melewati layar. Negatif = naik lebih cepat. */
  distance: number
}

/** Bergeser pelan mengikuti scroll untuk memberi kedalaman. Hanya di layar lebar. */
export function Parallax({ className, style, children, distance }: ParallaxProps) {
  const ref = useRef<HTMLDivElement>(null)

  useGSAP(() => {
    const element = ref.current
    if (!element || prefersReducedMotion() || window.innerWidth < 768) return
    gsap.to(element, {
      y: distance,
      ease: 'none',
      scrollTrigger: { trigger: element.parentElement, start: 'clamp(top bottom)', end: 'bottom top', scrub: true },
    })
  })

  return (
    <div ref={ref} aria-hidden={children ? undefined : true} className={className} style={style}>
      {children}
    </div>
  )
}
