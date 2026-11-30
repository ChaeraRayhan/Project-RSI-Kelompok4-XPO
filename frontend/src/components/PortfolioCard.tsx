import { Photo } from './Photo'
import { portfolioDetail, portfolioSummary } from '../lib/portfolio'
import type { Portfolio } from '../types/portfolio'

interface PortfolioCardProps {
  portfolio: Portfolio
}

/** Kartu portofolio bergaya Beranda (badge kategori di atas foto). */
export function PortfolioCard({ portfolio }: PortfolioCardProps) {
  const text = portfolioDetail(portfolio) ?? portfolioSummary(portfolio)

  return (
    <article className="lift group h-full overflow-hidden rounded-2xl border border-surface-container-high bg-surface-container-lowest shadow-sm hover:border-primary-fixed">
      <div className="relative aspect-[4/3] overflow-hidden bg-surface-container-low">
        <Photo src={portfolio.fotoUrl} alt={portfolio.judul} />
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
