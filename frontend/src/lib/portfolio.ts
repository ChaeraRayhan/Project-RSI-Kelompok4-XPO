import type { Portfolio } from '../types/portfolio'

/** Baris pertama deskripsi = keterangan singkat di kartu. */
export function portfolioSummary(portfolio: Portfolio) {
  return portfolio.deskripsi?.split('\n')[0]?.trim() || null
}

/** Sisa deskripsi (tanpa baris ringkasan) untuk detail. */
export function portfolioDetail(portfolio: Portfolio) {
  const rest = portfolio.deskripsi?.split('\n').slice(1).join('\n').trim()
  return rest || null
}
