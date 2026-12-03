import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { PageHero } from '../components/PageHero'
import { Pagination } from '../components/Pagination'
import { Photo } from '../components/Photo'
import { PortfolioTile } from '../components/PortfolioTile'
import { LoadingPanel } from '../components/LoadingPanel'
import { CardGridSkeleton } from '../components/CardGridSkeleton'
import { WordReveal } from '../components/motion/WordReveal'
import { useApiData } from '../hooks/useApiData'
import { catalogApi, portfolioApi } from '../lib/api'
import { EASE_OUT, SPRING_SOFT } from '../lib/motion'
import { ROUTES } from '../lib/navigation'
import { scrollToTop } from '../lib/smoothScroll'
import { portfolioDetail, portfolioSummary } from '../lib/portfolio'
import { catalogLinkFor, subcategoriesFor } from '../lib/subcategories'
import type { Category } from '../types/catalog'
import type { Portfolio } from '../types/portfolio'

/*
 * Portofolio (butuh login di frontend, lihat RequireAuth; endpoint backend sendiri tetap publik).
 * TERSAMBUNG KE BACKEND. HARGA TIDAK DITAMPILKAN di halaman ini; harga hanya di Katalog.
 *
 * 1. /portofolio                → kartu karya, maks. 15 per halaman (3 kolom × 5 baris), tanpa filter.
 *      GET /api/v1/categories
 *      GET /api/v1/portfolios?page=&per_page=15
 *    Klik kartu:
 *      - kategori punya subkategori (Album, Frame) → tampilan 2 (?karya=<id>)
 *      - kategori tanpa subkategori (Cetak Foto, Stiker, Pas Foto, …) → langsung /katalog?category=<id>
 *
 * 2. /portofolio?karya=<id>     → daftar subkategori kategori karya itu + tombol kembali.
 *      GET /api/v1/portfolios?per_page=100      (cari karya <id>)
 *      GET /api/v1/products?category=<id>&per_page=100   (hanya untuk foto sampul & jumlah produk per subkategori)
 *    Klik subkategori → /katalog?category=<id>&subkategori=<nama>.
 *    Daftar subkategori: lib/subcategories.ts.
 */

const PER_PAGE = 15

const CARD_MOTION = (index: number) => ({
  layout: 'position' as const,
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE_OUT, delay: Math.min(index, 8) * 0.04 } },
  exit: { opacity: 0, scale: 0.97, transition: { duration: 0.15 } },
  transition: { layout: SPRING_SOFT },
})

function karyaFromSearch(search: string): number | null {
  const value = Number(new URLSearchParams(search).get('karya'))
  return Number.isInteger(value) && value > 0 ? value : null
}

export function PortfolioPage() {
  const location = useLocation()
  const karyaId = karyaFromSearch(location.search)
  const categoriesData = useApiData(() => catalogApi.categories(), [])
  const categories = useMemo(() => categoriesData.data ?? [], [categoriesData.data])

  return karyaId === null ? (
    <PortfolioList categories={categories} />
  ) : (
    <PortfolioSubcategories key={karyaId} karyaId={karyaId} categories={categories} />
  )
}

/** Nama kategori sebuah karya (dari karya itu sendiri, cadangan dari daftar kategori). */
function categoryNameOf(portfolio: Portfolio, categories: Category[]): string {
  return portfolio.namaKategori || categories.find((item) => item.id === portfolio.categoryId)?.nama || ''
}

/* ------------------------------------------------------------------ Tampilan 1: daftar karya */

