import { AuthLink } from '../components/AuthLink'
import { CardGridSkeleton } from '../components/CardGridSkeleton'
import { FloatingWhatsAppButton } from '../components/FloatingWhatsAppButton'
import { Icon } from '../components/Icon'
import { CountUp } from '../components/motion/CountUp'
import { Parallax } from '../components/motion/Parallax'
import { Reveal } from '../components/motion/Reveal'
import { WordReveal } from '../components/motion/WordReveal'
import { Photo } from '../components/Photo'
import { PortfolioCard } from '../components/PortfolioCard'
import { useApiData } from '../hooks/useApiData'
import { portfolioApi } from '../lib/api'
import { SERVICES } from '../data/services'
import { IMAGES } from '../lib/images'
import { ROUTES } from '../lib/navigation'
import { SITE } from '../lib/site'

/*
 * Beranda (publik).
 * - Galeri Portofolio → TERSAMBUNG: GET /portfolios?per_page=6 (publik, karya terbaru).
 * - Layanan Kami tetap teks & foto promosi dari src/data/services.ts (backend tidak menyimpan
 *   foto/harga mulai per layanan); tombolnya ke Katalog.
 * - Bagian lain (hero, statistik, keunggulan, CTA) tetap statis.
 * - WhatsApp di Beranda hanya 2: tombol melayang (FloatingWhatsAppButton) dan footer (permintaan Naila 26 Nov).
 * - Kartu galeri portofolio bisa diklik → /portofolio?karya=<id> (detail karya langsung terbuka).
 */

const FEATURE_BADGES = [
  { icon: 'groups', label: 'Foto Studio & Wisuda' },
  { icon: 'photo_library', label: 'Cetak Foto & Pas Foto' },
  { icon: 'crop_original', label: 'Pigura & Album' },
  { icon: 'print', label: 'Stiker & Print Digital' },
]

const STATS = [
  { value: '5+', label: 'Tahun Melayani Salatiga', note: 'Di Jl. Imam Bonjol, Salatiga' },
  { value: '6', label: 'Hari Operasional', note: 'Senin–Sabtu, 09.00–18.00 WIB' },
  { value: '3', label: 'Langkah Pesan Online', note: 'Pilih produk, unggah foto, bayar' },
  { value: '2', label: 'Cara Ambil Pesanan', note: 'Ambil di toko atau dikirim' },
]

const REASONS = [
  {
    icon: 'high_quality',
    title: 'Hasil Rapi',
    description:
      'Foto dicek dulu sebelum dicetak, supaya ukuran, kertas, dan jumlahnya sesuai pesanan Anda.',
    highlight: 'Dicek sebelum dicetak',
    iconClass: 'bg-primary-fixed text-primary',
    highlightClass: 'text-primary',
  },
  {
    icon: 'bolt',
    title: 'Pesan dari Rumah',
    description:
      'Unggah foto dan bayar lewat website pada jam operasional, lalu pantau status pesanan sampai siap diambil atau dikirim.',
    highlight: 'Status pesanan bisa dipantau',
    iconClass: 'bg-secondary-fixed text-secondary',
    highlightClass: 'text-secondary',
  },
  {
    icon: 'payments',
    title: 'Harga Jelas',
    description:
      'Harga setiap produk tertera di katalog, jadi Anda tahu total biayanya sebelum membayar.',
    highlight: 'Harga tertera di katalog',
    iconClass: 'bg-surface-container-high text-primary',
    highlightClass: 'text-primary',
  },
  {
    icon: 'sentiment_very_satisfied',
    title: 'Layanan Konsultasi Mudah',
    description:
      'Bingung memilih ukuran cetak atau pigura? Tanyakan langsung di toko atau lewat WhatsApp.',
    highlight: 'Tanya lewat WhatsApp',
    iconClass: 'bg-surface-container-highest text-secondary',
    highlightClass: 'text-secondary',
  },
]


