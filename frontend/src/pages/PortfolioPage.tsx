import { useCallback, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { PageHero } from '../components/PageHero'
import { Modal } from '../components/Modal'
import { Pagination } from '../components/Pagination'
import { PortfolioTile } from '../components/PortfolioTile'
import { LoadingPanel } from '../components/LoadingPanel'
import { CardGridSkeleton } from '../components/CardGridSkeleton'
import { WordReveal } from '../components/motion/WordReveal'
import { useApiData } from '../hooks/useApiData'
import { catalogApi, portfolioApi } from '../lib/api'
import { formatRupiah } from '../lib/format'
import { EASE_OUT, SPRING_SOFT } from '../lib/motion'
import { ROUTES } from '../lib/navigation'
import { scrollToTop } from '../lib/smoothScroll'
import { portfolioDetail, portfolioSummary } from '../lib/portfolio'
import type { Category, Product } from '../types/catalog'
import type { Portfolio } from '../types/portfolio'

/*
 * Portofolio (butuh login di frontend, lihat RequireAuth; endpoint backend sendiri tetap publik).
 * TERSAMBUNG KE BACKEND. Dua tampilan di URL yang sama:
 *
 * 1. /portofolio                → daftar karya + filter kategori.
 *      GET /api/v1/categories
 *      GET /api/v1/portfolios?category=&page=&per_page=9
 *    Klik kartu karya → pindah ke tampilan 2 (?karya=<id>), bukan membuka pop-up.
 *
 * 2. /portofolio?karya=<id>     → jenis-jenis produk dari kategori karya itu + tombol kembali.
 *      GET /api/v1/portfolios?per_page=100      (cari karya <id>; tidak ada endpoint detail di frontend)
 *      GET /api/v1/products?category=<id>&per_page=100
 *    Klik produk → pop-up detail; "Lihat Produk Serupa" → /katalog?category=<id>.
 *    Tautan dari Beranda (/portofolio?karya=<id>) langsung membuka tampilan ini.
 *    Tombol kembali browser kembali ke daftar karya.
 */

const PER_PAGE = 9

const PILL_BASE = 'shrink-0 rounded-full px-5 py-2 text-label-md transition-all'
const PILL_ACTIVE = 'bg-primary-container text-on-primary shadow-md'
const PILL_IDLE = 'bg-surface-container-low text-secondary hover:bg-surface-container-high hover:text-primary'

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
    <PortfolioProducts key={karyaId} karyaId={karyaId} categories={categories} />
  )
}

/* ------------------------------------------------------------------ Tampilan 1: daftar karya */

