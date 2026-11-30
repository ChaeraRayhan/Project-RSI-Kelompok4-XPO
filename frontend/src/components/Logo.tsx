import { Link } from 'react-router-dom'
import { IMAGES } from '../lib/images'
import { ROUTES } from '../lib/navigation'
import { SITE } from '../lib/site'

interface LogoProps {
  variant?: 'header' | 'footer'
  onClick?: () => void
}

export function Logo({ variant = 'header', onClick }: LogoProps) {
  const isHeader = variant === 'header'

  return (
    <Link to={ROUTES.home} onClick={onClick} className="flex shrink-0 items-center">
      <img
        src={isHeader ? IMAGES.LOGO_HEADER : IMAGES.LOGO_FOOTER}
        alt={SITE.name}
        className={`${isHeader ? 'h-10' : 'h-9'} w-auto object-contain`}
      />
    </Link>
  )
}
