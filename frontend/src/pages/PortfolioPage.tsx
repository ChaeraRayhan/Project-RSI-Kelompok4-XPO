import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Link, useLocation } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { PageHero } from '../components/PageHero'
import { Modal } from '../components/Modal'
import { Pagination } from '../components/Pagination'
import { PortfolioTile } from '../components/PortfolioTile'
import { CardGridSkeleton } from '../components/CardGridSkeleton'
import { WordReveal } from '../components/motion/WordReveal'
import { useApiData } from '../hooks/useApiData'
import { catalogApi, portfolioApi } from '../lib/api'
import { EASE_OUT, SPRING_SOFT } from '../lib/motion'
import { ROUTES } from '../lib/navigation'
import { scrollToTop } from '../lib/smoothScroll'
import { portfolioDetail, portfolioSummary } from '../lib/portfolio'
import type { Portfolio } from '../types/portfolio'

/*
 * Portofolio (butuh login di frontend, lihat RequireAuth; endpoint backend sendiri tetap publik).
 * TERSAMBUNG KE BACKEND.
 *
 *   GET /api/v1/categories                          → tombol filter (kategori sama dengan katalog)
 *   GET /api/v1/portfolios?category=&page=&per_page=9 → data + meta
 *       tiap item: { id, judul, categoryId, namaKategori, deskripsi, fotoUrl }
 *       kategori yang dipilih dikirim sebagai `category`; ganti halaman = ganti `page`.
 *   Detail → data daftar sudah cukup; GET /api/v1/portfolios/{id} bila dibuka lewat link langsung
 *            (404 ERR-PTF-01 → "Portofolio belum tersedia").
 *   Tambah/ubah/hapus portofolio hanya untuk admin & super admin (halaman admin, bukan di sini).
 *   ?karya=<id> (dari kartu galeri di Beranda) → detail karya itu langsung terbuka.
 */

function karyaFromSearch(search: string): number | null {
  const value = Number(new URLSearchParams(search).get('karya'))
  return Number.isInteger(value) && value > 0 ? value : null
}

const PER_PAGE = 9

const PILL_BASE = 'shrink-0 rounded-full px-5 py-2 text-label-md transition-all'
const PILL_ACTIVE = 'bg-primary-container text-on-primary shadow-md'
const PILL_IDLE = 'bg-surface-container-low text-secondary hover:bg-surface-container-high hover:text-primary'

export function PortfolioPage() {
  const [categoryId, setCategoryId] = useState<number | null>(null)
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Portfolio | null>(null)
  const location = useLocation()
  const [pendingKarya, setPendingKarya] = useState<number | null>(() => karyaFromSearch(location.search))

  const categoriesData = useApiData(() => catalogApi.categories(), [])
  const portfoliosData = useApiData(
    () => portfolioApi.list({ category: categoryId, page, per_page: PER_PAGE }),
    [categoryId, page],
  )
  const categories = useMemo(() => categoriesData.data ?? [], [categoriesData.data])
  const meta = portfoliosData.data?.meta ?? null
  const visiblePortfolios = portfoliosData.data?.data ?? []

  // Dibuka dari Beranda (?karya=<id>): cari di halaman pertama, bila tidak ada ambil daftar lebih besar.
  useEffect(() => {
    if (pendingKarya === null || !portfoliosData.data) return
    const found = portfoliosData.data.data.find((portfolio) => portfolio.id === pendingKarya)
    if (found) {
      setSelected(found)
      setPendingKarya(null)
      return
    }
    let active = true
    portfolioApi
      .list({ per_page: 100 })
      .then((result) => {
        const match = result.data.find((portfolio) => portfolio.id === pendingKarya)
        if (active && match) setSelected(match)
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setPendingKarya(null)
      })
    return () => {
      active = false
    }
  }, [pendingKarya, portfoliosData.data])

  // Ganti kategori → kembali ke halaman 1.
  useEffect(() => {
    setPage(1)
  }, [categoryId])

  // Angka hero dihitung dari data API.
  const heroStats = [
    { value: `${meta?.total ?? 0}`, label: 'Karya Pelanggan' },
    { value: `${categories.length}`, label: 'Kategori Layanan' },
    { value: '100%', label: 'Dengan Izin Pemilik' },
    { value: 'Lab', label: 'Standar Cetak Studio' },
  ]

  const closeDetail = useCallback(() => setSelected(null), [])
  const selectedDetail = selected ? portfolioDetail(selected) : null
  const selectedSummary = selected ? portfolioSummary(selected) : null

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
          <div className="flex flex-col gap-4 rounded-2xl bg-surface-container-lowest p-6 shadow-sm">
            <div className="flex items-center gap-2 overflow-x-auto pb-2" role="group" aria-label="Filter kategori">
              <button
                type="button"
                onClick={() => setCategoryId(null)}
                aria-pressed={categoryId === null}
                className={`${PILL_BASE} ${categoryId === null ? PILL_ACTIVE : PILL_IDLE}`}
              >
                Semua Karya
              </button>
              {categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setCategoryId(category.id)}
                  aria-pressed={categoryId === category.id}
                  className={`${PILL_BASE} ${categoryId === category.id ? PILL_ACTIVE : PILL_IDLE}`}
                >
                  {category.nama}
                </button>
              ))}
            </div>
            <p className="flex items-center gap-2 text-body-sm text-secondary" aria-live="polite">
              <span className="inline-block h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
              <span>
                Menampilkan <strong className="font-semibold text-on-surface">{visiblePortfolios.length}</strong>{' '}
                dari <strong>{meta?.total ?? 0}</strong> Karya Pelanggan
              </span>
            </p>
          </div>
        </section>

        {/* Grid karya */}
        <section aria-label="Daftar karya">
          {portfoliosData.error ? (
            <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl bg-surface-container-lowest p-10 text-center shadow-sm">
              <Icon name="cloud_off" className="text-[40px] text-outline" />
              <p className="text-body-md text-on-surface">{portfoliosData.error}</p>
              <button
                type="button"
                onClick={portfoliosData.reload}
                className="rounded-xl bg-primary-container px-5 py-2 text-label-md text-on-primary transition-colors hover:bg-primary"
              >
                Coba Lagi
              </button>
            </div>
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
                    <PortfolioTile portfolio={portfolio} onOpen={setSelected} />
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
                onClick={() => setCategoryId(null)}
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

        {/* Ajakan memesan */}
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
          Foto pelanggan ditampilkan dengan persetujuan pemilik. Setiap karya diproses dengan perhatian
          pada detail.
        </p>
      </div>

      {/* Detail karya */}
      <Modal
        open={selected !== null}
        onClose={closeDetail}
        eyebrow={selected?.namaKategori}
        title={selected?.judul ?? ''}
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
                to={`${ROUTES.catalog}?category=${selected.categoryId}`}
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
                <img src={selected.fotoUrl} alt={selected.judul} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-outline">
                  <Icon name="image" className="text-[40px]" />
                  <span className="text-label-sm">Foto belum tersedia</span>
                </div>
              )}
            </div>
            {selectedSummary && (
              <p className="text-label-sm tracking-wider text-outline uppercase">{selectedSummary}</p>
            )}
            {selectedDetail && <p className="text-body-md text-on-surface-variant">{selectedDetail}</p>}
          </>
        )}
      </Modal>
    </div>
  )
}