function PortfolioList({ categories }: { categories: Category[] }) {
  const navigate = useNavigate()
  const [categoryId, setCategoryId] = useState<number | null>(null)
  const [page, setPage] = useState(1)

  const portfoliosData = useApiData(
    () => portfolioApi.list({ category: categoryId, page, per_page: PER_PAGE }),
    [categoryId, page],
  )
  const meta = portfoliosData.data?.meta ?? null
  const visiblePortfolios = portfoliosData.data?.data ?? []

  const chooseCategory = (next: number | null) => {
    setCategoryId(next)
    setPage(1)
  }

  // Klik karya → halaman jenis produk (tetap di Portofolio, URL ?karya=<id>).
  const openKarya = useCallback(
    (portfolio: Portfolio) => {
      navigate(`${ROUTES.portfolio}?karya=${portfolio.id}`)
      window.scrollTo({ top: 0 })
    },
    [navigate],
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

      <div className="mx-auto flex w-full max-w-7xl flex-col px-margin-mobile sm:px-margin">
        {/* Filter kategori (gaya sama dengan Katalog) */}
        <section className="py-8">
          <div className="rounded-2xl bg-surface-container-lowest p-6 shadow-sm">
            <div className="flex items-center gap-2 overflow-x-auto pb-2" role="group" aria-label="Filter kategori">
              <button
                type="button"
                onClick={() => chooseCategory(null)}
                aria-pressed={categoryId === null}
                className={`${PILL_BASE} ${categoryId === null ? PILL_ACTIVE : PILL_IDLE}`}
              >
                Semua Karya
              </button>
              {categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => chooseCategory(category.id)}
                  aria-pressed={categoryId === category.id}
                  className={`${PILL_BASE} ${categoryId === category.id ? PILL_ACTIVE : PILL_IDLE}`}
                >
                  {category.nama}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Grid karya */}
        <section aria-label="Daftar karya">
          {portfoliosData.error ? (
            <ErrorBox message={portfoliosData.error} onRetry={portfoliosData.reload} />
          ) : portfoliosData.isLoading && !portfoliosData.data ? (
            <CardGridSkeleton label="Memuat portofolio…" className="grid grid-cols-1 gap-x-gutter gap-y-8 sm:grid-cols-2 lg:grid-cols-3" imageClassName="aspect-[16/10]" />
          ) : visiblePortfolios.length > 0 ? (
            <div className="grid grid-cols-1 gap-x-gutter gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              <AnimatePresence mode="popLayout">
                {visiblePortfolios.map((portfolio, index) => (
                  <motion.div
                    key={portfolio.id}
                    layout="position"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE_OUT, delay: Math.min(index, 8) * 0.04 } }}
                    exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}
                    transition={{ layout: SPRING_SOFT }}
                  >
                    <PortfolioTile portfolio={portfolio} onOpen={openKarya} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-2xl bg-surface-container-lowest p-10 text-center shadow-sm">
              <Icon name="photo_library" className="text-[40px] text-outline" />
              <p className="text-headline-sm text-on-surface">Belum Ada Karya di Kategori Ini</p>
              <button
                type="button"
                onClick={() => chooseCategory(null)}
                className="rounded-xl bg-primary-container px-5 py-2 text-label-md text-on-primary transition-colors hover:bg-primary"
              >
                Lihat Semua Karya
              </button>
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

/* ------------------------------------------------------- Tampilan 2: jenis produk satu karya */

function PortfolioProducts({ karyaId, categories }: { karyaId: number; categories: Category[] }) {
  const [selected, setSelected] = useState<Product | null>(null)

  // Tidak ada GET /portfolios/{id} di frontend: cari karya di daftar (maks. 100, batas backend).
  const karyaData = useApiData(
    () => portfolioApi.list({ per_page: 100 }).then((result) => result.data.find((item) => item.id === karyaId) ?? null),
    [karyaId],
  )
  const karya = karyaData.data ?? null
  const categoryId = karya?.categoryId ?? null

  const productsData = useApiData(
    () => catalogApi.products({ category: categoryId ?? undefined, per_page: 100 }),
    [categoryId],
    categoryId !== null,
  )
  const products = productsData.data?.data ?? []
  const category = categories.find((item) => item.id === categoryId) ?? null
  const categoryName = karya?.namaKategori ?? category?.nama ?? 'Kategori'

  const closeDetail = useCallback(() => setSelected(null), [])
  const catalogLink = categoryId === null ? ROUTES.catalog : `${ROUTES.catalog}?category=${categoryId}`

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
        description={summary ?? category?.deskripsi ?? `Pilihan produk ${categoryName} di Xpress Photo Salatiga.`}
        stats={[
          { value: `${products.length}`, label: 'Jenis Produk' },
          { value: categoryName, label: 'Kategori' },
        ]}
      />

      <div className="mx-auto flex w-full max-w-7xl flex-col px-margin-mobile sm:px-margin">
        <section className="flex flex-col gap-6 py-8 md:flex-row md:items-center">
          <div className="aspect-[16/10] w-full overflow-hidden rounded-2xl bg-surface-container shadow-sm md:w-2/5">
            {karya.fotoUrl ? (
              <img src={karya.fotoUrl} alt={karya.judul} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-outline">
                <Icon name="image" className="text-[40px]" />
                <span className="text-label-sm">Foto belum tersedia</span>
              </div>
            )}
          </div>
          <div className="flex flex-1 flex-col items-start gap-3">
            <BackToPortfolio />
            <p className="text-label-sm font-bold tracking-wider text-primary-container uppercase">{categoryName}</p>
            <h2 className="text-headline-lg-mobile text-on-surface sm:text-headline-lg">
              Jenis Produk {categoryName}
            </h2>
            <p className="text-body-md text-on-surface-variant">
              {detail ?? 'Pilih salah satu produk untuk melihat detailnya, lalu lanjutkan ke Katalog untuk memesan.'}
            </p>
          </div>
        </section>

        <section aria-label={`Jenis produk ${categoryName}`}>
          {productsData.error ? (
            <ErrorBox message={productsData.error} onRetry={productsData.reload} />
          ) : productsData.isLoading && !productsData.data ? (
            <CardGridSkeleton label="Memuat jenis produk…" className="grid grid-cols-1 gap-x-gutter gap-y-8 sm:grid-cols-2 lg:grid-cols-3" imageClassName="aspect-[16/10]" />
          ) : products.length > 0 ? (
            <div className="grid grid-cols-1 gap-x-gutter gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              <AnimatePresence mode="popLayout">
                {products.map((product, index) => (
                  <motion.div
                    key={product.id}
                    layout="position"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE_OUT, delay: Math.min(index, 8) * 0.04 } }}
                    exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}
                    transition={{ layout: SPRING_SOFT }}
                  >
                    <ProductTypeTile product={product} onOpen={setSelected} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-2xl bg-surface-container-lowest p-10 text-center shadow-sm">
              <Icon name="inventory_2" className="text-[40px] text-outline" />
              <p className="text-headline-sm text-on-surface">Belum Ada Produk di Kategori Ini</p>
              <Link
                to={ROUTES.catalog}
                className="rounded-xl bg-primary-container px-5 py-2 text-label-md text-on-primary transition-colors hover:bg-primary"
              >
                Lihat Semua Katalog
              </Link>
            </div>
          )}
        </section>

        <OrderInvite />
      </div>

      {/* Detail jenis produk (tampilan sama dengan pop-up karya sebelumnya) */}
      <Modal
        open={selected !== null}
        onClose={closeDetail}
        eyebrow={categoryName}
        title={selected?.nama ?? ''}
        footer={
          selected && (
            <>
              <button
                type="button"
                onClick={closeDetail}
                className="rounded-xl px-5 py-2.5 text-label-md text-secondary transition-colors hover:bg-surface-container-low"
              >
                Tutup
              </button>
              <Link
                to={catalogLink}
                className="flex items-center gap-2 rounded-xl bg-primary-container px-5 py-2.5 text-label-md font-semibold text-on-primary transition-colors hover:bg-primary"
              >
                <Icon name="storefront" className="text-[18px]" />
                Lihat Produk Serupa
              </Link>
            </>
          )
        }
      >
        {selected && (
          <>
            <div className="aspect-[16/10] w-full overflow-hidden rounded-xl bg-surface-container">
              {selected.fotoUrl ? (
                <img src={selected.fotoUrl} alt={selected.nama} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-outline">
                  <Icon name="image" className="text-[40px]" />
                  <span className="text-label-sm">Foto belum tersedia</span>
                </div>
              )}
            </div>
            {selected.harga !== null && (
              <p className="text-label-sm tracking-wider text-outline uppercase">Mulai {formatRupiah(selected.harga)}</p>
            )}
            {selected.deskripsi && <p className="text-body-md text-on-surface-variant">{selected.deskripsi}</p>}
            {selected.spesifikasi && (
              <p className="text-body-sm whitespace-pre-line text-on-surface-variant">{selected.spesifikasi}</p>
            )}
          </>
        )}
      </Modal>
    </div>
  )
}

