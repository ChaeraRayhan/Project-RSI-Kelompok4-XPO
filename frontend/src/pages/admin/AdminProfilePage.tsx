import { useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ADMIN_CARD, ADMIN_PRIMARY_BUTTON, ADMIN_SECONDARY_BUTTON, AdminNotice, AdminPageHeader } from '../../components/admin/AdminUi'
import { AccountStatusChip, RoleChip } from '../../components/admin/SuperAdminUi'
import { FormFeedback } from '../../components/FormFeedback'
import { Icon } from '../../components/Icon'
import { LoadingPanel } from '../../components/LoadingPanel'
import { useAuth } from '../../context/AuthContext'
import { useApiData } from '../../hooks/useApiData'
import { profileApi } from '../../lib/api'
import { ROLE_LABELS, initialsOf, missingProfileFields } from '../../lib/profile'
import { myAccountUrl, profileDateLabel } from '../../lib/superAdmin'

/*
 * Profil Saya super admin (/admin/profil). TERSAMBUNG KE BACKEND: GET /profile (customer & super_admin;
 * data orang super admin dibaca dari tabel PEGAWAI).
 * Permintaan Naila 26–27 Nov: halaman ini MENAMPILKAN profil akun super admin itu sendiri (hanya baca).
 * Satu tombol "Ubah Akun Saya" (+ "Ubah Kata Sandi" di kartu Kata Sandi) mengarah ke halaman Kelola Admin akun sendiri
 * (/admin/akun/kelola?id=<saya>, PUT /admin/users/{id} dengan verifikasi super admin).
 * Data akun admin lain ada di Kelola Admin, aktivitas ada di Dashboard & Log.
 */


function InfoRow({ icon, label, children }: { icon: string; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-4 border-b border-outline-variant/30 py-4 last:border-b-0">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed/40 text-primary-container">
        <Icon name={icon} className="text-[20px]" />
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <dt className="text-label-sm tracking-wider text-on-surface-variant uppercase">{label}</dt>
        <dd className="text-body-md break-words text-on-surface">{children}</dd>
      </div>
    </div>
  )
}

export function AdminProfilePage() {
  const { user } = useAuth()
  const [profileKey, setProfileKey] = useState(0)
  const profile = useApiData(() => profileApi.get(), [profileKey])

  if (!user) return null
  const current = profile.data
  // Satu tujuan untuk mengubah akun sendiri: halaman Kelola Admin akun ini (permintaan Naila 27 Nov).
  const editUrl = myAccountUrl(user.id)
  const passwordUrl = myAccountUrl(user.id, 'sandi')

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-7">
      <AdminPageHeader
        eyebrow="Super Admin • Akun Saya"
        title="Profil Saya"
        description="Data akun Super Admin yang sedang Anda pakai. Perubahan data dan kata sandi dilakukan di halaman Kelola Admin akun Anda."
        action={
          current && (
            <Link to={editUrl} className={ADMIN_PRIMARY_BUTTON}>
              <Icon name="edit" className="text-[18px]" />
              Ubah Akun Saya
            </Link>
          )
        }
      />

      {profile.error ? (
        <div className={`${ADMIN_CARD} flex flex-col items-start gap-3 p-5`}>
          <FormFeedback error={profile.error} />
          <button type="button" onClick={() => setProfileKey((key) => key + 1)} className={ADMIN_SECONDARY_BUTTON}>
            Coba Lagi
          </button>
        </div>
      ) : !current ? (
        <LoadingPanel label="Memuat profil…" />
      ) : (
        <div className="flex flex-col gap-6">
        {missingProfileFields(current).length > 0 && (
          <AdminNotice title="Data akun belum lengkap" tone="warning">
            {missingProfileFields(current).join(' dan ')} masih kosong.{' '}
            <Link to={editUrl} className="font-semibold underline">
              Lengkapi sekarang
            </Link>
            .
          </AdminNotice>
        )}
        <div className="flex flex-col items-start gap-6 lg:flex-row">
          <aside className="flex w-full shrink-0 flex-col gap-5 lg:w-80">
            <div className={`${ADMIN_CARD} flex flex-col items-start gap-4 p-6`}>
              <span
                aria-hidden="true"
                className="flex h-20 w-20 items-center justify-center rounded-full bg-primary-container text-[28px] font-bold text-on-primary"
              >
                {initialsOf(current.nama)}
              </span>
              <div className="flex min-w-0 flex-col gap-1">
                <p className="text-headline-sm break-words text-on-surface">{current.nama}</p>
                <p className="text-body-sm break-all text-on-surface-variant">{current.email}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <RoleChip role={current.role} />
                <AccountStatusChip status="aktif" />
              </div>
            </div>
            <AdminNotice title="Akun Super Admin dilindungi">
              Akun Super Admin tidak bisa diblokir atau dihapus. Peran Anda hanya bisa diubah oleh Super Admin lain lewat Kelola Admin, dan Super
              Admin terakhir tidak dapat diturunkan.
            </AdminNotice>
          </aside>

          <div className="flex w-full min-w-0 flex-1 flex-col gap-6">
            <section aria-labelledby="data-akun-heading" className={`${ADMIN_CARD} p-6`}>
              <h2 id="data-akun-heading" className="mb-2 text-headline-sm text-on-surface">
                Data Akun Super Admin
              </h2>
              <dl>
                <InfoRow icon="person" label="Nama Lengkap">
                  {current.nama}
                </InfoRow>
                <InfoRow icon="mail" label="Email (untuk masuk)">
                  {current.email}
                </InfoRow>
                <InfoRow icon="call" label="Nomor WhatsApp/HP">
                  {current.noHp || <span className="text-on-surface-variant">Belum diisi</span>}
                </InfoRow>
                <InfoRow icon="home" label="Alamat">
                  {current.alamat?.trim() ? current.alamat : <span className="text-on-surface-variant">Belum diisi</span>}
                </InfoRow>
                <InfoRow icon="admin_panel_settings" label="Peran">
                  {ROLE_LABELS[current.role]}
                </InfoRow>
                <InfoRow icon="event" label="Terdaftar Sejak">
                  {profileDateLabel(current.createdAt)}
                </InfoRow>
              </dl>
            </section>

            <section aria-labelledby="keamanan-heading" className={`${ADMIN_CARD} flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between`}>
              <div className="flex items-start gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-fixed/40 text-primary-container">
                  <Icon name="shield_lock" className="text-[20px]" />
                </span>
                <div className="flex flex-col gap-1">
                  <h2 id="keamanan-heading" className="text-headline-sm text-on-surface">
                    Kata Sandi
                  </h2>
                  <p className="text-body-sm text-on-surface-variant">
                    Kata sandi tidak ditampilkan. Ganti kata sandi di halaman Kelola Admin akun Anda (perlu verifikasi kata sandi saat ini).
                  </p>
                </div>
              </div>
              <Link to={passwordUrl} className={`${ADMIN_SECONDARY_BUTTON} shrink-0`}>
                <Icon name="key" className="text-[18px]" />
                Ubah Kata Sandi
              </Link>
            </section>
          </div>
        </div>
        </div>
      )}
    </div>
  )
}
