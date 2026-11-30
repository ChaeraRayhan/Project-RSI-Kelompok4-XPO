import { useRef } from 'react'
import type { ReactNode } from 'react'
import { ScrollTrigger, gsap, prefersReducedMotion, useGSAP } from '../../lib/motion'

interface RevealProps {
  as?: 'div' | 'ul' | 'dl'
  className?: string
  children: ReactNode
  /** Jarak naik (px). */
  y?: number
  delay?: number
}

/**
 * Anak langsung muncul berurutan saat masuk layar. Gaya sementara dihapus setelah selesai,
 * sehingga efek hover kartu tidak terganggu.
 */
export function Reveal({ as = 'div', className, children, y = 28, delay = 0 }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null)
  const Tag = as as 'div'

  useGSAP(
    (_context, contextSafe) => {
      const items = ref.current ? Array.from(ref.current.children) : []
      if (items.length === 0 || !contextSafe || prefersReducedMotion()) return
      gsap.set(items, { opacity: 0, y })
      ScrollTrigger.batch(items, {
        start: 'top 92%',
        once: true,
        onEnter: contextSafe((batch: Element[]) => {
          gsap.to(batch, {
            opacity: 1,
            y: 0,
            delay,
            duration: 0.8,
            ease: 'power3.out',
            stagger: 0.08,
            overwrite: true,
            clearProps: 'opacity,transform',
          })
        }),
      })
    },
    { scope: ref },
  )

  return (
    <Tag ref={ref} className={className}>
      {children}
    </Tag>
  )
}
