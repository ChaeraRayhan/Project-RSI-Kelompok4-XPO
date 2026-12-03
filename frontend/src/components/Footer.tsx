import { AuthLink } from './AuthLink'
import { BrandIcon } from './BrandIcon'
import { Icon } from './Icon'
import { Logo } from './Logo'
import { ROUTES } from '../lib/navigation'
import { MAP_OPEN_URL, SITE, WHATSAPP_URL } from '../lib/site'

const SOCIAL_LINKS = [
  { label: 'Instagram', handle: SITE.instagram.handle, href: SITE.instagram.url, brand: 'instagram' as const },
  { label: 'TikTok', handle: SITE.tiktok.handle, href: SITE.tiktok.url, brand: 'tiktok' as const },
  { label: 'Facebook', handle: SITE.facebook.handle, href: SITE.facebook.url, brand: 'facebook' as const },
]

const QUICK_LINKS: { label: string; to: string }[] = [
  { label: 'Katalog Layanan Cetak & Bingkai', to: ROUTES.catalog },
  { label: 'Syarat Pemesanan & Garansi Mutu', to: ROUTES.orders },
  { label: 'Profil Xpress Photo Studio', to: ROUTES.about },
]

export function Footer() {
  const year = new Date().getFullYear()

  return (
    <footer className="mt-space-xl w-full border-t border-outline-variant/30 bg-surface-container-lowest shadow-[0_-1px_8px_rgba(0,0,0,0.02)]">
      <div className="mx-auto max-w-7xl px-margin-mobile pt-space-xl pb-space-lg sm:px-margin">
        <div className="grid grid-cols-1 gap-space-xl pb-space-lg md:grid-cols-2 lg:grid-cols-4">
          {/* Profil singkat */}
          <div className="flex flex-col gap-space-md">
            <Logo variant="footer" />
            <p className="text-body-md text-on-surface-variant">{SITE.description}</p>
          </div>

          {/* Alamat & kontak */}
          <div className="flex flex-col gap-space-sm">
            <h2 className="text-headline-sm text-on-surface">Alamat &amp; Studio</h2>
            <a
              href={MAP_OPEN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-start gap-space-sm text-on-surface-variant transition-colors hover:text-primary"
            >
              <Icon name="location_on" className="mt-0.5 shrink-0 text-[20px] text-primary" />
              <span className="text-body-md">
                {SITE.address}
                <span className="mt-0.5 block text-label-md text-primary group-hover:underline">Buka di Google Maps</span>
              </span>
            </a>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-space-sm transition-colors hover:text-primary"
            >
              <BrandIcon brand="whatsapp" className="h-5 w-5 shrink-0 text-primary" />
              <span className="text-body-md font-semibold text-primary">
                {SITE.whatsapp.display} (Telepon &amp; WA)
              </span>
            </a>
            <ul aria-label="Media sosial" className="mt-1 flex flex-col gap-2">
              {SOCIAL_LINKS.map((social) => (
                <li key={social.label}>
                  <a
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-space-sm text-on-surface-variant transition-colors hover:text-primary"
                  >
                    <BrandIcon brand={social.brand} className="h-5 w-5 shrink-0 text-primary" />
                    <span className="text-body-md">
                      <span className="font-semibold text-on-surface">{social.label}</span> {social.handle}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Jam operasional */}
          <div className="flex flex-col gap-space-sm">
            <h2 className="text-headline-sm text-on-surface">Jam Operasional</h2>
            <dl className="flex flex-col gap-space-xs text-on-surface-variant">
              {SITE.hours.map((hour) => (
                <div key={hour.day} className="flex justify-between gap-4 text-body-md">
                  <dt className="font-semibold text-on-surface">{hour.day}:</dt>
                  <dd>{hour.time}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-space-xs flex items-center gap-2 rounded-lg border border-outline-variant/30 bg-surface-container-low p-3 text-primary">
              <Icon name="verified" className="text-[20px]" />
              <span className="text-label-sm font-semibold">Layanan Kilat Siap Dituntaskan</span>
            </div>
          </div>

          {/* Navigasi cepat */}
          <div className="flex flex-col gap-space-sm">
            <h2 className="text-headline-sm text-on-surface">Navigasi Cepat</h2>
            <ul className="flex flex-col gap-2 text-body-md text-on-surface-variant">
              {QUICK_LINKS.map((link) => (
                <li key={link.label}>
                  <AuthLink to={link.to} className="link-sweep hover:text-primary">
                    {link.label}
                  </AuthLink>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="rounded-xl border border-outline-variant/20 bg-surface-container-low/40 px-space-md py-space-sm text-center text-body-sm text-on-surface-variant sm:text-left">
          © {year} {SITE.name}. Seluruh hak cipta dilindungi undang-undang.
        </div>
      </div>
    </footer>
  )
}