const SECTION_CONTAINER = 'mx-auto w-full max-w-7xl px-margin-mobile sm:px-margin'
const SECTION_TITLE = 'text-headline-lg-mobile text-on-surface sm:text-headline-lg'
const EYEBROW_PILL =
  'inline-flex w-fit items-center gap-1.5 rounded-full border border-primary-fixed bg-surface-container-high px-3 py-1 text-label-md font-bold text-primary'

export function HomePage() {
  const openingHours = SITE.hours[0]
  const gallery = useApiData(() => portfolioApi.list({ per_page: 6 }), [])
  const galleryItems = gallery.data?.data ?? []

  return (
    <div className="flex w-full flex-col">
      {/* Hero */}
      <section className="relative w-full overflow-hidden bg-linear-to-b from-surface-container-low via-background to-background pb-space-xl">

        <div className={`${SECTION_CONTAINER} pt-space-xl`}>
          <div className="grid grid-cols-1 items-center gap-gutter lg:grid-cols-12">
            <Reveal y={18} delay={0.12} className="z-10 flex flex-col items-start gap-space-lg lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary-fixed bg-surface-container-high px-3 py-1.5 font-semibold text-primary">
                <Icon name="verified" className="text-[18px]" />
                <span className="text-label-sm tracking-wider uppercase">
                  Studio &amp; Cetak Foto di Salatiga
                </span>
              </div>

              <div className="flex flex-col gap-space-sm">
                <WordReveal as="h1" mode="load" delay={0.25} className="text-display-hero-mobile tracking-tight text-on-surface sm:text-display-hero">
                  Foto terbaik, cerita sepanjang masa –{' '}
                  <span className="text-primary">{SITE.name}</span>
                </WordReveal>
                <p className="max-w-2xl text-body-lg text-on-surface-variant">
                  Cetak foto, pas foto, stiker, pigura, dan album di Salatiga. Datang langsung ke toko,
                  atau pesan lewat website lalu ambil di toko atau minta dikirim.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-space-md pt-space-xs">
                <AuthLink
                  to={ROUTES.catalog}
                  className="press inline-flex h-12 items-center gap-2 rounded-xl bg-primary px-6 text-label-lg text-on-primary shadow-lg shadow-primary/30 hover:-translate-y-0.5 hover:bg-primary-container"
                >
                  <span>Lihat Katalog Layanan</span>
                  <Icon name="arrow_forward" className="nudge text-[20px]" />
                </AuthLink>
                <AuthLink
                  to={ROUTES.printing}
                  className="press inline-flex h-12 items-center gap-2 rounded-xl border border-surface-container-high bg-surface-container-lowest px-6 text-label-lg text-primary shadow-sm transition-colors hover:bg-surface-container-low"
                >
                  <Icon name="add_photo_alternate" className="text-[20px]" />
                  <span>Cetak Foto Sekarang</span>
                </AuthLink>
              </div>

              <div className="w-full pt-space-md">
                <p className="mb-space-sm text-label-sm tracking-wider text-outline uppercase">
                  Layanan Kami
                </p>
                <ul className="flex flex-wrap gap-2">
                  {FEATURE_BADGES.map((badge) => (
                    <li
                      key={badge.label}
                      className="inline-flex items-center gap-2 rounded-full border border-surface-container-high bg-surface-container-lowest px-3 py-2 text-on-surface shadow-sm"
                    >
                      <Icon name={badge.icon} className="text-[18px] text-primary" />
                      <span className="text-label-md">{badge.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>

            <div className="relative mt-6 lg:col-span-5 lg:mt-0">
              <div className="relative w-full rounded-2xl border border-surface-container-high bg-surface-container-lowest p-2 shadow-2xl">
                <div className="group relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-surface-container-low">
                  <img
                    src={IMAGES.HOME_HERO}
                    alt="Studio Xpress Photo Salatiga"
                    className="print-in photo-zoom h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 flex items-start bg-linear-to-b from-on-surface/80 via-on-surface/10 to-transparent p-5">
                    <div className="text-on-primary">
                      <span className="mb-1 inline-block rounded-full bg-primary px-2.5 py-0.5 text-label-sm uppercase">
                        Studio Salatiga
                      </span>
                      <p className="text-headline-sm">{SITE.name}</p>
                      <p className="text-body-sm text-primary-fixed">
                        {SITE.addressShort}
                      </p>
                    </div>
                  </div>
                </div>

                <Parallax distance={-44} className="absolute -bottom-4 -left-2 flex max-w-xs items-center gap-3 rounded-xl border border-surface-container-high bg-surface-container-lowest p-4 shadow-xl sm:-left-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary shadow-md">
                    <Icon name="speed" className="text-[28px]" />
                  </div>
                  <div>
                    <p className="text-headline-sm leading-tight text-on-surface">Bisa Ditunggu</p>
                    <p className="text-body-sm text-on-surface-variant">
                      Pas foto &amp; cetak foto dalam jumlah sedikit
                    </p>
                  </div>
                </Parallax>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Statistik */}
      <section className="w-full border-y border-surface-container-high bg-surface-container-lowest py-space-lg shadow-sm">
        <dl className={`${SECTION_CONTAINER} grid grid-cols-2 gap-gutter text-center md:grid-cols-4`}>
          {STATS.map((stat) => (
            <div key={stat.label} className="flex flex-col items-center">
              <dd className="order-first text-display-hero-mobile tracking-tight text-primary sm:text-display-hero">
                <CountUp value={stat.value} />
              </dd>
              <dt className="text-label-lg text-on-surface">{stat.label}</dt>
              <dd className="text-body-sm text-on-surface-variant">{stat.note}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Layanan kami */}
      <section className="w-full bg-background py-space-xl">
        <div className={SECTION_CONTAINER}>
          <div className="mb-space-xl flex flex-col justify-between gap-space-md md:flex-row md:items-end">
            <div className="flex flex-col gap-2">
              <div className="inline-flex items-center gap-2 text-label-md font-bold text-primary">
                <Icon name="photo_camera_back" className="text-[18px]" />
                <span>LAYANAN KAMI</span>
              </div>
              <WordReveal mode="scrub" className={SECTION_TITLE}>Yang Bisa Kami Bantu</WordReveal>
              <p className="max-w-2xl text-body-lg text-on-surface-variant">
                Dari foto studio sampai cetak, pigura, dan album. Harga lengkap setiap produk ada di
                katalog.
              </p>
            </div>
            <AuthLink
              to={ROUTES.catalog}
              className="inline-flex shrink-0 items-center gap-1.5 text-label-lg font-semibold text-primary transition-colors hover:text-primary-container"
            >
              <span>Jelajahi Semua Produk</span>
              <Icon name="arrow_forward" className="nudge text-[18px]" />
            </AuthLink>
          </div>

          <Reveal as="ul" className="grid grid-cols-1 gap-gutter md:grid-cols-2 lg:grid-cols-3">
            {SERVICES.map((service) => (
              <li
                key={service.title}
                className="lift group flex flex-col justify-between rounded-2xl border border-surface-container-high bg-surface-container-lowest p-space-md shadow-sm hover:border-primary-fixed"
              >
                <div>
                  <div className="relative mb-space-md h-44 w-full overflow-hidden rounded-xl bg-surface-container-low">
                    <Photo src={service.image} alt={service.imageAlt} />
                    <span
                      className={`absolute top-3 left-3 rounded-full border border-surface-container-high bg-surface-container-lowest/90 px-3 py-1 text-label-sm font-semibold backdrop-blur-md ${
                        service.badgeTone === 'secondary' ? 'text-secondary' : 'text-primary'
                      }`}
                    >
                      {service.badge}
                    </span>
                  </div>
                  <div className="mb-2 flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-container-high text-primary">
                      <Icon name={service.icon} className="text-[24px]" />
                    </div>
                    <h3 className="text-headline-sm text-on-surface">{service.title}</h3>
                  </div>
                  <p className="text-body-md text-on-surface-variant">{service.description}</p>
                </div>
                <div className="mt-space-md flex items-center justify-between border-t border-surface-container-low pt-space-sm">
                  <span className="text-label-md font-bold text-primary">{service.priceLabel}</span>
                  <AuthLink
                    to={ROUTES.catalog}
                    aria-label={`Detail ${service.title}`}
                    className="inline-flex items-center gap-1 text-label-md font-semibold text-on-surface transition-colors group-hover:text-primary"
                  >
                    <span>Detail</span>
                    <Icon name="chevron_right" className="nudge text-[16px]" />
                  </AuthLink>
                </div>
              </li>
            ))}
          </Reveal>
        </div>
      </section>

      {/* Mengapa memilih kami */}
      <section className="w-full bg-surface-container-low py-space-xl">
        <div className={SECTION_CONTAINER}>
          <div className="mx-auto mb-space-xl flex max-w-3xl flex-col items-center gap-2 text-center">
            <div className={EYEBROW_PILL}>
              <Icon name="workspace_premium" className="text-[18px]" />
              <span>KEUNGGULAN XPRESS PHOTO</span>
            </div>
            <WordReveal mode="scrub" className={SECTION_TITLE}>Kenapa Pesan di Xpress Photo?</WordReveal>
            <p className="text-body-lg text-on-surface-variant">
              Beberapa hal yang kami jaga setiap kali menerima pesanan Anda.
            </p>
          </div>

          <Reveal as="ul" className="grid grid-cols-1 gap-gutter md:grid-cols-2 lg:grid-cols-4">
            {REASONS.map((reason) => (
              <li
                key={reason.title}
                className="lift flex flex-col items-start gap-space-sm rounded-2xl border border-surface-container-high bg-surface-container-lowest p-space-lg shadow-sm"
              >
                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-2xl ${reason.iconClass}`}
                >
                  <Icon name={reason.icon} className="text-[32px]" />
                </div>
                <h3 className="text-headline-sm text-on-surface">{reason.title}</h3>
                <p className="text-body-md text-on-surface-variant">{reason.description}</p>
                <div
                  className={`mt-auto flex items-center gap-1 pt-2 text-label-sm font-semibold ${reason.highlightClass}`}
                >
                  <Icon name="check_circle" className="text-[16px]" />
                  <span>{reason.highlight}</span>
                </div>
              </li>
            ))}
          </Reveal>
        </div>
      </section>

      {/* Galeri portofolio */}
      <section className="w-full border-t border-surface-container-high bg-background py-space-xl">
        <div className={SECTION_CONTAINER}>
          <div className="mb-space-xl flex flex-col justify-between gap-space-md md:flex-row md:items-end">
            <div className="flex flex-col gap-2">
              <div className={EYEBROW_PILL}>
                <Icon name="collections" className="text-[18px]" />
                <span>PORTOFOLIO &amp; HASIL KARYA</span>
              </div>
              <WordReveal className={SECTION_TITLE}>Galeri Portofolio Xpress Photo</WordReveal>
              <p className="max-w-2xl text-body-lg text-on-surface-variant">
                Contoh hasil cetak, pigura, dan foto studio yang pernah kami kerjakan.
              </p>
            </div>
            <AuthLink
              to={ROUTES.portfolio}
              className="inline-flex shrink-0 items-center gap-1.5 text-label-lg font-semibold text-primary transition-colors hover:text-primary-container"
            >
              <span>Lihat Semua Portofolio</span>
              <Icon name="arrow_forward" className="nudge text-[18px]" />
            </AuthLink>
          </div>

          {gallery.isLoading ? (
            <CardGridSkeleton label="Memuat galeri…" className="grid grid-cols-1 gap-gutter md:grid-cols-2 lg:grid-cols-3" imageClassName="aspect-[4/3]" />
          ) : galleryItems.length > 0 ? (
            <Reveal className="grid grid-cols-1 gap-gutter md:grid-cols-2 lg:grid-cols-3">
              {galleryItems.map((portfolio) => (
                <AuthLink
                  key={portfolio.id}
                  to={`${ROUTES.portfolio}?karya=${portfolio.id}`}
                  aria-label={`Lihat karya ${portfolio.judul} di Portofolio`}
                  className="block rounded-2xl focus-visible:ring-2 focus-visible:ring-primary-container focus-visible:outline-none"
                >
                  <PortfolioCard portfolio={portfolio} />
                </AuthLink>
              ))}
            </Reveal>
          ) : (
            // Error atau belum ada karya: galeri disembunyikan dengan pesan singkat (Beranda tetap tampil).
            <p className="rounded-2xl bg-surface-container-low/60 py-10 text-center text-body-md text-on-surface-variant">
              {gallery.error ? 'Galeri belum bisa dimuat saat ini.' : 'Karya pelanggan akan segera ditampilkan di sini.'}
            </p>
          )}
        </div>
      </section>

      {/* CTA */}
      <section className="w-full bg-surface-container-low py-space-xl">
        <div className={SECTION_CONTAINER}>
          <div className="relative overflow-hidden rounded-3xl bg-linear-to-r from-primary to-primary-container p-space-lg text-on-primary shadow-2xl sm:p-space-xl">

            <div className="relative z-10 grid grid-cols-1 items-center gap-space-lg lg:grid-cols-12">
              <div className="flex flex-col gap-space-sm lg:col-span-8">
                <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-label-sm text-primary-fixed backdrop-blur-sm">
                  <Icon name="shopping_bag" className="text-[16px]" />
                  Pesan Online, Ambil atau Kirim
                </span>
                <WordReveal className="text-headline-lg-mobile text-on-primary sm:text-headline-lg">
                  Siap Mencetak Kenangan Anda?
                </WordReveal>
                <p className="max-w-2xl text-body-lg text-primary-fixed">
                  Pilih produk di Katalog atau unggah foto di Percetakan, bayar lewat QRIS atau transfer,
                  lalu pantau status pesanan Anda langsung dari website.
                </p>
              </div>
              <div className="flex shrink-0 flex-col gap-3 sm:flex-row lg:col-span-4 lg:flex-col">
                <AuthLink
                  to={ROUTES.printing}
                  className="press inline-flex h-12 items-center justify-center gap-2.5 rounded-xl bg-surface-container-lowest px-6 text-label-lg font-semibold text-primary shadow-md transition-colors hover:bg-surface-container-low"
                >
                  <Icon name="add_photo_alternate" className="text-[22px]" />
                  <span>Cetak Foto Sekarang</span>
                </AuthLink>
                <AuthLink
                  to={ROUTES.catalog}
                  className="press inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/40 px-6 text-label-lg font-semibold text-on-primary transition-colors hover:bg-white/10"
                >
                  <Icon name="storefront" className="text-[22px]" />
                  <span>Lihat Katalog</span>
                </AuthLink>
              </div>
            </div>

            <div className="relative z-10 mt-space-lg flex flex-wrap items-center justify-between gap-space-sm border-t border-white/15 pt-space-md text-body-sm text-primary-fixed">
              <div className="flex items-center gap-2">
                <Icon name="location_on" className="text-[18px]" />
                <span>{SITE.addressShort}</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="flex items-center gap-1.5">
                  <Icon name="schedule" className="text-[16px]" />
                  {openingHours.day}: {openingHours.time}
                </span>
                <span className="hidden sm:inline" aria-hidden="true">
                  •
                </span>
                <span className="flex items-center gap-1.5">
                  <Icon name="local_shipping" className="text-[16px]" />
                  Bisa Kirim ke Rumah
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <FloatingWhatsAppButton />
    </div>
  )
}
