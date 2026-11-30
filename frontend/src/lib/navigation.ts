import type { UserRole } from '../types/auth'

export interface NavItem {
  label: string
  to: string
}

/** Menu utama untuk pengunjung dan customer. Yang butuh login ditentukan oleh LOGIN_REQUIRED_PATHS. */
export const NAV_ITEMS: NavItem[] = [
  { label: 'Beranda', to: '/' },
  { label: 'Tentang Kami', to: '/tentang-kami' },
  { label: 'Portofolio', to: '/portofolio' },
  { label: 'Katalog', to: '/katalog' },
  { label: 'Percetakan', to: '/percetakan' },
  { label: 'Pemesanan', to: '/pemesanan' },
]

export const ROUTES = {
  home: '/',
  catalog: '/katalog',
  printing: '/percetakan',
  portfolio: '/portofolio',
  about: '/tentang-kami',
  orders: '/pemesanan',
  login: '/login',
  register: '/registrasi',
  forgotPassword: '/lupa-password',
  /** Dibuka dari tautan email: /reset-password?token=<64 hex>. Path ditentukan backend (FRONTEND_URL/reset-password). */
  resetPassword: '/reset-password',
  cart: '/keranjang',
  /** Langkah 3: data pengiriman & buat pesanan. */
  shipping: '/pemesanan/pengiriman',
  /** Langkah 4: pembayaran (?order=<id>). */
  payment: '/pemesanan/pembayaran',
  /** Status pesanan (SCR-13) (?order=<id>). */
  orderStatus: '/pesanan',
  /** Pembatalan pesanan (SCR-12) (?order=<id>). */
  cancelOrder: '/pesanan/pembatalan',
  /** Tambah / unggah ulang berkas cetak untuk pesanan yang sudah dibuat (?order=<id>). */
  orderFiles: '/pesanan/berkas',
  profile: '/profil',
  /** Panel admin (admin & super_admin): Kelola Pesanan & Pembayaran (?order=<id>). */
  adminOrders: '/admin/pesanan',
  /** Panel admin: Kelola Katalog. */
  adminCatalog: '/admin/katalog',
  /** Panel admin: Kelola Portofolio. */
  adminPortfolio: '/admin/portofolio',
  /** Panel admin: /admin → halaman awal sesuai role (homeFor). */
  adminHome: '/admin',
  /** Super admin: Dashboard Sistem & Log Aktivitas (?pengguna=<id> → log difilter ke akun itu). */
  adminDashboard: '/admin/dashboard',
  /** Super admin: Kelola akun Admin & Super Admin. */
  adminAccounts: '/admin/akun',
  /** Super admin: Kelola akun Pelanggan (blokir / aktifkan / hapus). */
  adminCustomers: '/admin/pelanggan',
  /** Super admin: halaman kelola satu akun (?id=<id>). */
  adminAccountDetail: '/admin/akun/kelola',
  adminCustomerDetail: '/admin/pelanggan/kelola',
  /** Super admin: halaman tambah akun admin. */
  adminCreateAdmin: '/admin/akun/tambah',
  /** Super admin: Profil Saya di dalam panel admin (GET/PUT /profile). */
  adminProfile: '/admin/profil',
} as const

/**
 * Halaman yang hanya boleh dibuka setelah login.
 * Pengunjung yang mengklik menu/tombol ke halaman ini melihat pop-up "harus masuk"
 * (AuthLink, Navbar, Footer). Bila URL dibuka langsung, RequireAuth mengarahkan ke Beranda
 * lalu menampilkan pop-up yang sama.
 */
export const LOGIN_REQUIRED_PATHS: string[] = [
  ROUTES.portfolio,
  ROUTES.catalog,
  ROUTES.printing,
  ROUTES.orders,
  ROUTES.cart,
  ROUTES.shipping,
  ROUTES.payment,
  ROUTES.orderStatus,
  ROUTES.cancelOrder,
  ROUTES.orderFiles,
  ROUTES.profile,
  ROUTES.adminAccounts,
  ROUTES.adminDashboard,
  ROUTES.adminCustomers,
  ROUTES.adminAccountDetail,
  ROUTES.adminCustomerDetail,
  ROUTES.adminCreateAdmin,
  ROUTES.adminProfile,
]

