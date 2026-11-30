import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { PageHero } from '../components/PageHero'
import { LoadingPanel } from '../components/LoadingPanel'
import { ProfileAddressPanel } from '../components/ProfileAddressPanel'
import { ProfileInfoPanel } from '../components/ProfileInfoPanel'
import { ProfilePasswordPanel } from '../components/ProfilePasswordPanel'
import { ProfileSidebar } from '../components/ProfileSidebar'
import { useAuth } from '../context/AuthContext'
import { profileApi } from '../lib/api'
import { missingProfileFields } from '../lib/profile'
import { toApiError } from '../lib/errors'
import { ROUTES } from '../lib/navigation'
import { scrollToElement } from '../lib/smoothScroll'
import type { Profile } from '../types/profile'

/*
 * Profil Saya (customer & super_admin; dijaga RequireAuth roles=PROFILE_ROLES). TERSAMBUNG KE BACKEND.
 *   GET /profile          → data akun (nama, noHp, alamat, email, role, createdAt)
 *   PUT /profile          → Informasi Pribadi & Alamat Pengiriman (selalu kirim nama, noHp, alamat)
 *   PUT /profile/password → Ubah Kata Sandi
 * ?bagian=sandi (dari menu akun "Ubah Kata Sandi") → langsung menggulir ke panel kata sandi.
 * Data profil diratakan di profileApi (noHp/alamat null → kosong) + pengingat "Data diri belum lengkap", supaya akun lama
 * tanpa baris PELANGGAN tidak membuat halaman kosong (laporan Naila 26 Nov).
 * Super admin mengubah akun ADMIN lain di halaman "Kelola Akun Admin" (PUT /admin/users/{id}), bukan di sini.
 */
export function ProfilePage() {
  const { logout, updateUser } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  useEffect(() => {
    let active = true
    setLoadError(null)
    profileApi
      .get()
      .then((data) => {
        if (active) setProfile(data)
      })
      .catch((error) => {
        if (active) setLoadError(toApiError(error).message)
      })
    return () => {
      active = false
    }
  }, [reloadKey])

  // ?bagian=sandi → gulir ke panel Ubah Kata Sandi setelah profil tampil, lalu fokus ke kolom pertama.
  const wantsPassword = new URLSearchParams(location.search).get('bagian') === 'sandi'
  useEffect(() => {
    if (!profile || !wantsPassword) return
    const panel = document.getElementById('keamanan-akun')
    scrollToElement(panel)
    document.getElementById('sandi-passwordLama')?.focus({ preventScroll: true })
  }, [profile, wantsPassword])

  const missing = profile ? missingProfileFields(profile) : []

  function handleSaved(updated: Profile) {
    setProfile(updated)
    updateUser({ nama: updated.nama }) // nama di navbar ikut berubah
  }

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
    <div className="flex w-full flex-col">
      <PageHero
        crumb="Profil Saya"
        title="Profil Saya"
        description="Kelola data diri, alamat pengiriman, dan kata sandi akun Anda agar pesanan selalu sampai dengan tepat."
      />

      <div className="mx-auto w-full max-w-7xl px-margin-mobile pt-8 sm:px-margin">
        {loadError ? (
          <div role="alert" className="mx-auto flex max-w-lg flex-col items-center gap-3 py-16 text-center">
            <Icon name="cloud_off" className="text-[44px] text-outline" />
            <p className="text-body-md text-on-surface">{loadError}</p>
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              className="rounded-xl bg-primary px-5 py-2.5 text-label-lg text-on-primary hover:bg-primary-container"
            >
              Coba Lagi
            </button>
          </div>
        ) : !profile ? (
          <LoadingPanel label="Memuat profil…" />
        ) : (
          <div className="flex flex-col gap-gutter">
            {missing.length > 0 && (
              <div role="status" className="flex items-start gap-3 rounded-xl border border-secondary-container/60 bg-secondary-fixed/40 p-4">
                <Icon name="info" className="mt-0.5 shrink-0 text-[20px] text-secondary" />
                <p className="text-body-md text-on-surface">
                  Data diri Anda belum lengkap: <strong>{missing.join(' dan ')}</strong> masih kosong. Lengkapi di bawah ini agar
                  pesanan bisa dikirim dan admin bisa menghubungi Anda.
                </p>
              </div>
            )}
          <div className="flex flex-col items-start gap-gutter lg:flex-row">
            <ProfileSidebar profile={profile} onLogout={handleLogout} isLoggingOut={isLoggingOut} />
            <div className="flex w-full min-w-0 flex-1 flex-col gap-gutter">
              <ProfileInfoPanel profile={profile} onSaved={handleSaved} />
              <ProfileAddressPanel profile={profile} onSaved={handleSaved} />
              <ProfilePasswordPanel />
            </div>
          </div>
          </div>
        )}
      </div>
    </div>
  )
}
