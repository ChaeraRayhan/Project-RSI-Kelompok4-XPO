import { Navigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { ROUTES, homeFor } from '../../lib/navigation'

/** /admin → halaman awal panel sesuai role (super_admin → Dashboard, admin → Pesanan & Pembayaran). */
export function AdminHomeRedirect() {
  const { user } = useAuth()
  return <Navigate to={user ? homeFor(user.role) : ROUTES.home} replace />
}
