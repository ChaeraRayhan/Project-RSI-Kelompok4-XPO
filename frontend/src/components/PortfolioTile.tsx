import { Icon } from './Icon'
import { Photo } from './Photo'
import { portfolioSummary } from '../lib/portfolio'
import type { Portfolio } from '../types/portfolio'

interface PortfolioTileProps {
  portfolio: Portfolio
  onOpen: (portfolio: Portfolio) => void
}

/** Kartu karya di halaman Portofolio: foto, judul + panah, keterangan singkat. */
export function PortfolioTile({ portfolio, onOpen }: PortfolioTileProps) {
  const summary = portfolioSummary(portfolio)

  return (
    <article>
      <button
        type="button"
        onClick={() => onOpen(portfolio)}
        className="lift-host group flex w-full flex-col text-left focus-visible:outline-none"
      >
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl lift bg-surface-container shadow-sm group-focus-visible:ring-2 group-focus-visible:ring-primary-container">
          <Photo src={portfolio.fotoUrl} alt={portfolio.judul} />
        </div>
        <div className="mt-3 flex items-start justify-between gap-3">
          <h3 className="text-headline-sm text-on-surface transition-colors group-hover:text-primary">
            {portfolio.judul}
          </h3>
          <Icon
            name="arrow_outward"
            className="mt-0.5 shrink-0 text-[20px] text-primary-container transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          />
        </div>
        {summary && <p className="mt-0.5 text-body-sm text-on-surface-variant">{summary}</p>}
      </button>
    </article>
  )
}
