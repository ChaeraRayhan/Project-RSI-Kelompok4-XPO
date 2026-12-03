import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { CART_PANEL_ID, CartPanel } from '../components/CartPanel'
import { Icon } from '../components/Icon'
import { PageHero } from '../components/PageHero'
import { Modal } from '../components/Modal'
import { OrderSteps } from '../components/OrderSteps'
import { Pagination } from '../components/Pagination'
import { ProductCard } from '../components/ProductCard'
import { CardGridSkeleton } from '../components/CardGridSkeleton'
import { Reveal } from '../components/motion/Reveal'
import { useApiData } from '../hooks/useApiData'
import { useCart } from '../hooks/useCart'
import { useDebouncedValue } from '../hooks/useDebouncedValue'
import { catalogApi } from '../lib/api'
import {
  LOW_STOCK_THRESHOLD,
  applyStockFilter,
  isLowStock,
  sortProducts,
  specDetail,
  specSummary,
} from '../lib/catalog'
import type { SortOption, StockFilter } from '../lib/catalog'
import { formatRupiah } from '../lib/format'
import { EASE_OUT, SPRING_SOFT } from '../lib/motion'
import { ROUTES, SHOPPER_ROLES } from '../lib/navigation'
import { printServiceForProduct } from '../lib/printing'
import { scrollToElement, scrollToTop } from '../lib/smoothScroll'
import { SITE } from '../lib/site'
import { subcategoriesFor, subcategoryFromSearch } from '../lib/subcategories'
import { useAuth } from '../context/AuthContext'
import { isOrderingClosedFor, OUTSIDE_OPERATING_HOURS_MESSAGE } from '../lib/operatingHours'
import { useLoginPrompt } from '../context/LoginPromptContext'
import type { CartItem } from '../types/cart'
import type { Product } from '../types/catalog'

/*
 * Katalog produk (butuh login di frontend, lihat RequireAuth; endpoint produk di backend tetap publik).
 * TERSAMBUNG KE BACKEND.
 *
 *   GET /api/v1/categories                         → tombol kategori
 *   GET /api/v1/products?search=&category=&page=&per_page=12
 *       → data + meta. Kolom cari (jeda 0,4 detik) & tombol kategori dikirim sebagai query;
 *         ganti halaman = ganti `page`.
 *       → hanya produk status 'aktif'. `harga` bernilai null kalau belum login (TSD #12):
 *         kartu menampilkan "Masuk untuk lihat harga".
 *   Detail  → data dari daftar sudah cukup (deskripsi + spesifikasi);
 *             GET /api/v1/products/{id} hanya bila halaman detail terpisah dibuat.
 *   Keranjang (panel kanan) → useCart: GET/POST/PUT/DELETE /api/v1/cart (customer & super_admin;
 *             admin tidak punya keranjang → panel disembunyikan, tombol Pesan memunculkan pop-up akses).
 *   Pesan   → POST /api/v1/cart { productId, qty: 1 } (customer & super_admin).
 *             Belum login → pop-up "harus masuk" (useLoginPrompt). Admin tidak bisa belanja (403).
 *             409 ERR-PSN-01 → stok tidak cukup / produk tidak tersedia.
 *   Filter ketersediaan & urutan: backend BELUM punya parameternya, jadi dijalankan
 *   di browser hanya untuk halaman yang sedang tampil.
 */

const PER_PAGE = 12

/** Gerak notifikasi kecil di bawah layar. */
const TOAST_MOTION = {
  initial: { opacity: 0, y: 28, scale: 0.96 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: 16, transition: { duration: 0.16 } },
  transition: SPRING_SOFT,
}