/** Ambil bagian path saja dari tujuan link (tanpa ?query dan #hash). */
export function pathOf(to: string): string {
  return to.split(/[?#]/)[0] || '/'
}

/** true bila tujuan link butuh login. */
export function isLoginRequired(to: string): boolean {
  return LOGIN_REQUIRED_PATHS.includes(pathOf(to))
}

/** Nama halaman untuk pesan "masuk untuk membuka halaman ..." di Login. */
export const PAGE_LABELS: Record<string, string> = {
  ...Object.fromEntries(NAV_ITEMS.map((item) => [item.to, item.label])),
  [ROUTES.cart]: 'Keranjang',
  [ROUTES.forgotPassword]: 'Lupa Kata Sandi',
  [ROUTES.adminOrders]: 'Kelola Pesanan & Pembayaran',
  [ROUTES.adminCatalog]: 'Kelola Katalog',
  [ROUTES.adminPortfolio]: 'Kelola Portofolio',
  [ROUTES.resetPassword]: 'Atur Ulang Kata Sandi',
  [ROUTES.shipping]: 'Pembayaran & Pengiriman',
  [ROUTES.payment]: 'Pembayaran & Pengiriman',
  [ROUTES.orderStatus]: 'Status Pesanan',
  [ROUTES.cancelOrder]: 'Pembatalan Pesanan',
  [ROUTES.orderFiles]: 'Unggah Berkas Pesanan',
  [ROUTES.profile]: 'Profil Saya',
  [ROUTES.adminAccounts]: 'Kelola Admin',
  [ROUTES.adminDashboard]: 'Dashboard & Log Aktivitas',
  [ROUTES.adminCustomers]: 'Kelola Pelanggan',
  [ROUTES.adminAccountDetail]: 'Kelola Admin / Detail Akun',
  [ROUTES.adminCustomerDetail]: 'Kelola Pelanggan / Detail Akun',
  [ROUTES.adminCreateAdmin]: 'Kelola Admin / Tambah Admin',
  [ROUTES.adminProfile]: 'Profil Saya',
}

/** Role yang boleh membuka halaman Profil (sama dengan backend /profile). */
export const PROFILE_ROLES: UserRole[] = ['customer', 'super_admin']

/** Role yang boleh memakai keranjang & membuat pesanan (backend /cart, POST /orders). */
export const SHOPPER_ROLES: UserRole[] = ['customer', 'super_admin']

/** Nama halaman dari tujuan link (query diabaikan), mis. '/katalog?category=2' → 'Katalog'. */
export function pageLabelOf(to: string): string | undefined {
  return PAGE_LABELS[pathOf(to)]
}

/**
 * Ambil tujuan setelah login dari query ?redirect=... (mis. /login?redirect=%2Fpemesanan).
 * Hanya path internal yang diterima, supaya link login tidak bisa dipakai
 * untuk mengarahkan user ke situs lain (open redirect).
 */
export function getSafeRedirect(search: string): string | null {
  const target = new URLSearchParams(search).get('redirect')
  if (!target || !target.startsWith('/') || target.startsWith('//')) return null
  return target
}

/**
 * Halaman awal setelah login bila tidak ada ?redirect=.
 * super_admin → Dashboard & Log Aktivitas; admin → Kelola Pesanan & Pembayaran; customer → Beranda.
 */
/** Nama panel kerja staf: super admin → "Panel Super Admin", admin → "Panel Admin" (permintaan Naila 26 Nov). */
export function panelLabelFor(role: UserRole): string {
  return role === 'super_admin' ? 'Panel Super Admin' : 'Panel Admin'
}

export function homeFor(role: UserRole): string {
  switch (role) {
    case 'super_admin':
      return ROUTES.adminDashboard
    case 'admin':
      return ROUTES.adminOrders
    case 'customer':
    default:
      return ROUTES.home
  }
}
