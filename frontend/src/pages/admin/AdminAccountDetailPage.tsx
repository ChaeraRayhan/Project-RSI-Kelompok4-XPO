import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AccountStatusPanel, DeleteAccountPanel, EditAccountForm } from '../../components/admin/AccountForms'
import { ADMIN_CARD, ADMIN_SECONDARY_BUTTON, AdminNotice, AdminPageHeader } from '../../components/admin/AdminUi'
import { AccountStatusChip, RoleChip } from '../../components/admin/SuperAdminUi'
import { FormFeedback } from '../../components/FormFeedback'
import { Icon } from '../../components/Icon'
import { LoadingPanel } from '../../components/LoadingPanel'
import { useAuth } from '../../context/AuthContext'
import { useApiData } from '../../hooks/useApiData'
import { ROUTES } from '../../lib/navigation'
import { initialsOf, joinedSince } from '../../lib/profile'
import { accountListUrl, accountListUrlWithNotice } from '../../lib/superAdmin'
import { accountApi } from '../../lib/superAdminApi'
import type { AdminAccount } from '../../types/superAdmin'
import type { AccountScope } from './AdminAccountsPage'

/*
 * Halaman kelola SATU akun (khusus super_admin). TERSAMBUNG KE BACKEND.
 *   /admin/pelanggan/kelola?id=<id> → akun pelanggan: status (blokir/aktifkan) & hapus.
 *   /admin/akun/kelola?id=<id>      → akun admin/super admin: + ubah data & peran (verifikasi super admin).
 * Dibuka dari tombol "Kelola" di daftar (halaman terpisah, permintaan Naila 26 Nov).
 * Data akun: accountApi.findById (backend tidak punya GET /admin/users/{id}).
 * Setelah dihapus / akun sudah tidak ada → kembali ke daftar dengan pesan (?pesan=).
 * Akun sendiri (id = saya) juga dibuka dari Profil Saya: judul "Ubah Akun Saya", tombol kembali ke Profil Saya,
 * #ubah-akun / #ubah-akun-password menggulir ke form (permintaan Naila 27 Nov).
 */

function idFromSearch(search: string): number | null {
  const value = Number(new URLSearchParams(search).get('id'))
  return Number.isInteger(value) && value > 0 ? value : null
}

