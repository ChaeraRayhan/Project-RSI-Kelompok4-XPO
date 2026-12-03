import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Parallax } from './motion/Parallax'
import { Reveal } from './motion/Reveal'
import { WordReveal } from './motion/WordReveal'
import { IMAGES } from '../lib/images'
import { ROUTES } from '../lib/navigation'

export interface HeroStat {
  value: string
  label: string
}

interface PageHeroProps {
  /** Teks breadcrumb halaman ini, mis. "Pembayaran". */
  crumb: string
  title: string
  description: string
  /** Kotak angka di kanan (2 × 2). Ukuran kotak selalu sama di semua halaman. */
  stats?: HeroStat[]
  /** Isi lain di kanan (mis. tombol) bila tidak memakai stats. */
  aside?: ReactNode
}

/**
 * Hero SERAGAM untuk semua halaman pelanggan (Tentang Kami, Portofolio, Katalog, Percetakan, Detail Pesanan,
 * Pembayaran & Pengiriman, Status, Pembatalan, Berkas, Profil).
 * - Latar: foto asli toko (public/images/xpo-toko.jpg) dibuat buram + lapisan merah tema.
 * - Tinggi minimum, ukuran judul, deskripsi, dan kotak angka sama di semua halaman supaya rapi saat berpindah halaman.
 */
export function PageHero({ crumb, title, description, stats, aside }: PageHeroProps) {
  const right = stats ? (
    <Reveal as="dl" y={18} delay={0.25} className="grid w-full grid-cols-2 gap-3 md:w-[420px]">
      {stats.slice(0, 4).map((stat) => (
        <div
          key={stat.label}
          className="flex h-[96px] min-w-0 flex-col justify-center rounded-xl border border-white/15 bg-white/12 px-3 backdrop-blur-md sm:h-[104px] sm:px-4"
        >
          <dd className="order-first truncate text-[20px] leading-7 font-extrabold sm:text-[24px] sm:leading-8 tracking-tight text-on-primary">{stat.value}</dd>
          <dt className="mt-1 line-clamp-2 text-body-sm leading-snug text-surface-container-low">{stat.label}</dt>
        </div>
      ))}
    </Reveal>
  ) : aside ? (
    <div className="flex w-full md:w-[420px] md:justify-end">{aside}</div>
  ) : null

  return (
    <section className="relative w-full overflow-hidden bg-primary text-on-primary">
      {/* Foto toko (buram) + lapisan merah */}
      <Parallax
        distance={48}
        className="absolute -inset-x-6 -top-20 -bottom-6 scale-105 bg-cover bg-[center_45%] blur-[3px]"
        style={{ backgroundImage: `url('${IMAGES.HERO_BG}')` }}
      />
      <div aria-hidden="true" className="absolute inset-0 bg-linear-to-r from-primary/95 via-primary-container/88 to-primary-container/72" />
      <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-center gap-gutter px-margin-mobile py-10 sm:px-margin md:min-h-[320px] md:grid-cols-[minmax(0,1fr)_auto] md:py-12">
        <div className="flex min-w-0 flex-col gap-3">
          <nav aria-label="Breadcrumb" className="self-start">
            <ol className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-label-sm tracking-wider text-surface-container-low uppercase backdrop-blur-md">
              <li className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-secondary-container" aria-hidden="true" />
                <Link to={ROUTES.home} className="hover:underline">
                  Beranda
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page">{crumb}</li>
            </ol>
          </nav>
          <WordReveal as="h1" mode="load" delay={0.1} className="max-w-3xl text-display-hero-mobile tracking-tight text-on-primary sm:text-display-hero">
            {title}
          </WordReveal>
          <p className="max-w-2xl text-body-lg text-surface-container-low/95">{description}</p>
        </div>
        {right}
      </div>
    </section>
  )
}
