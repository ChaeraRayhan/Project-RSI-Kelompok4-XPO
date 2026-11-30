import type { ReactNode } from 'react'
import { Icon } from './Icon'

interface AuthShellProps {
  /** Lencana kecil di kiri atas, mis. "Pemulihan Akun". */
  badge: string
  /** Judul besar kolom kiri (boleh memakai <br />). */
  heading: ReactNode
  intro: string
  /** Isi tambahan kolom kiri (mis. langkah-langkah). */
  aside?: ReactNode
  /** Kartu kanan. */
  cardIcon: string
  cardTitle: string
  cardSubtitle: string
  children: ReactNode
}

/** Tata letak dua kolom yang sama dengan halaman Login: sambutan di kiri, kartu formulir di kanan. */
export function AuthShell({ badge, heading, intro, aside, cardIcon, cardTitle, cardSubtitle, children }: AuthShellProps) {
  return (
    <section className="relative w-full overflow-hidden py-10 lg:py-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 -left-20 h-96 w-96 rounded-full bg-primary-container/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-0 h-80 w-80 rounded-full bg-secondary-container/30 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-margin-mobile sm:px-margin">
        <div className="grid grid-cols-1 items-center gap-space-xl lg:grid-cols-2 lg:gap-gutter">
          <div className="flex flex-col items-start justify-center py-4 lg:pr-8">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-outline-variant/40 bg-surface-container-high px-3.5 py-1.5 shadow-sm">
              <Icon name="stars" className="text-[18px] text-primary" />
              <span className="text-label-sm font-bold tracking-wider text-primary uppercase">{badge}</span>
            </div>
            <h1 className="mb-6 text-[34px] leading-[1.15] font-extrabold tracking-tight text-on-surface sm:text-[42px] lg:text-[46px]">
              {heading}
            </h1>
            <p className="max-w-xl text-[15px] leading-relaxed text-on-surface-variant sm:text-body-lg">{intro}</p>
            {aside}
          </div>

          <div className="mx-auto w-full max-w-xl lg:max-w-none">
            <div className="relative rounded-2xl border border-surface-container-high/50 bg-surface-container-lowest p-6 shadow-xl sm:p-8">
              <div className="mb-6 flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary shadow-md">
                  <Icon name={cardIcon} className="text-[26px]" />
                </div>
                <div>
                  <h2 className="text-headline-lg-mobile leading-tight text-on-surface sm:text-headline-lg">{cardTitle}</h2>
                  <p className="text-body-sm text-on-surface-variant">{cardSubtitle}</p>
                </div>
              </div>
              {children}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/** Langkah bernomor di kolom kiri (mis. alur pemulihan akun). */
export function AuthSteps({ steps }: { steps: { title: string; body: string }[] }) {
  return (
    <ol className="mt-8 flex w-full max-w-xl flex-col gap-3">
      {steps.map((step, index) => (
        <li key={step.title} className="flex items-start gap-3 rounded-xl bg-surface-container-lowest/70 p-3 shadow-sm">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-fixed/60 text-label-md font-bold text-primary">
            {index + 1}
          </span>
          <span className="flex flex-col">
            <span className="text-label-lg text-on-surface">{step.title}</span>
            <span className="text-body-sm text-on-surface-variant">{step.body}</span>
          </span>
        </li>
      ))}
    </ol>
  )
}

export const AUTH_SUBMIT_CLASS =
  'mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary-container text-label-lg font-semibold text-on-primary shadow-md transition-all hover:bg-primary active:scale-[0.99] disabled:cursor-wait disabled:opacity-70'

export const AUTH_SECONDARY_CLASS =
  'flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-primary-container/40 text-label-lg text-primary transition-colors hover:bg-primary-fixed/30 disabled:cursor-not-allowed disabled:opacity-60'
