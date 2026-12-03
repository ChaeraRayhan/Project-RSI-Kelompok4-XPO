import { Suspense, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Icon } from '../Icon'
import { LoadingPanel } from '../LoadingPanel'
import { PageErrorBoundary } from '../PageErrorBoundary'
import { useAuth } from '../../context/AuthContext'
import { IMAGES } from '../../lib/images'
import { EASE_OUT } from '../../lib/motion'
import { ROUTES, homeFor, pageLabelOf, panelLabelFor } from '../../lib/navigation'
import { ROLE_LABELS, initialsOf } from '../../lib/profile'
import { SITE } from '../../lib/site'

/*
 * Kerangka panel admin (admin & super_admin), mengikuti gambaran desain "Admin sidebar":
 * sidebar merah kiri (warna utama situs; logo, menu, tautan toko, identitas), bilah atas (breadcrumb, jam berjalan, peran),
 * isi halaman, dan footer. Warna memakai token tema yang sama dengan halaman pelanggan.
 * Menu disesuaikan dengan hak akses backend: admin → Pesanan & Pembayaran, Katalog, Portofolio;
 * super_admin (gabungan admin + pelanggan) → ditambah Dashboard & Log, Kelola Pelanggan, Kelola Admin, Profil Saya
 * (endpoint /admin/* hanya super_admin; /profile hanya customer & super_admin).
 */

interface AdminMenuItem {
  to: string
  label: string
  icon: string
  /** Hanya untuk super_admin. */
  superOnly?: boolean
}

const MENU: AdminMenuItem[] = [
  { to: ROUTES.adminDashboard, label: 'Dashboard & Log', icon: 'monitoring', superOnly: true },
  { to: ROUTES.adminOrders, label: 'Pesanan & Pembayaran', icon: 'shopping_bag' },
  { to: ROUTES.adminCustomers, label: 'Kelola Pelanggan', icon: 'group', superOnly: true },
  { to: ROUTES.adminPortfolio, label: 'Kelola Portofolio', icon: 'photo_library' },
  { to: ROUTES.adminCatalog, label: 'Kelola Katalog', icon: 'menu_book' },
  { to: ROUTES.adminAccounts, label: 'Kelola Admin', icon: 'admin_panel_settings', superOnly: true },
  { to: ROUTES.adminProfile, label: 'Profil Saya', icon: 'person', superOnly: true },
]

const DATE_FORMAT = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const TIME_FORMAT = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })

/** Tanggal & jam yang berjalan (diperbarui setiap detik) di bilah atas panel admin. */
function LiveClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  return (
    <span className="hidden items-center gap-1.5 text-body-sm text-outline md:inline-flex" aria-label="Tanggal dan jam sekarang">
      <Icon name="schedule" className="text-[16px]" />
      <span>{DATE_FORMAT.format(now)}</span>
      <span aria-hidden="true">•</span>
      <time dateTime={now.toISOString()} className="font-semibold text-on-surface-variant tabular-nums">
        {TIME_FORMAT.format(now).replace(/:/g, '.')} WIB
      </time>
    </span>
  )
}

