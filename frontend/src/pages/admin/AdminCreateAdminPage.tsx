import { Link, useNavigate } from 'react-router-dom'
import { CreateAdminForm } from '../../components/admin/AccountForms'
import { ADMIN_SECONDARY_BUTTON, AdminPageHeader } from '../../components/admin/AdminUi'
import { Icon } from '../../components/Icon'
import { ROUTES } from '../../lib/navigation'
import { accountListUrlWithNotice } from '../../lib/superAdmin'

/*
 * Tambah akun Admin (khusus super_admin) — halaman sendiri: /admin/akun/tambah.
 * POST /admin/users (lihat CreateAdminForm). Berhasil → kembali ke Kelola Admin dengan pesan.
 */
export function AdminCreateAdminPage() {
  const navigate = useNavigate()
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-7">
      <AdminPageHeader
        eyebrow="Super Admin • Kelola Admin"
        title="Tambah Admin"
        description="Buat akun staf baru. Akun langsung aktif dengan peran Admin."
        action={
          <Link to={ROUTES.adminAccounts} className={ADMIN_SECONDARY_BUTTON}>
            <Icon name="arrow_back" className="text-[20px]" />
            Kembali ke Daftar
          </Link>
        }
      />
      <CreateAdminForm
        onCancel={() => navigate(ROUTES.adminAccounts)}
        onCreated={(account) => navigate(accountListUrlWithNotice('staf', 'dibuat', account.nama, account.email), { replace: true })}
      />
    </div>
  )
}
