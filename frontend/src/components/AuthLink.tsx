import { Link } from 'react-router-dom'
import type { ComponentProps, MouseEvent } from 'react'
import { useAuth } from '../context/AuthContext'
import { useLoginPrompt } from '../context/LoginPromptContext'
import { isLoginRequired } from '../lib/navigation'

type AuthLinkProps = ComponentProps<typeof Link> & { to: string }

/**
 * Link biasa, tetapi bila tujuannya butuh login (LOGIN_REQUIRED_PATHS) dan user belum masuk,
 * link tidak berpindah halaman: muncul pop-up "harus masuk" di atas halaman saat ini.
 * Dipakai untuk semua tombol/link ke Portofolio, Katalog, Percetakan, Pemesanan, Keranjang.
 */
export function AuthLink({ to, onClick, ...rest }: AuthLinkProps) {
  const { user } = useAuth()
  const { requireLogin } = useLoginPrompt()

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event)
    if (event.defaultPrevented) return
    if (!user && isLoginRequired(to)) {
      event.preventDefault()
      requireLogin({ redirectTo: to })
    }
  }

  return <Link to={to} onClick={handleClick} {...rest} />
}