const GUARANTEES = [
  {
    icon: 'precision_manufacturing',
    title: 'Warna Terkalibrasi',
    description:
      'Menggunakan mesin cetak digital lab bersertifikat internasional dengan ketajaman warna sesuai file asli Anda.',
    iconClass: 'bg-primary-fixed text-primary',
  },
  {
    icon: 'local_shipping',
    title: 'Packing Kayu & Bubble',
    description:
      'Pengiriman aman area Salatiga & sekitarnya. Pengemasan anti pecah bergaransi ganti baru jika rusak saat pengantaran.',
    iconClass: 'bg-secondary-fixed text-secondary',
  },
  {
    icon: 'support_agent',
    title: 'Konsultasi Desain & Mockup',
    description:
      'Bingung memilih ukuran pigura atau layout album? Tim Xpress Photo siap membantu lewat WhatsApp.',
    iconClass: 'bg-primary-fixed text-primary',
  },
]

const SELECT_WRAPPER =
  'flex w-full items-center gap-2 rounded-xl bg-surface-container-low px-3 py-1.5 sm:w-auto'
const SELECT_CLASS =
  'min-w-0 flex-1 cursor-pointer bg-transparent text-label-md font-semibold text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-container/40 rounded'
const PILL_BASE = 'shrink-0 rounded-full px-5 py-2 text-label-md transition-all'
const PILL_ACTIVE = 'bg-primary-container text-on-primary shadow-md'
const PILL_IDLE = 'bg-surface-container-low text-secondary hover:bg-surface-container-high hover:text-primary'

/** Kategori awal dari URL, mis. /katalog?category=2 (dipakai tombol dari Portofolio). */
function categoryFromSearch(search: string) {
  const value = Number(new URLSearchParams(search).get('category'))
  return Number.isInteger(value) && value > 0 ? value : null
}

