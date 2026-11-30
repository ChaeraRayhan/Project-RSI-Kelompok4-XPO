import { useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'motion/react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Icon } from './Icon'
import { Logo } from './Logo'
import { NAV_ITEMS, PROFILE_ROLES, ROUTES, SHOPPER_ROLES, isLoginRequired, panelLabelFor } from '../lib/navigation'
import type { NavItem } from '../lib/navigation'
import { useAuth } from '../context/AuthContext'
import { useLoginPrompt } from '../context/LoginPromptContext'
import { ADMIN_ROLES } from '../lib/admin'
import { EASE_OUT, SPRING_SOFT } from '../lib/motion'
import { initialsOf } from '../lib/profile'

const NAV_LINK_BASE =
  'relative rounded-lg px-3 py-2 text-label-lg whitespace-nowrap transition-colors lg:px-2.5 xl:px-3'
const NAV_LINK_ACTIVE = 'font-bold text-primary'
/** Latar menu aktif; berpindah halus antar menu lewat layoutId. */
const NAV_PILL = 'absolute inset-0 rounded-lg border border-outline-variant/40 bg-surface-container'
const NAV_LINK_IDLE =
  'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'

function navLinkClass({ isActive }: { isActive: boolean }) {
  return `${NAV_LINK_BASE} ${isActive ? NAV_LINK_ACTIVE : NAV_LINK_IDLE}`
}

const REGISTER_LINK_BASE = 'rounded-lg px-3 py-2 text-label-lg whitespace-nowrap transition-colors'
const REGISTER_LINK_IDLE =
  'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
const REGISTER_LINK_ACTIVE = 'bg-surface-container font-bold text-primary'
const LOGIN_BUTTON_CLASS =
  'press flex items-center justify-center gap-1.5 rounded-full bg-primary-container px-5 py-2 whitespace-nowrap text-label-lg font-semibold text-on-primary shadow-sm transition-all hover:bg-primary'

const MOBILE_MENU_ID = 'menu-utama-mobile'

const LOGOUT_BUTTON_CLASS =
  'flex items-center justify-center gap-1.5 rounded-full border border-primary/40 px-4 py-2 whitespace-nowrap text-label-lg text-primary transition-colors hover:bg-surface-container-low disabled:opacity-60'

/** Nama depan untuk sapaan singkat di navbar. */
function firstName(nama: string) {
  return nama.trim().split(/\s+/)[0] ?? nama
}


const MENU_ITEM_CLASS =
  'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-label-lg text-on-surface transition-colors hover:bg-surface-container-low hover:text-primary'

interface AccountMenuProps {
  nama: string
  email: string
  canEditProfile: boolean
  canShop: boolean
  /** admin → "Panel Admin", super_admin → "Panel Super Admin"; null = tidak ada tautan panel (pelanggan). */
  panelLabel: string | null
  isLoggingOut: boolean
  onLogout: () => void
}

/** Tombol akun (desktop) yang membuka menu: Profil Saya (sudah berisi Ubah Kata Sandi), Pesanan Saya, Keluar. */
function AccountMenu({ nama, email, canEditProfile, canShop, panelLabel, isLoggingOut, onLogout }: AccountMenuProps) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  // Klik di luar menu atau tombol Escape → menu tertutup.
  useEffect(() => {
    if (!isOpen) return
    const handlePointer = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setIsOpen(false)
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }
    document.addEventListener('pointerdown', handlePointer)
    window.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('pointerdown', handlePointer)
      window.removeEventListener('keydown', handleKey)
    }
  }, [isOpen])

  const close = () => setIsOpen(false)

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-controls="menu-akun"
        title={`${nama} (${email})`}
        className={`flex max-w-48 items-center gap-1.5 rounded-full py-1.5 pr-2.5 pl-1.5 text-label-lg transition-colors ${
          isOpen ? 'bg-primary-fixed/50 text-primary' : 'bg-surface-container text-on-surface hover:text-primary'
        }`}
      >
        <span
          aria-hidden="true"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-container text-label-sm font-bold text-on-primary"
        >
          {initialsOf(nama)}
        </span>
        <span className="truncate">{firstName(nama)}</span>
        <Icon name={isOpen ? 'expand_less' : 'expand_more'} className="shrink-0 text-[18px]" />
      </button>

      <AnimatePresence>
      {isOpen && (
        <motion.div
          key="menu-akun"
          initial={{ opacity: 0, y: -8, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.98 }}
          transition={{ duration: 0.18, ease: EASE_OUT }}
          id="menu-akun"
          role="menu"
          aria-label="Menu akun"
          className="absolute top-full right-0 mt-2 w-64 origin-top-right rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-2 shadow-xl"
        >
          <div className="border-b border-surface-container-high px-3 pt-1 pb-3">
            <p className="truncate text-label-lg text-on-surface">{nama}</p>
            <p className="truncate text-body-sm text-on-surface-variant">{email}</p>
          </div>
          <div className="flex flex-col gap-0.5 pt-2">
            {panelLabel && (
              <Link role="menuitem" to={ROUTES.adminHome} onClick={close} className={MENU_ITEM_CLASS}>
                <Icon name="admin_panel_settings" className="text-[20px] text-secondary" />
                {panelLabel}
              </Link>
            )}
            {canEditProfile && (
              <Link role="menuitem" to={ROUTES.profile} onClick={close} className={MENU_ITEM_CLASS}>
                <Icon name="manage_accounts" className="text-[20px] text-secondary" />
                Profil Saya
              </Link>
            )}
            {canShop && (
              <Link role="menuitem" to={ROUTES.orderStatus} onClick={close} className={MENU_ITEM_CLASS}>
                <Icon name="receipt_long" className="text-[20px] text-secondary" />
                Pesanan Saya
              </Link>
            )}
            <div className="mt-1 border-t border-surface-container-high pt-1">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  close()
                  onLogout()
                }}
                disabled={isLoggingOut}
                className={`${MENU_ITEM_CLASS} text-primary disabled:opacity-60`}
              >
                <Icon name="logout" className="text-[20px]" />
                Keluar
              </button>
            </div>
          </div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  )
}

