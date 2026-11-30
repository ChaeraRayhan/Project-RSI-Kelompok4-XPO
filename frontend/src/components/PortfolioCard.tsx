import { Icon } from './Icon'
import { portfolioDetail, portfolioSummary } from '../lib/portfolio'
import type { Portfolio } from '../types/portfolio'

interface PortfolioCardProps {
  portfolio: Portfolio
}

/** Kartu portofolio bergaya Beranda (badge kategori di atas foto). */
export function PortfolioCard({ portfolio }: PortfolioCardProps) {
  const text = portfolioDetail(portfolio) ?? portfolioSummary(portfolio)

  return (
    <article className="group overflow-hidden rounded-2xl border border-surface-container-high bg-surface-container-lowest shadow-sm transition-all hover:border-primary-fixed hover:shadow-lg">
      <div className="relative aspect-[4/3] overflow-hidden bg-surface-container-low">
        {portfolio.fotoUrl ? (
          <img
            src={portfolio.fotoUrl}
            alt={portfolio.judul}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-outline">
            <Icon name="image" className="text-[40px]" />
            <span className="text-label-sm">Foto belum tersedia</span>
          </div>
        )}
        <span className="absolute top-3 left-3 rounded-full border border-surface-container-high bg-surface-container-lowest/90 px-3 py-1 text-label-sm font-semibold text-primary backdrop-blur-md">
          {portfolio.namaKategori}
        </span>
      </div>
      <div className="p-space-md">
        <h3 className="mb-1 text-headline-sm text-on-surface">{portfolio.judul}</h3>
        {text && <p className="line-clamp-2 text-body-sm text-on-surface-variant">{text}</p>}
      </div>
    </article>
  )
}
