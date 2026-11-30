import { Children, cloneElement, isValidElement, useRef } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { gsap, prefersReducedMotion, useGSAP } from '../../lib/motion'

interface WordRevealProps {
  as?: 'h1' | 'h2' | 'h3' | 'p'
  className?: string
  /** Teks; boleh berisi elemen sebaris, mis. <span> berwarna atau <br />. */
  children: ReactNode
  /**
   * rise  → kata naik satu per satu ketika judul masuk layar.
   * scrub → kata menyala mengikuti posisi scroll (maju-mundur).
   * load  → sama dengan rise, tetapi langsung saat halaman dibuka (judul hero).
   */
  mode?: 'rise' | 'scrub' | 'load'
  delay?: number
}

type WithChildren = ReactElement<{ children?: ReactNode }>

/** Memecah teks per kata lewat React (bukan mengubah DOM), jadi aman saat teks berganti. */
function splitWords(node: ReactNode): ReactNode {
  return Children.map(node, (child) => {
    if (typeof child === 'string' || typeof child === 'number') {
      return String(child)
        .split(/(\s+)/)
        .filter((part) => part !== '')
        .map((part, index) =>
          /^\s+$/.test(part) ? (
            ' '
          ) : (
            <span key={index} className="word-mask">
              <span data-word className="word">
                {part}
              </span>
            </span>
          ),
        )
    }
    if (isValidElement(child)) {
      const element = child as WithChildren
      if (element.props.children === undefined) return element
      return cloneElement(element, undefined, splitWords(element.props.children))
    }
    return child
  })
}

function textOf(node: ReactNode): string {
  return Children.toArray(node)
    .map((child) => (isValidElement(child) ? textOf((child as WithChildren).props.children) : String(child)))
    .join('')
}

/** Judul yang muncul per kata (GSAP + ScrollTrigger). */
export function WordReveal({ as: Tag = 'h2', className, children, mode = 'rise', delay = 0 }: WordRevealProps) {
  const ref = useRef<HTMLHeadingElement>(null)

  useGSAP(
    () => {
      const element = ref.current
      if (!element || prefersReducedMotion()) return
      const words = element.querySelectorAll('[data-word]')
      if (words.length === 0) return
      if (mode === 'scrub') {
        // clamp(): judul di dekat akhir halaman tetap bisa menyala penuh.
        gsap.fromTo(
          words,
          { opacity: 0.16 },
          {
            opacity: 1,
            ease: 'none',
            stagger: 0.12,
            scrollTrigger: { trigger: element, start: 'top 88%', end: 'clamp(top 48%)', scrub: 0.5 },
          },
        )
        return
      }
      gsap.from(words, {
        yPercent: 120,
        duration: 0.9,
        ease: 'power4.out',
        stagger: 0.05,
        delay,
        scrollTrigger: mode === 'load' ? undefined : { trigger: element, start: 'top 90%', once: true },
      })
    },
    { scope: ref, dependencies: [textOf(children), mode], revertOnUpdate: true },
  )

  return (
    <Tag ref={ref} className={className}>
      {splitWords(children)}
    </Tag>
  )
}