/* ------------------------------------------------------------------ Bagian kecil */

function ProductTypeTile({ product, onOpen }: { product: Product; onOpen: (product: Product) => void }) {
  const summary = product.deskripsi?.split('\n')[0]?.trim() || null
  return (
    <article>
      <button
        type="button"
        onClick={() => onOpen(product)}
        className="group flex w-full flex-col text-left focus-visible:outline-none"
      >
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-surface-container shadow-sm transition-shadow group-hover:shadow-lg group-focus-visible:ring-2 group-focus-visible:ring-primary-container">
          {product.fotoUrl ? (
            <img
              src={product.fotoUrl}
              alt={product.nama}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-outline">
              <Icon name="image" className="text-[40px]" />
              <span className="text-label-sm">Foto belum tersedia</span>
            </div>
          )}
        </div>
        <div className="mt-3 flex items-start justify-between gap-3">
          <h3 className="text-headline-sm text-on-surface transition-colors group-hover:text-primary">{product.nama}</h3>
          <Icon
            name="arrow_outward"
            className="mt-0.5 shrink-0 text-[20px] text-primary-container transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          />
        </div>
        {summary && <p className="mt-0.5 text-body-sm text-on-surface-variant">{summary}</p>}
        {product.harga !== null && (
          <p className="mt-1 text-label-md font-semibold text-primary">{formatRupiah(product.harga)}</p>
        )}
      </button>
    </article>
  )
}

function BackToPortfolio() {
  return (
    <Link
      to={ROUTES.portfolio}
      className="inline-flex items-center gap-2 rounded-xl border border-outline-variant px-4 py-2 text-label-md text-secondary transition-colors hover:bg-surface-container-low hover:text-primary"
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