function PortfolioList({ categories }: { categories: Category[] }) {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)

  const portfoliosData = useApiData(() => portfolioApi.list({ page, per_page: PER_PAGE }), [page])
  const meta = portfoliosData.data?.meta ?? null
  const visiblePortfolios = portfoliosData.data?.data ?? []

  // Kategori bersubkategori → halaman subkategori; selain itu langsung ke Katalog.
  const openKarya = useCallback(
    (portfolio: Portfolio) => {
      const hasSubcategories = subcategoriesFor(categoryNameOf(portfolio, categories)).length > 0
      navigate(
        hasSubcategories
          ? `${ROUTES.portfolio}?karya=${portfolio.id}`
          : catalogLinkFor(ROUTES.catalog, portfolio.categoryId),
      )
      scrollToTop()
    },
    [navigate, categories],
  )

  const heroStats = [
    { value: `${meta?.total ?? 0}`, label: 'Karya Pelanggan' },
    { value: `${categories.length}`, label: 'Kategori Layanan' },
    { value: '100%', label: 'Dengan Izin Pemilik' },
    { value: 'Lab', label: 'Standar Cetak Studio' },
  ]

  return (
    <div className="flex w-full flex-col">
      <PageHero
        crumb="Portofolio & Hasil Karya"
        title="Cerita Mereka, Inspirasi untuk Anda"
        description="Lihat bagaimana foto dan ide menjadi karya nyata bersama Xpress Photo Salatiga, dari cetak foto, bingkai, album, hingga stiker dan print digital."
        stats={heroStats}
      />

      <div className="mx-auto flex w-full max-w-7xl flex-col px-margin-mobile pt-8 sm:px-margin">
        <section aria-label="Daftar karya">
          {portfoliosData.error ? (
            <ErrorBox message={portfoliosData.error} onRetry={portfoliosData.reload} />
          ) : portfoliosData.isLoading && !portfoliosData.data ? (
            <CardGridSkeleton
              label="Memuat portofolio…"
              className="grid grid-cols-1 gap-x-gutter gap-y-8 sm:grid-cols-2 lg:grid-cols-3"
              imageClassName="aspect-[16/10]"
            />
          ) : visiblePortfolios.length > 0 ? (
            <div className="grid grid-cols-1 gap-x-gutter gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              <AnimatePresence mode="popLayout">
                {visiblePortfolios.map((portfolio, index) => (
                  <motion.div key={portfolio.id} {...CARD_MOTION(index)}>
                    <PortfolioTile portfolio={portfolio} onOpen={openKarya} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-2xl bg-surface-container-lowest p-10 text-center shadow-sm">
              <Icon name="photo_library" className="text-[40px] text-outline" />
              <p className="text-headline-sm text-on-surface">Belum Ada Karya</p>
            </div>
          )}

          {meta && meta.last_page > 1 && (
            <div className="mt-10">
              <Pagination
                meta={meta}
                itemLabel="karya"
                onPageChange={(next) => {
                  setPage(next)
                  scrollToTop()
                }}
              />
            </div>
          )}
        </section>

        <OrderInvite />
      </div>
    </div>
  )
}

/* ------------------------------------------------------ Tampilan 2: subkategori satu karya */

function PortfolioSubcategories({ karyaId, categories }: { karyaId: number; categories: Category[] }) {
  const navigate = useNavigate()

  // Tidak ada GET /portfolios/{id} di frontend: cari karya di daftar (maks. 100, batas backend).
  const karyaData = useApiData(
    () => portfolioApi.list({ per_page: 100 }).then((result) => result.data.find((item) => item.id === karyaId) ?? null),
    [karyaId],
  )
  const karya = karyaData.data ?? null
  const categoryId = karya?.categoryId ?? null
  const category = categories.find((item) => item.id === categoryId) ?? null
  const categoryName = karya ? categoryNameOf(karya, categories) : ''
  const subcategories = subcategoriesFor(categoryName)

  // Produk hanya dipakai untuk foto sampul dan jumlah per subkategori (harga tidak ditampilkan).
  const productsData = useApiData(
    () => catalogApi.products({ category: categoryId ?? undefined, per_page: 100 }),
    [categoryId],
    categoryId !== null && subcategories.length > 0,
  )
  const products = useMemo(() => productsData.data?.data ?? [], [productsData.data])

  // Dibuka langsung (mis. dari Beranda) untuk kategori tanpa subkategori → langsung ke Katalog.
  useEffect(() => {
    if (karya && categoryName && subcategories.length === 0) {
      navigate(catalogLinkFor(ROUTES.catalog, karya.categoryId), { replace: true })
    }
  }, [karya, categoryName, subcategories.length, navigate])

  if (karyaData.isLoading && !karyaData.data) {
    return (
      <div className="mx-auto w-full max-w-7xl px-margin-mobile py-16 sm:px-margin">
        <LoadingPanel label="Memuat karya…" />
      </div>
    )
  }

  if (karyaData.error || !karya) {
    return (
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-margin-mobile py-16 sm:px-margin">
        <BackToPortfolio />
        {karyaData.error ? (
          <ErrorBox message={karyaData.error} onRetry={karyaData.reload} />
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-surface-container-lowest p-10 text-center shadow-sm">
            <Icon name="image_not_supported" className="text-[40px] text-outline" />
            <p className="text-headline-sm text-on-surface">Portofolio Belum Tersedia</p>
            <p className="text-body-md text-on-surface-variant">Karya ini sudah tidak ditampilkan. Silakan pilih karya lain.</p>
          </div>
        )}
      </div>
    )
  }

  const summary = portfolioSummary(karya)
  const detail = portfolioDetail(karya)

  return (
    <div className="flex w-full flex-col">
      <PageHero
        crumb={`Portofolio / ${categoryName}`}
        title={karya.judul}
        description={summary ?? category?.deskripsi ?? `Pilihan ${categoryName} di Xpress Photo Salatiga.`}
        stats={[
          { value: `${subcategories.length}`, label: 'Jenis Pilihan' },
          { value: categoryName, label: 'Kategori' },
        ]}
      />

      <div className="mx-auto flex w-full max-w-7xl flex-col px-margin-mobile sm:px-margin">
        <section className="flex flex-col gap-6 py-8 md:flex-row md:items-center">
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-surface-container shadow-sm md:w-2/5">
            <Photo src={karya.fotoUrl} alt={karya.judul} />
          </div>
          <div className="flex flex-1 flex-col items-start gap-3">
            <BackToPortfolio />
            <p className="text-label-sm font-bold tracking-wider text-primary-container uppercase">{categoryName}</p>
            <h2 className="text-headline-lg-mobile text-on-surface sm:text-headline-lg">Pilih Jenis {categoryName}</h2>
            <p className="text-body-md text-on-surface-variant">
              {detail ?? 'Pilih salah satu jenis di bawah untuk melihat produk, harga, dan stoknya di Katalog.'}
            </p>
          </div>
        </section>

        <section aria-label={`Jenis ${categoryName}`}>
          {productsData.isLoading && !productsData.data ? (
            <CardGridSkeleton
              label="Memuat jenis produk…"
              className="grid grid-cols-1 gap-x-gutter gap-y-8 sm:grid-cols-2 lg:grid-cols-3"
              imageClassName="aspect-[16/10]"
            />
          ) : (
            <div className="grid grid-cols-1 gap-x-gutter gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              <AnimatePresence mode="popLayout">
                {subcategories.map((subkategori, index) => {
                  const inGroup = products.filter((product) => product.subkategori === subkategori)
                  const cover = inGroup.find((product) => product.fotoUrl)?.fotoUrl ?? null
                  return (
                    <motion.div key={subkategori} {...CARD_MOTION(index)}>
                      <SubcategoryTile
                        name={subkategori}
                        cover={cover}
                        count={productsData.error ? null : inGroup.length}
                        to={catalogLinkFor(ROUTES.catalog, karya.categoryId, subkategori)}
                      />
                    </motion.div>
                  )
                })}
              </AnimatePresence>
            </div>
          )}

          <div className="mt-8 flex justify-center">
            <Link
              to={catalogLinkFor(ROUTES.catalog, karya.categoryId)}
              className="press inline-flex items-center gap-2 rounded-xl border border-outline-variant px-5 py-2.5 text-label-md text-secondary transition-colors hover:bg-surface-container-low hover:text-primary"
            >
              Lihat Semua {categoryName} di Katalog
              <Icon name="arrow_forward" className="nudge text-[18px]" />
            </Link>
          </div>
        </section>

        <OrderInvite />
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ Bagian kecil */

/** Kartu subkategori: foto sampul, nama, jumlah produk. TANPA harga. Klik → Katalog. */
function SubcategoryTile({ name, cover, count, to }: { name: string; cover: string | null; count: number | null; to: string }) {
  return (
    <article>
      <Link to={to} className="lift-host group flex w-full flex-col text-left focus-visible:outline-none">
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl lift bg-surface-container shadow-sm group-focus-visible:ring-2 group-focus-visible:ring-primary-container">
          <Photo src={cover} alt={name} />
        </div>
        <div className="mt-3 flex items-start justify-between gap-3">
          <h3 className="text-headline-sm text-on-surface transition-colors group-hover:text-primary">{name}</h3>
          <Icon
            name="arrow_outward"
            className="mt-0.5 shrink-0 text-[20px] text-primary-container transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          />
        </div>
        <p className="mt-0.5 text-body-sm text-on-surface-variant">
          {count === null ? 'Lihat pilihan di Katalog' : count > 0 ? `${count} pilihan produk` : 'Segera hadir di Katalog'}
        </p>
      </Link>
    </article>
  )
}

function BackToPortfolio() {
  return (
    <Link
      to={ROUTES.portfolio}
      className="press inline-flex items-center gap-2 rounded-xl border border-outline-variant px-4 py-2 text-label-md text-secondary transition-colors hover:bg-surface-container-low hover:text-primary"
    >
      <Icon name="arrow_back" className="text-[18px]" />
      Kembali ke Portofolio
    </Link>
  )
}

function ErrorBox({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl bg-surface-container-lowest p-10 text-center shadow-sm">
      <Icon name="cloud_off" className="text-[40px] text-outline" />
      <p className="text-body-md text-on-surface">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-xl bg-primary-container px-5 py-2 text-label-md text-on-primary transition-colors hover:bg-primary"
      >
        Coba Lagi
      </button>
    </div>
  )
}

function OrderInvite() {
  return (
    <>
      <section className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl bg-surface-container px-6 py-7 sm:flex-row sm:items-center sm:px-8">
        <div>
          <p className="text-label-sm font-bold tracking-wider text-primary-container uppercase">
            Cerita Berikutnya Bisa Milik Anda
          </p>
          <WordReveal className="mt-1 text-headline-lg-mobile text-on-surface sm:text-headline-lg">
            Beri Foto Favorit Anda Tempat yang Istimewa
          </WordReveal>
        </div>
        <Link
          to={ROUTES.catalog}
          className="press inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-primary-container px-5 text-label-lg text-on-primary shadow-md transition-colors hover:bg-primary"
        >
          Mulai Pesanan
          <Icon name="arrow_forward" className="nudge text-[18px]" />
        </Link>
      </section>

      <p className="mt-6 mb-4 text-body-sm text-on-surface-variant">
        Foto pelanggan ditampilkan dengan persetujuan pemilik. Setiap karya diproses dengan perhatian pada detail.
      </p>
    </>
  )
}
