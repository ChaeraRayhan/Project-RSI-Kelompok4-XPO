import { Link } from 'react-router-dom'
import { Icon } from './Icon'
import { ROUTES, panelLabelFor } from '../lib/navigation'
import { ROLE_LABELS, initialsOf, joinedSince } from '../lib/profile'
import type { Profile } from '../types/profile'

interface ProfileSidebarProps {
  profile: Profile
  onLogout: () => void
  isLoggingOut: boolean
}

const PANEL = 'rounded-xl border border-outline-variant/50 bg-surface-container-lowest'
const LINK_BASE = 'flex items-center gap-3 rounded-lg px-3 py-2.5 text-label-lg transition-colors'
const LINK_IDLE = `${LINK_BASE} text-on-surface hover:bg-surface-container-low hover:text-primary`

/*
 * Kartu identitas + menu akun di kiri halaman Profil Saya (mengikuti inspirasi desain "Account sidebar"):
 * Profil Saya (aktif), Pesanan Saya, Alamat Pengiriman (#alamat-pengiriman), Ubah Kata Sandi (#keamanan-akun), Keluar.
 * Super admin yang membuka halaman ini mendapat tautan tambahan ke panel kerjanya.
 */
export function ProfileSidebar({ profile, onLogout, isLoggingOut }: ProfileSidebarProps) {
  const statusLabel = profile.role === 'customer' ? 'Pelanggan Aktif' : `${ROLE_LABELS[profile.role]} Aktif`

  return (
    <aside aria-label="Akun saya" className="flex w-full shrink-0 flex-col gap-[22px] lg:sticky lg:top-24 lg:w-[270px]">
      <div className={`${PANEL} flex flex-col items-start gap-4 p-[26px]`}>
        <div
          aria-hidden="true"
          className="flex h-[68px] w-[68px] items-center justify-center rounded-full bg-primary-container text-[24px] font-semibold text-on-primary"
        >
          {initialsOf(profile.nama)}
        </div>
        <div className="flex w-full min-w-0 flex-col gap-1">
          <h2 className="text-headline-sm break-words text-on-surface">{profile.nama}</h2>
          <p className="truncate text-body-sm text-on-surface-variant" title={profile.email}>
            {profile.email}
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#EDF1E8] px-2.5 py-1 text-[11px] leading-[13px] font-semibold text-[#536C4A]">
          <Icon name="verified" className="text-[14px]" />
          {statusLabel}
        </span>
        <p className="text-[11px] leading-[1.6] text-outline">Bergabung sejak {joinedSince(profile.createdAt)}</p>
      </div>

      <nav aria-label="Menu akun" className={`${PANEL} p-3`}>
        <ul className="flex flex-col gap-1">
          <li>
            <Link to={ROUTES.profile} aria-current="page" className={`${LINK_BASE} bg-surface-container font-bold text-primary`}>
              <Icon name="person" className="text-[20px]" />
              Profil Saya
            </Link>
          </li>
          <li>
            <Link to={ROUTES.orderStatus} className={LINK_IDLE}>
              <Icon name="receipt_long" className="text-[20px] text-secondary" />
              Pesanan Saya
            </Link>
          </li>
          <li>
            <a href="#alamat-pengiriman" className={LINK_IDLE}>
              <Icon name="home_pin" className="text-[20px] text-secondary" />
              Alamat Pengiriman
            </a>
          </li>
          <li>
            <a href="#keamanan-akun" className={LINK_IDLE}>
              <Icon name="shield_lock" className="text-[20px] text-secondary" />
              Ubah Kata Sandi
            </a>
          </li>
          {profile.role === 'super_admin' && (
            <li>
              <Link to={ROUTES.adminHome} className={LINK_IDLE}>
                <Icon name="admin_panel_settings" className="text-[20px] text-secondary" />
                {panelLabelFor(profile.role)}
              </Link>
            </li>
          )}
          <li className="mt-1 border-t border-surface-container-high pt-1">
            <button
              type="button"
              onClick={onLogout}
              disabled={isLoggingOut}
              className={`${LINK_BASE} w-full text-error hover:bg-error-container/40 disabled:opacity-60`}
            >
              <Icon name="logout" className="text-[20px]" />
              Keluar
            </button>
          </li>
        </ul>
      </nav>
    </aside>
  )
}
