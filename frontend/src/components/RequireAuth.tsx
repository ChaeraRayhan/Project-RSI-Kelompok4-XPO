import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { LoadingPanel } from './LoadingPanel'
import { useAuth } from '../context/AuthContext'
import { useLoginPrompt } from '../context/LoginPromptContext'
import { ROUTES } from '../lib/navigation'
import type { UserRole } from '../types/auth'

/*
 * Penjaga rute untuk halaman yang butuh login (Portofolio, Katalog, Percetakan, Pemesanan, Keranjang).
 * Pola sama dengan ProtectedRoute di praktikum (Outlet / Navigate), tetapi pengunjung TIDAK
 * dilempar ke halaman login: ia diarahkan ke Beranda dan pop-up "harus masuk" muncul di tengah
 * (latar blur) dengan pilihan Masuk / Daftar. Setelah login, ?redirect= membawanya kembali ke sini.
 *
 * Klik menu/tombol sudah dicegat lebih dulu oleh Navbar, Footer, dan AuthLink (user tetap di
 * halaman asal). Penjaga ini hanya bekerja saat URL dibuka langsung, di-refresh, atau lewat
 * tombol Back/Forward browser.
 *
 * isReady false (GET /auth/me belum selesai) → LoadingPanel, supaya refresh halaman tidak
 * langsung melempar user yang sebenarnya sudah login.
 *
 * roles (opsional): role yang boleh masuk, mis. Profil hanya customer & super_admin.
 * Sudah login tetapi role lain → kembali ke Beranda + pop-up "Akses Tidak Tersedia"
 * (sama dengan 403 dari backend).
 */
export function RequireAuth({ roles }: { roles?: UserRole[] }) {
  const { user, isReady } = useAuth()
  const { requireLogin } = useLoginPrompt()
  const location = useLocation()
  const target = `${location.pathname}${location.search}`
  const mustLogin = isReady && !user
  const isForbidden = isReady && user !== null && roles !== undefined && !roles.includes(user.role)

  useEffect(() => {
    if (mustLogin) requireLogin({ redirectTo: target })
    else if (isForbidden) requireLogin({ reason: 'forbidden' })
  }, [mustLogin, isForbidden, requireLogin, target])

  if (!isReady) return <LoadingPanel label="Memeriksa sesi login…" />
  if (!user || isForbidden) return <Navigate to={ROUTES.home} replace />
  return <Outlet />
}