export function CatalogPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { requireLogin } = useLoginPrompt()
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState<number | null>(() => categoryFromSearch(location.search))
  // Subkategori dari Portofolio (/katalog?category=3&subkategori=Album%20Magnetik); null = semua.
  const [subkategori, setSubkategori] = useState<string | null>(() => subcategoryFromSearch(location.search))
  const [stockFilter, setStockFilter] = useState<StockFilter>('all')
  const [sort, setSort] = useState<SortOption>('name')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Product | null>(null)
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null)
  const debouncedSearch = useDebouncedValue(search.trim())

  const canShop = user !== null && SHOPPER_ROLES.includes(user.role)
  const isGuestCart = !user
  const cart = useCart(canShop)

  const categoriesData = useApiData(() => catalogApi.categories(), [])
  const productsData = useApiData(
    () => catalogApi.products({ search: debouncedSearch, category: categoryId, subkategori, page, per_page: PER_PAGE }),
    [debouncedSearch, categoryId, subkategori, page],
  )
  const categories = useMemo(() => categoriesData.data ?? [], [categoriesData.data])
  const meta = productsData.data?.meta ?? null
  // Jumlah seluruh produk aktif (tanpa filter) untuk ringkasan di hero.
  const totalProducts = useApiData(() => catalogApi.products({ per_page: 1 }), [])

  // Ringkasan di kanan judul: angka dari data katalog + info layanan toko yang sebenarnya (bukan klaim).
  const heroStats = [
    { value: totalProducts.data ? `${totalProducts.data.meta.total}` : '–', label: 'Produk siap dipesan' },
    { value: categoriesData.data ? `${categories.length}` : '–', label: 'Kategori produk' },
    { value: 'Ambil/Kirim', label: 'Ambil di toko atau dikirim' },
    { value: SITE.hours[0].time.replace(' WIB', '').replace(' - ', '–'), label: `${SITE.hours[0].day} (WIB)` },
  ]

  // Kata kunci / kategori berubah → kembali ke halaman 1.
  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, categoryId, subkategori])

  const categoryNames = useMemo(
    () => new Map(categories.map((category) => [category.id, category.nama])),
    [categories],
  )
  const subcategoryOptions = categoryId !== null ? subcategoriesFor(categoryNames.get(categoryId)) : []


  // Cari & kategori disaring backend; ketersediaan & urutan disaring di browser untuk halaman ini.
  const visibleProducts = useMemo(
    () => sortProducts(applyStockFilter(productsData.data?.data ?? [], stockFilter), sort),
    [productsData.data, stockFilter, sort],
  )

  const closeDetail = useCallback(() => setSelected(null), [])

  async function handleOrder(product: Product): Promise<boolean> {
    setSelected(null)
    // Pengunjung: pop-up "harus masuk", setelah login kembali ke katalog.
    if (!user) {
      requireLogin({ redirectTo: ROUTES.catalog, action: 'memesan produk' })
      return false
    }
    // Admin tidak punya keranjang (backend 403).
    if (!canShop) {
      requireLogin({ reason: 'forbidden' })
      return false
    }
    // Di luar jam operasional (Senin–Sabtu 09.00–18.00 WIB) customer tidak bisa memesan.
    if (isOrderingClosedFor(user.role)) {
      setToast({ message: OUTSIDE_OPERATING_HOURS_MESSAGE, tone: 'error' })
      return false
    }
    // Produk cetak butuh foto → lanjut di Percetakan dengan produk ini sudah terpilih.
    if (printServiceForProduct(product.nama, categoryNames.get(product.categoryId))) {
      navigate(`${ROUTES.printing}?produk=${product.id}`)
      return false
    }
    // Stok sudah habis / sudah penuh di keranjang → beri tahu tanpa memanggil backend.
    const inCart = cart.cart.items.find((item) => item.product.id === product.id)?.qty ?? 0
    if (product.stok <= 0) {
      setToast({ message: `Maaf, stok ${product.nama} sedang habis.`, tone: 'error' })
      return false
    }
    if (inCart >= product.stok) {
      setToast({ message: `Stok ${product.nama} tinggal ${product.stok} dan semuanya sudah ada di keranjang Anda.`, tone: 'error' })
      return false
    }
    const failure = await cart.add(product.id, 1)
    if (failure?.code === 'ERR-PSN-01') cart.reload()
    setToast(
      failure
        ? { message: failure.code === 'ERR-PSN-01' ? `Stok ${product.nama} tidak mencukupi. Stok baru saja berubah, silakan muat ulang halaman.` : failure.message, tone: 'error' }
        : { message: `${product.nama} masuk keranjang!`, tone: 'success' },
    )
    return !failure
  }

  async function handleChangeQty(item: CartItem, qty: number) {
    const safeQty = Math.min(Math.max(qty, 1), item.product.stok)
    if (safeQty === item.qty) return
    const failure = await cart.update(item.id, safeQty)
    if (failure?.code === 'ERR-PSN-01') cart.reload()
    if (failure) {
      setToast({
        message: failure.code === 'ERR-PSN-01' ? `Stok ${item.product.nama} tidak mencukupi untuk ${safeQty} buah.` : failure.message,
        tone: 'error',
      })
    }
  }

  async function handleRemove(item: CartItem) {
    const failure = await cart.remove(item.id)
    if (failure) setToast({ message: failure, tone: 'error' })
  }

  function handleCheckout() {
    if (!user) {
      requireLogin({ redirectTo: ROUTES.orders })
      return
    }
    if (isOrderingClosedFor(user.role)) {
      setToast({ message: OUTSIDE_OPERATING_HOURS_MESSAGE, tone: 'error' })
      return
    }
    navigate(ROUTES.orders)
  }

  // Ganti kategori → subkategori kembali ke "semua".
  function chooseCategory(next: number | null) {
    setCategoryId(next)
    setSubkategori(null)
  }

  function resetFilters() {
    setSearch('')
    setCategoryId(null)
    setSubkategori(null)
    setStockFilter('all')
    setSort('name')
    setPage(1)
  }

  // Notifikasi kecil hilang sendiri setelah 3,5 detik.
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3500)
    return () => window.clearTimeout(timer)
  }, [toast])

  const selectedDetail = selected ? specDetail(selected) : null
  const selectedSummary = selected ? specSummary(selected) : null

  return (
    <div className="flex w-full flex-col">
      <PageHero
        crumb="Katalog Produk"
        title="Karya Terbaik untuk Setiap Momen"
        description="Pilih produk foto, bingkai, dan album dari Xpress Photo Salatiga. Stok dan harga tampil langsung dari toko, pesanan bisa diambil di toko atau dikirim ke alamat Anda."
        stats={heroStats}
      />

      {/* Langkah pemesanan untuk pembeli: Pilih Produk → Detail Pesanan → Pembayaran & Pengiriman */}
      {canShop && (
        <div className="mx-auto w-full max-w-7xl px-margin-mobile pt-8 sm:px-margin">
          <OrderSteps current={0} entry="produk" />
        </div>
      )}

      {/* Filter */}
      <section className="mx-auto w-full max-w-7xl px-margin-mobile py-8 sm:px-margin">
        <div className="flex flex-col gap-6 rounded-2xl bg-surface-container-lowest p-6 shadow-sm">
          <div className="flex flex-col items-center justify-between gap-4 lg:flex-row">
            <div className="relative w-full lg:w-96">
              <label htmlFor="catalog-search" className="sr-only">
                Cari produk
              </label>
              <Icon
                name="search"
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[20px] text-outline"
              />
              <input
                id="catalog-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari bingkai kayu, stiker, album..."
                className="h-11 w-full rounded-xl bg-surface-container-low pr-4 pl-10 text-body-md text-on-surface shadow-inner placeholder:text-outline focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary-container/20 focus:outline-none"
              />
            </div>

            <div className="flex w-full flex-wrap items-center justify-start gap-3 lg:w-auto lg:justify-end">
              <div className={SELECT_WRAPPER}>
                <Icon name="inventory_2" className="text-[18px] text-secondary" />
                <label htmlFor="stock-filter" className="text-label-sm text-on-surface-variant uppercase">
                  Ketersediaan:
                </label>
                <select
                  id="stock-filter"
                  value={stockFilter}
                  onChange={(event) => setStockFilter(event.target.value as StockFilter)}
                  className={SELECT_CLASS}
                >
                  <option value="all">Semua Stok</option>
                  <option value="available">Stok Tersedia</option>
                  <option value="low">Stok Terbatas (≤{LOW_STOCK_THRESHOLD})</option>
                </select>
              </div>
              <div className={SELECT_WRAPPER}>
                <Icon name="swap_vert" className="text-[18px] text-secondary" />
                <label htmlFor="sort-filter" className="text-label-sm text-on-surface-variant uppercase">
                  Urutkan:
                </label>
                <select
                  id="sort-filter"
                  value={sort}
                  onChange={(event) => setSort(event.target.value as SortOption)}
                  className={SELECT_CLASS}
                >
                  <option value="name">Nama (A–Z)</option>
                  <option value="price-asc">Harga Terendah</option>
                  <option value="price-desc">Harga Tertinggi</option>
                  <option value="stock-desc">Stok Terbanyak</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-2" role="group" aria-label="Filter kategori">
            <button
              type="button"
              onClick={() => chooseCategory(null)}
              aria-pressed={categoryId === null}
              className={`${PILL_BASE} ${categoryId === null ? PILL_ACTIVE : PILL_IDLE}`}
            >
              Semua Produk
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

          {categoryId !== null && subcategoryOptions.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-2" role="group" aria-label="Filter subkategori">
              <button
                type="button"
                onClick={() => setSubkategori(null)}
                aria-pressed={subkategori === null}
                className={`${PILL_BASE} ${subkategori === null ? PILL_ACTIVE : PILL_IDLE}`}
              >
                Semua {categoryNames.get(categoryId)}
              </button>
              {subcategoryOptions.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setSubkategori(option)}
                  aria-pressed={subkategori === option}
                  className={`${PILL_BASE} ${subkategori === option ? PILL_ACTIVE : PILL_IDLE}`}
                >
                  {option}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between pt-2 text-body-sm text-secondary">
            <p className="flex items-center gap-2" aria-live="polite">
              <span className="inline-block h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
              <span>
                Menampilkan <strong className="font-semibold text-on-surface">{visibleProducts.length}</strong>{' '}
                dari <strong>{meta?.total ?? 0}</strong> Produk Siap Pesan
              </span>
            </p>
            <div className="hidden items-center gap-3 text-outline sm:flex">
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-primary" aria-hidden="true" /> Stok Cukup
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-error" aria-hidden="true" /> Menipis
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Grid produk + keranjang */}
      <section className="mx-auto w-full max-w-7xl px-margin-mobile pb-16 sm:px-margin">
        <div className="flex flex-col items-start gap-gutter xl:flex-row">
          <div className="w-full min-w-0 flex-1">
            {productsData.error ? (
              <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl bg-surface-container-lowest p-10 text-center shadow-sm">
                <Icon name="cloud_off" className="text-[40px] text-outline" />
                <p className="text-body-md text-on-surface">{productsData.error}</p>
                <button
                  type="button"
                  onClick={productsData.reload}
                  className="rounded-xl bg-primary-container px-5 py-2 text-label-md text-on-primary transition-colors hover:bg-primary"
                >
                  Coba Lagi
                </button>
              </div>
            ) : productsData.isLoading && !productsData.data ? (
              <CardGridSkeleton label="Memuat produk…" className="grid grid-cols-1 gap-gutter md:grid-cols-2 lg:grid-cols-3" imageClassName="h-52" />
            ) : visibleProducts.length > 0 ? (
              <div className="grid grid-cols-1 gap-gutter md:grid-cols-2 lg:grid-cols-3">
                <AnimatePresence mode="popLayout">
                  {visibleProducts.map((product, index) => (
                    <motion.div
                      key={product.id}
                      layout="position"
                      className="flex"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE_OUT, delay: Math.min(index, 8) * 0.04 } }}
                      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}
                      transition={{ layout: SPRING_SOFT }}
                    >
                      <ProductCard
                        product={product}
                        categoryName={categoryNames.get(product.categoryId) ?? 'Lainnya'}
                        onShowDetail={setSelected}
                        onOrder={handleOrder}
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 rounded-2xl bg-surface-container-lowest p-10 text-center shadow-sm">
                <Icon name="search_off" className="text-[40px] text-outline" />
                <p className="text-headline-sm text-on-surface">Produk tidak ditemukan</p>
                <p className="text-body-sm text-on-surface-variant">
                  Coba kata kunci lain atau tampilkan semua produk.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-xl bg-primary-container px-5 py-2 text-label-md text-on-primary transition-colors hover:bg-primary"
                >
                  Reset Filter
                </button>
              </div>
            )}
          </div>

          {/* Admin tidak punya keranjang (backend /cart hanya customer & super_admin). */}
          {(isGuestCart || canShop) && (
            <CartPanel
              items={cart.cart.items}
              isGuest={isGuestCart}
              onLogin={() => requireLogin({ redirectTo: ROUTES.catalog, action: 'melihat keranjang' })}
              onChangeQty={handleChangeQty}
              onRemove={handleRemove}
              onCheckout={handleCheckout}
            />
          )}
        </div>

        {meta && meta.last_page > 1 && (
          <div className="mt-12">
            <Pagination
              meta={meta}
              itemLabel="item katalog"
              onPageChange={(next) => {
                setPage(next)
                scrollToTop()
              }}
            />
          </div>
        )}
      </section>

      {/* Jaminan */}
      <section className="w-full bg-surface-container-low px-margin-mobile py-12 sm:px-margin">
        <Reveal as="ul" className="mx-auto grid max-w-7xl grid-cols-1 gap-6 md:grid-cols-3">
          {GUARANTEES.map((item) => (
            <li
              key={item.title}
              className="lift flex items-start gap-4 rounded-2xl bg-surface-container-lowest p-6 shadow-sm"
            >
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${item.iconClass}`}
              >
                <Icon name={item.icon} className="text-[26px]" />
              </div>
              <div>
                <h2 className="text-headline-sm text-on-surface">{item.title}</h2>
                <p className="mt-1 text-body-sm text-on-surface-variant">{item.description}</p>
              </div>
            </li>
          ))}
        </Reveal>
      </section>

      {/* Detail produk */}
      <Modal
        open={selected !== null}
        onClose={closeDetail}
        eyebrow="Spesifikasi Lengkap Produk"
        title={selected?.nama ?? ''}
        footer={
          selected && (
            <>
              <button
                type="button"
                disabled={selected.stok <= 0}
                onClick={() => void handleOrder(selected)}
                className="flex items-center gap-2 rounded-xl bg-primary-container px-6 py-2.5 text-label-md font-semibold text-on-primary shadow-[0_4px_12px_-2px_rgba(163,59,43,0.3)] transition-all hover:bg-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Icon name="shopping_cart" className="text-[18px]" />
                {printServiceForProduct(selected.nama, categoryNames.get(selected.categoryId)) ? 'Unggah Foto untuk Dicetak' : 'Pesan Produk Ini'}
              </button>
            </>
          )
        }
      >
        {selected && (
          <>
            <div className="-mt-2 flex flex-wrap items-center gap-3">
              {selected.harga === null ? (
                <Link
                  to={`${ROUTES.login}?redirect=${encodeURIComponent(ROUTES.catalog)}`}
                  className="text-label-lg font-semibold text-primary hover:underline"
                >
                  Masuk untuk lihat harga
                </Link>
              ) : (
                <span className="text-headline-md font-extrabold text-primary">
                  {formatRupiah(selected.harga)}
                </span>
              )}
              <span
                className={`rounded-lg px-2.5 py-1 text-label-sm ${
                  isLowStock(selected)
                    ? 'bg-error-container/40 text-error'
                    : 'bg-surface-container-high text-on-surface-variant'
                }`}
              >
                Ketersediaan: {selected.stok}
              </span>
            </div>
            {selected.deskripsi && <p className="text-body-md text-on-surface-variant">{selected.deskripsi}</p>}
            {/* Kotak spesifikasi hanya tampil bila produk memang punya spesifikasi. */}
            {(selectedSummary || selectedDetail) && (
              <div className="flex flex-col gap-2 rounded-xl bg-surface-container-low p-4">
                <span className="flex items-center gap-1.5 text-label-md font-semibold text-on-surface">
                  <Icon name="description" className="text-[18px] text-primary" />
                  Spesifikasi Produk
                </span>
                {selectedSummary && <p className="text-label-sm tracking-wider text-outline uppercase">{selectedSummary}</p>}
                {selectedDetail && <p className="text-body-md whitespace-pre-line text-on-surface-variant">{selectedDetail}</p>}
              </div>
            )}
          </>
        )}
      </Modal>

      {/* Notifikasi pilih produk */}
      <AnimatePresence mode="wait">
      {toast && toast.tone === 'error' && (
        <motion.div key={`error-${toast.message}`} {...TOAST_MOTION} className="fixed bottom-6 left-1/2 z-40 w-[calc(100%-2rem)] max-w-md -translate-x-1/2" role="alert">
          <div className="flex items-center gap-4 rounded-2xl bg-surface-container-lowest px-5 py-4 text-on-surface shadow-xl">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-error-container text-error">
              <Icon name="error" className="text-[22px]" />
            </div>
            <p className="min-w-0 flex-1 text-body-md">{toast.message}</p>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Tutup pesan"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-outline hover:bg-surface-container-low"
            >
              <Icon name="close" className="text-[18px]" />
            </button>
          </div>
        </motion.div>
      )}

      {toast && toast.tone === 'success' && (
        <motion.div key={`success-${toast.message}`} {...TOAST_MOTION} className="fixed bottom-6 left-1/2 z-40 w-[calc(100%-2rem)] max-w-md -translate-x-1/2" role="status">
          <div className="flex items-center gap-4 rounded-2xl bg-surface-container-lowest px-5 py-4 text-on-surface shadow-xl">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary">
              <Icon name="check" className="text-[22px]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-headline-sm">{toast.message}</p>
              <p className="text-body-sm text-on-surface-variant">Cek keranjang di samping untuk lanjut memesan.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setToast(null)
                scrollToElement(document.getElementById(CART_PANEL_ID))
              }}
              className="shrink-0 rounded-xl bg-primary-container px-4 py-2 text-label-md font-semibold text-on-primary transition-colors hover:bg-primary"
            >
              Lihat Keranjang
            </button>
          </div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  )
}