function Sidebar({ onNavigate }: { onNavigate: () => void }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  if (!user) return null
  const isSuper = user.role === 'super_admin'
  const items = MENU.filter((item) => !item.superOnly || isSuper)

  async function handleLogout() {
    setIsLoggingOut(true)
    navigate(ROUTES.home)
    try {
      await logout()
    } finally {
      setIsLoggingOut(false)
    }
  }

  return (
    <div className="flex h-full flex-col gap-8 bg-primary-container px-5 py-7 text-on-primary">
      <Link to={homeFor(user.role)} onClick={onNavigate} className="flex items-center gap-3">
        <img src={IMAGES.LOGO_HEADER} alt={SITE.name} className="h-10 w-auto brightness-0 invert" />
      </Link>

      <nav aria-label="Menu admin" className="flex flex-col gap-1.5">
        <p className="mb-1 px-3 text-[10px] font-semibold tracking-[0.17em] text-on-primary/75 uppercase">{isSuper ? 'Ruang Kerja Super Admin' : 'Ruang Kerja Admin'}</p>
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-label-md transition-colors ${
                isActive ? 'bg-surface-container-lowest font-semibold text-primary shadow-md' : 'text-on-primary hover:bg-white/15'
              }`
            }
          >
            <Icon name={item.icon} className="text-[20px]" />
            <span className="flex-1">{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <Link
        to={ROUTES.home}
        onClick={onNavigate}
        className="flex flex-col gap-1 rounded-lg border border-white/20 p-4 transition-colors hover:bg-white/10"
      >
        <span className="text-label-md">Lihat Toko</span>
        <span className="flex items-center gap-1 text-body-sm text-on-primary/75">
          Buka halaman pelanggan
          <Icon name="open_in_new" className="text-[14px]" />
        </span>
      </Link>

      <div className="mt-auto flex flex-col gap-3 border-t border-white/15 pt-5">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-container-lowest text-label-md font-bold text-primary"
          >
            {initialsOf(user.nama)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-label-md" title={user.nama}>
              {user.nama}
            </p>
            <p className="truncate text-body-sm text-on-primary/75">{ROLE_LABELS[user.role]}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="flex h-10 items-center justify-center gap-2 rounded-lg border border-white/20 text-label-md transition-colors hover:bg-white/10 disabled:opacity-60"
        >
          <Icon name="logout" className="text-[18px]" />
          Keluar
        </button>
      </div>
    </div>
  )
}

export function AdminLayout() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  useEffect(() => {
    window.scrollTo(0, 0)
    setIsMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!isMenuOpen) return
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMenuOpen(false)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isMenuOpen])

  const panelLabel = user ? panelLabelFor(user.role) : 'Panel Admin'
  const pageLabel = pageLabelOf(pathname) ?? panelLabel

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar desktop */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 overflow-y-auto lg:block">
        <Sidebar onNavigate={() => undefined} />
      </aside>

      {/* Sidebar HP (laci) */}
      <AnimatePresence>
      {isMenuOpen && (
        <motion.div
          key="menu-admin"
          className="fixed inset-0 z-50 flex lg:hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <button type="button" aria-label="Tutup menu admin" onClick={() => setIsMenuOpen(false)} className="no-press absolute inset-0 bg-black/40" />
          <motion.aside
            id="menu-admin-hp"
            className="relative h-full w-72 max-w-[85vw] overflow-y-auto shadow-xl"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.32, ease: EASE_OUT }}
          >
            <Sidebar onNavigate={() => setIsMenuOpen(false)} />
          </motion.aside>
        </motion.div>
      )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-4 border-b border-outline-variant/40 bg-surface-container-lowest/95 px-margin-mobile backdrop-blur sm:px-8 lg:h-20">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setIsMenuOpen(true)}
              aria-label="Buka menu admin"
              aria-expanded={isMenuOpen}
              aria-controls="menu-admin-hp"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-on-surface hover:bg-surface-container-low lg:hidden"
            >
              <Icon name="menu" className="text-[24px]" />
            </button>
            <p className="truncate text-body-sm text-outline">
              {panelLabel} <span aria-hidden="true">/</span> <span className="text-on-surface-variant">{pageLabel}</span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-4">
            <LiveClock />
            {user && (
              <span className="rounded-full bg-primary-fixed/50 px-3 py-1 text-label-sm font-semibold text-primary">
                {ROLE_LABELS[user.role]}
              </span>
            )}
          </div>
        </header>

        <main className="flex-1 px-margin-mobile py-6 sm:px-8 lg:px-9 lg:py-9">
          <motion.div
            key={pathname}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.28, ease: EASE_OUT }}
          >
            <PageErrorBoundary>
              <Suspense fallback={<LoadingPanel label="Memuat halaman…" />}>
                <Outlet />
              </Suspense>
            </PageErrorBoundary>
          </motion.div>
        </main>

        <footer className="flex flex-col gap-1 px-margin-mobile pb-8 text-body-sm text-outline sm:flex-row sm:justify-between sm:px-8 lg:px-9">
          <span>© {new Date().getFullYear()} {SITE.name}</span>
          <span className="flex items-center gap-1.5 text-secondary">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-secondary" />
            Masuk sebagai {user?.email}
          </span>
        </footer>
      </div>
    </div>
  )
}