export function AdminAccountDetailPage({ scope }: { scope: AccountScope }) {
  const { user, updateUser } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const id = idFromSearch(location.search)
  const isStaff = scope === 'staf'
  const listUrl = accountListUrl(scope)

  const loaded = useApiData(
    () => (id === null ? Promise.resolve(null) : accountApi.findById(id, isStaff ? ['admin', 'super_admin'] : ['customer'])),
    [id, scope],
  )
  /** Versi terbaru setelah diubah di halaman ini (status / data). */
  const [override, setOverride] = useState<AdminAccount | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const account = override && override.id === id ? override : (loaded.data ?? null)
  /** Dibuka dari Profil Saya ("Ubah Akun Saya" / "Ubah Kata Sandi") untuk akun sendiri. */
  const isMine = isStaff && user !== null && id === user.id

  // #ubah-akun → gulir ke form Ubah Data Akun; #ubah-akun-password → langsung ke kolom Kata Sandi Baru.
  const hash = location.hash
  const accountReady = account !== null
  useEffect(() => {
    if (!accountReady || (hash !== '#ubah-akun' && hash !== '#ubah-akun-password')) return
    const target = document.getElementById(hash.slice(1))
    if (!target) return
    target.scrollIntoView({ block: hash === '#ubah-akun' ? 'start' : 'center' })
    if (hash === '#ubah-akun') window.scrollBy(0, -96) // ruang untuk bilah atas panel yang menempel
    else target.focus({ preventScroll: true })
  }, [accountReady, hash])

  if (!user) return null

  const header = (
    <AdminPageHeader
      eyebrow={isMine ? 'Super Admin • Akun Saya' : `Super Admin • ${isStaff ? 'Kelola Admin' : 'Kelola Pelanggan'}`}
      title={isMine ? 'Ubah Akun Saya' : 'Kelola Akun'}
      description={
        isMine
          ? 'Ubah data diri dan kata sandi akun Super Admin Anda. Setiap perubahan dikonfirmasi dengan email dan kata sandi Anda saat ini.'
          : isStaff
            ? 'Ubah data dan peran, blokir, atau hapus akun staf ini.'
            : 'Blokir, aktifkan kembali, atau hapus akun pelanggan ini.'
      }
      action={
        isMine ? (
          <Link to={ROUTES.adminProfile} className={ADMIN_SECONDARY_BUTTON}>
            <Icon name="arrow_back" className="text-[20px]" />
            Kembali ke Profil Saya
          </Link>
        ) : (
          <Link to={listUrl} className={ADMIN_SECONDARY_BUTTON}>
            <Icon name="arrow_back" className="text-[20px]" />
            Kembali ke Daftar
          </Link>
        )
      }
    />
  )

  if (loaded.isLoading && !loaded.data) {
    return (
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-7">
        {header}
        <LoadingPanel label="Memuat data akun…" />
      </div>
    )
  }

  if (loaded.error || !account) {
    return (
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-7">
        {header}
        <div className={`${ADMIN_CARD} flex flex-col items-start gap-3 p-6`}>
          <FormFeedback error={loaded.error ?? 'Akun tidak ditemukan. Mungkin sudah dihapus, atau tautan tidak lengkap.'} />
          <Link to={listUrl} className={ADMIN_SECONDARY_BUTTON}>
            Kembali ke Daftar
          </Link>
        </div>
      </div>
    )
  }

  const isSelf = account.id === user.id
  const goneToList = () => navigate(accountListUrlWithNotice(scope, 'hilang'), { replace: true })

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-7">
      {header}

      <section aria-labelledby="kelola-akun-judul" className={`${ADMIN_CARD} flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6`}>
        <span
          aria-hidden="true"
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary-container text-[22px] font-bold text-on-primary"
        >
          {initialsOf(account.nama)}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="kelola-akun-judul" className="text-headline-md text-on-surface">
              {account.nama}
              {isSelf && <span className="ml-2 text-label-md text-primary-container">(akun Anda)</span>}
            </h2>
            <RoleChip role={account.role} />
            <AccountStatusChip status={account.status} />
          </div>
          <dl className="grid gap-x-6 gap-y-1 text-body-sm sm:grid-cols-2">
            <div className="flex gap-2">
              <dt className="text-on-surface-variant">Email:</dt>
              <dd className="truncate text-on-surface">{account.email}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-on-surface-variant">No. HP:</dt>
              <dd className="text-on-surface">{account.noHp ?? '—'}</dd>
            </div>
            <div className="flex gap-2 sm:col-span-2">
              <dt className="shrink-0 text-on-surface-variant">Alamat:</dt>
              <dd className="text-on-surface">{account.alamat ?? '—'}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-on-surface-variant">Bergabung:</dt>
              <dd className="text-on-surface">{joinedSince(account.createdAt)}</dd>
            </div>
          </dl>
        </div>
        <Link
          to={`${ROUTES.adminDashboard}?pengguna=${account.id}&nama=${encodeURIComponent(account.nama)}`}
          className={`${ADMIN_SECONDARY_BUTTON} h-10 shrink-0 self-start px-4 text-label-md sm:self-center`}
        >
          <Icon name="history" className="text-[18px]" />
          Log Aktivitas
        </Link>
      </section>

      {notice && <FormFeedback success={notice} />}

      {isStaff ? (
        <EditAccountForm
          account={account}
          me={user}
          onSaved={(saved) => {
            setOverride(saved)
            if (saved.id === user.id) updateUser({ nama: saved.nama })
          }}
          onGone={goneToList}
        />
      ) : (
        <AdminNotice title="Data pribadi pelanggan dikelola oleh pelanggan sendiri">
          Nama, nomor HP, alamat, dan kata sandi pelanggan hanya bisa diubah pemiliknya lewat halaman Profil (backend menolak perubahan dari super
          admin). Bila pelanggan lupa kata sandi, arahkan ke menu "Lupa kata sandi" di halaman Masuk.
        </AdminNotice>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <AccountStatusPanel
          account={account}
          me={user}
          onChanged={(changed, message) => {
            setOverride(changed)
            setNotice(message)
            window.scrollTo({ top: 0, behavior: 'smooth' })
          }}
          onGone={goneToList}
        />
        <DeleteAccountPanel
          account={account}
          me={user}
          onDeleted={() => navigate(accountListUrlWithNotice(scope, 'dihapus', account.nama, account.email), { replace: true })}
          onGone={goneToList}
        />
      </div>
    </div>
  )
}