/**
 * Navbar utama untuk pengunjung dan customer. Bagian kanan mengikuti AuthContext:
 *   pengunjung → Registrasi + Login
 *   sudah login → nama + Keluar (POST /auth/logout)
 *   customer & super_admin → ikon Pesanan Saya (/pesanan) + menu akun (Profil Saya, Pesanan Saya, Keluar).
 *   Ubah Kata Sandi ada di dalam halaman Profil Saya (permintaan Naila 26 Nov). admin → ditambah "Panel Admin", super_admin → "Panel Super Admin" (halaman awal sesuai role).
 */
export function Navbar() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const { user, isReady, logout } = useAuth()
  const { requireLogin } = useLoginPrompt()
  const navigate = useNavigate()
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  const [isCompact, setIsCompact] = useState(false)
  const { scrollY } = useScroll()
  useMotionValueEvent(scrollY, 'change', (value) => setIsCompact(value > 24))

  const closeMenu = () => setIsMenuOpen(false)

  async function handleLogout() {
    closeMenu()
    setIsLoggingOut(true)
    // Pindah ke Beranda dulu supaya halaman terkunci tidak memunculkan pop-up "harus masuk".
    navigate(ROUTES.home)
    try {
      await logout()
    } finally {
      setIsLoggingOut(false)
    }
  }


  // Menu yang butuh login: pengunjung tetap di halaman ini dan melihat pop-up "harus masuk".
  function handleNavClick(event: MouseEvent<HTMLAnchorElement>, item: NavItem) {
    closeMenu()
    if (!user && isLoginRequired(item.to)) {
      event.preventDefault()
      requireLogin({ redirectTo: item.to })
    }
  }

  // Tombol Escape menutup menu HP.
  useEffect(() => {
    if (!isMenuOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMenuOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isMenuOpen])

  return (
    <motion.header
      layoutRoot
      className={`fixed top-0 left-0 z-50 w-full border-b border-outline-variant/30 bg-surface-container-lowest/95 backdrop-blur-xl transition-shadow duration-300 ${
        isCompact ? 'shadow-[0_6px_24px_-8px_rgb(87_36_20/0.16)]' : 'shadow-[0_1px_8px_rgba(0,0,0,0.04)]'
      }`}
    >
      <div className={`mx-auto flex ${isCompact ? 'h-16' : 'h-20'} transition-[height] duration-300 max-w-7xl items-center justify-between gap-gutter px-margin-mobile sm:px-margin`}>
        <Logo onClick={closeMenu} />

        {/* Desktop */}
        <nav aria-label="Menu utama" className="hidden flex-1 items-center justify-between lg:flex">
          <div className="mx-auto flex items-center gap-0.5 xl:gap-1">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === ROUTES.home}
                onClick={(event) => handleNavClick(event, item)}
                className={navLinkClass}
              >
                {({ isActive }) => (
                  <>
                    {isActive && <motion.span layoutId="nav-pill" className={NAV_PILL} transition={SPRING_SOFT} />}
                    <span className="relative">{item.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
          {user ? (
            <div className="flex items-center gap-2">
              {SHOPPER_ROLES.includes(user.role) && (
                <NavLink
                  to={ROUTES.orderStatus}
                  title="Pesanan Saya"
                  aria-label="Pesanan Saya"
                  className={({ isActive }) =>
                    `flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
                      isActive ? 'bg-primary-fixed/50 text-primary' : 'bg-surface-container text-on-surface-variant hover:text-primary'
                    }`
                  }
                >
                  <Icon name="receipt_long" className="text-[20px]" />
                </NavLink>
              )}
              <AccountMenu
                nama={user.nama}
                email={user.email}
                canEditProfile={PROFILE_ROLES.includes(user.role)}
                canShop={SHOPPER_ROLES.includes(user.role)}
                panelLabel={ADMIN_ROLES.includes(user.role) ? panelLabelFor(user.role) : null}
                isLoggingOut={isLoggingOut}
                onLogout={handleLogout}
              />
            </div>
          ) : isReady ? (
            <div className="flex items-center gap-2">
              <NavLink
                to={ROUTES.register}
                className={({ isActive }) =>
                  `${REGISTER_LINK_BASE} ${isActive ? REGISTER_LINK_ACTIVE : REGISTER_LINK_IDLE}`
                }
              >
                Registrasi
              </NavLink>
              <Link to={ROUTES.login} className={`ml-2 ${LOGIN_BUTTON_CLASS}`}>
                <Icon name="person" className="text-[18px]" />
                <span>Login</span>
              </Link>
            </div>
          ) : (
            // Sesi masih dicek: jangan sempat menampilkan tombol Login lalu berubah jadi nama.
            <div className="w-40" aria-hidden="true" />
          )}
        </nav>

        {/* Tombol menu HP */}
        <button
          type="button"
          onClick={() => setIsMenuOpen((open) => !open)}
          aria-expanded={isMenuOpen}
          aria-controls={MOBILE_MENU_ID}
          aria-label={isMenuOpen ? 'Tutup menu' : 'Buka menu'}
          className="flex h-10 w-10 items-center justify-center rounded-lg text-on-surface transition-colors hover:bg-surface-container-low lg:hidden"
        >
          <Icon name={isMenuOpen ? 'close' : 'menu'} className="text-[26px]" />
        </button>
      </div>

      {/* Menu HP */}
      <AnimatePresence>
      {isMenuOpen && (
        <motion.nav
          key="menu-hp"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: EASE_OUT }}
          id={MOBILE_MENU_ID}
          aria-label="Menu utama"
          className="border-t border-outline-variant/30 bg-surface-container-lowest px-margin-mobile pt-3 pb-5 shadow-md sm:px-margin lg:hidden"
        >
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === ROUTES.home}
                onClick={(event) => handleNavClick(event, item)}
                className={navLinkClass}
              >
                {({ isActive }) => (
                  <>
                    {isActive && <span className={NAV_PILL} />}
                    <span className="relative">{item.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
          {user ? (
            <div className="mt-4 flex flex-col gap-3 border-t border-outline-variant/30 pt-4">
              <div className="flex items-center gap-2 px-1">
                <Icon name="account_circle" className="text-[28px] text-primary" />
                <div className="min-w-0">
                  <p className="truncate text-label-lg text-on-surface">{user.nama}</p>
                  <p className="truncate text-body-sm text-on-surface-variant">{user.email}</p>
                </div>
              </div>
              {ADMIN_ROLES.includes(user.role) && (
                <Link
                  to={ROUTES.adminHome}
                  onClick={closeMenu}
                  className="flex items-center justify-center gap-1.5 rounded-full bg-primary-container px-4 py-2 text-label-lg text-on-primary transition-colors hover:bg-primary"
                >
                  <Icon name="admin_panel_settings" className="text-[18px]" />
                  <span>{panelLabelFor(user.role)}</span>
                </Link>
              )}
              {SHOPPER_ROLES.includes(user.role) && (
                <Link
                  to={ROUTES.orderStatus}
                  onClick={closeMenu}
                  className="flex items-center justify-center gap-1.5 rounded-full bg-surface-container px-4 py-2 text-label-lg text-on-surface transition-colors hover:text-primary"
                >
                  <Icon name="receipt_long" className="text-[18px]" />
                  <span>Pesanan Saya</span>
                </Link>
              )}
              {PROFILE_ROLES.includes(user.role) && (
                <Link
                  to={ROUTES.profile}
                  onClick={closeMenu}
                  className="flex items-center justify-center gap-1.5 rounded-full bg-surface-container px-4 py-2 text-label-lg text-on-surface transition-colors hover:text-primary"
                >
                  <Icon name="manage_accounts" className="text-[18px]" />
                  <span>Profil Saya</span>
                </Link>
              )}
              <button type="button" onClick={handleLogout} disabled={isLoggingOut} className={LOGOUT_BUTTON_CLASS}>
                <Icon name="logout" className="text-[18px]" />
                <span>Keluar</span>
              </button>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-outline-variant/30 pt-4">
              <Link
                to={ROUTES.register}
                onClick={closeMenu}
                className="flex items-center justify-center rounded-full border border-primary/40 px-4 py-2 text-label-lg text-primary transition-colors hover:bg-surface-container-low"
              >
                Registrasi
              </Link>
              <Link to={ROUTES.login} onClick={closeMenu} className={LOGIN_BUTTON_CLASS}>
                <Icon name="person" className="text-[18px]" />
                <span>Login</span>
              </Link>
            </div>
          )}
        </motion.nav>
      )}
      </AnimatePresence>
    </motion.header>
  )
}
