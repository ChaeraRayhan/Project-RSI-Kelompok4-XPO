import { lazy } from 'react'
import { MotionConfig } from 'motion/react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { SmoothScroll } from './components/motion/SmoothScroll'
import { PublicLayout } from './components/PublicLayout'
import { AdminLayout } from './components/admin/AdminLayout'
import { LoginPromptProvider } from './context/LoginPromptContext'
import { ADMIN_ROLES } from './lib/admin'
import { AdminHomeRedirect } from './components/admin/AdminHomeRedirect'
import { RequireAuth } from './components/RequireAuth'
import { AboutPage } from './pages/AboutPage'
import { CatalogPage } from './pages/CatalogPage'
import { ComingSoonPage } from './pages/ComingSoonPage'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { HomePage } from './pages/HomePage'
import { LoginPage } from './pages/LoginPage'
import { CancelOrderPage } from './pages/CancelOrderPage'
import { OrderFilesPage } from './pages/OrderFilesPage'
import { OrderStatusPage } from './pages/OrderStatusPage'
import { OrdersPage } from './pages/OrdersPage'
import { PaymentPage } from './pages/PaymentPage'
import { PortfolioPage } from './pages/PortfolioPage'
import { PrintingPage } from './pages/PrintingPage'
import { ProfilePage } from './pages/ProfilePage'
import { PROFILE_ROLES, ROUTES, SHOPPER_ROLES } from './lib/navigation'
import { RegisterPage } from './pages/RegisterPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { ShippingPage } from './pages/ShippingPage'

// Halaman admin dimuat terpisah: pelanggan tidak ikut mengunduhnya (Suspense ada di AdminLayout).
const AdminAccountDetailPage = lazy(() => import('./pages/admin/AdminAccountDetailPage').then((module) => ({ default: module.AdminAccountDetailPage })))
const AdminAccountsPage = lazy(() => import('./pages/admin/AdminAccountsPage').then((module) => ({ default: module.AdminAccountsPage })))
const AdminCatalogPage = lazy(() => import('./pages/admin/AdminCatalogPage').then((module) => ({ default: module.AdminCatalogPage })))
const AdminCreateAdminPage = lazy(() => import('./pages/admin/AdminCreateAdminPage').then((module) => ({ default: module.AdminCreateAdminPage })))
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage').then((module) => ({ default: module.AdminDashboardPage })))
const AdminOrdersPage = lazy(() => import('./pages/admin/AdminOrdersPage').then((module) => ({ default: module.AdminOrdersPage })))
const AdminPortfolioPage = lazy(() => import('./pages/admin/AdminPortfolioPage').then((module) => ({ default: module.AdminPortfolioPage })))
const AdminProfilePage = lazy(() => import('./pages/admin/AdminProfilePage').then((module) => ({ default: module.AdminProfilePage })))

export function App() {
  return (
    <MotionConfig reducedMotion="user">
    <SmoothScroll />
    <LoginPromptProvider>
      <Routes>
        {/*
          Panel admin (admin & super_admin; sama dengan authorize('admin', 'super_admin') di backend).
          Pelanggan → kembali ke Beranda + pop-up "Akses Tidak Tersedia"; pengunjung → pop-up "harus masuk".
        */}
        <Route element={<RequireAuth roles={ADMIN_ROLES} />}>
          <Route element={<AdminLayout />}>
            {/* /admin → halaman awal sesuai role: super_admin → Dashboard, admin → Pesanan & Pembayaran. */}
            <Route path="admin" element={<AdminHomeRedirect />} />
            <Route path="admin/pesanan" element={<AdminOrdersPage />} />
            <Route path="admin/katalog" element={<AdminCatalogPage />} />
            <Route path="admin/portofolio" element={<AdminPortfolioPage />} />
            {/*
              Khusus super_admin (sama dengan authorize('super_admin') di backend/routes/adminRouter.ts).
              Admin biasa yang membuka URL ini → kembali ke Beranda + pop-up "Akses Tidak Tersedia".
            */}
            <Route element={<RequireAuth roles={['super_admin']} />}>
              <Route path="admin/dashboard" element={<AdminDashboardPage />} />
              <Route path="admin/akun" element={<AdminAccountsPage key="staf" scope="staf" />} />
              <Route path="admin/akun/tambah" element={<AdminCreateAdminPage />} />
              <Route path="admin/akun/kelola" element={<AdminAccountDetailPage key="staf-detail" scope="staf" />} />
              <Route path="admin/pelanggan" element={<AdminAccountsPage key="pelanggan" scope="pelanggan" />} />
              <Route path="admin/pelanggan/kelola" element={<AdminAccountDetailPage key="pelanggan-detail" scope="pelanggan" />} />
              <Route path="admin/profil" element={<AdminProfilePage />} />
              {/* Alamat lama (halaman Ubah Akun Saya terpisah sudah dihapus 27 Nov) → kembali ke Profil Saya. */}
              <Route path="admin/profil/ubah" element={<Navigate to={ROUTES.adminProfile} replace />} />
            </Route>
          </Route>
        </Route>

        <Route element={<PublicLayout />}>
          {/* Bebas dibuka pengunjung */}
          <Route index element={<HomePage />} />
          <Route path="tentang-kami" element={<AboutPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="registrasi" element={<RegisterPage />} />
          <Route path="lupa-password" element={<ForgotPasswordPage />} />
          {/* Path dari tautan email backend: FRONTEND_URL/reset-password?token=... */}
          <Route path="reset-password" element={<ResetPasswordPage />} />

          {/*
            Butuh login (daftar path: LOGIN_REQUIRED_PATHS di lib/navigation.ts).
            Pengunjung melihat pop-up "harus masuk" di tengah layar, isi halaman tidak diganti.
          */}
          <Route element={<RequireAuth />}>
            <Route path="portofolio" element={<PortfolioPage />} />
            <Route path="katalog" element={<CatalogPage />} />
          </Route>

          {/*
            Belanja & pesanan: customer & super_admin (sama dengan backend /cart, /orders, /notifications).
            Alur: Katalog / Percetakan → Pemesanan → Pengiriman → Pembayaran → Status Pesanan (→ Pembatalan).
          */}
          <Route element={<RequireAuth roles={SHOPPER_ROLES} />}>
            <Route path="percetakan" element={<PrintingPage />} />
            <Route path="pemesanan" element={<OrdersPage />} />
            <Route path="pemesanan/pengiriman" element={<ShippingPage />} />
            <Route path="pemesanan/pembayaran" element={<PaymentPage />} />
            <Route path="pesanan" element={<OrderStatusPage />} />
            <Route path="pesanan/pembatalan" element={<CancelOrderPage />} />
            <Route path="pesanan/berkas" element={<OrderFilesPage />} />
            <Route path="keranjang" element={<Navigate to={ROUTES.orders} replace />} />
          </Route>

          {/* Profil: hanya customer & super_admin (admin → pop-up "Akses Tidak Tersedia"). */}
          <Route element={<RequireAuth roles={PROFILE_ROLES} />}>
            <Route path="profil" element={<ProfilePage />} />
          </Route>

          <Route path="*" element={<ComingSoonPage title="Halaman tidak ditemukan" />} />
        </Route>
      </Routes>
    </LoginPromptProvider>
    </MotionConfig>
  )
}
