import { Link } from 'react-router-dom'
import { Icon } from './Icon'
import { isLowStock, specSummary } from '../lib/catalog'
import { formatRupiah } from '../lib/format'
import { ROUTES } from '../lib/navigation'
import type { Product } from '../types/catalog'

interface ProductCardProps {
  product: Product
  categoryName: string
  onShowDetail: (product: Product) => void
  onOrder: (product: Product) => void
}

const LOGIN_FOR_PRICE = `${ROUTES.login}?redirect=${encodeURIComponent(ROUTES.catalog)}`

/** Kartu produk katalog. Menangani harga null (belum login) dan foto kosong. */
export function ProductCard({ product, categoryName, onShowDetail, onOrder }: ProductCardProps) {
  const lowStock = isLowStock(product)
  const outOfStock = product.stok <= 0
  const summary = specSummary(product)

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl bg-surface-container-lowest shadow-sm transition-all duration-300 hover:shadow-xl">
      <div className="relative h-52 w-full overflow-hidden bg-surface-container">
        {product.fotoUrl ? (
          <img
            src={product.fotoUrl}
            alt={product.nama}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-outline">
            <Icon name="image" className="text-[40px]" />
            <span className="text-label-sm">Foto belum tersedia</span>
          </div>
        )}

        <span className="absolute top-3 left-3 rounded-lg bg-primary-container px-2.5 py-1 text-label-sm text-on-primary shadow-sm">
          {categoryName}
        </span>
        <span
          className={`absolute top-3 right-3 flex items-center gap-1 rounded-lg bg-surface-container-lowest/90 px-2.5 py-1 text-label-sm shadow-sm backdrop-blur ${
            lowStock || outOfStock ? 'text-error' : 'text-primary'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${lowStock || outOfStock ? 'bg-error' : 'bg-primary'} ${
              lowStock ? 'animate-pulse' : ''
            }`}
          />
          {outOfStock ? 'Stok Habis' : lowStock ? `Menipis: ${product.stok}` : `Tersedia: ${product.stok}`}
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-4 p-5">
        <div>
          {summary && (
            <p className="mb-1 line-clamp-1 text-label-sm tracking-wider text-outline uppercase">{summary}</p>
          )}
          <h3 className="line-clamp-1 text-headline-sm text-on-surface transition-colors group-hover:text-primary">
            {product.nama}
          </h3>
          {product.deskripsi && (
            <p className="mt-1 line-clamp-2 text-body-sm text-on-surface-variant">{product.deskripsi}</p>
          )}
        </div>

        <div className="flex flex-col gap-3 rounded-xl bg-surface-container-low/60 p-3">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <span className="block text-label-sm text-outline">Harga Pemesanan</span>
              {product.harga === null ? (
                <Link to={LOGIN_FOR_PRICE} className="text-label-md font-semibold text-primary hover:underline">
                  Masuk untuk lihat harga
                </Link>
              ) : (
                <span className="text-headline-md font-extrabold text-primary">
                  {formatRupiah(product.harga)}
                </span>
              )}
            </div>
            <span
              className={`shrink-0 rounded px-2 py-0.5 text-label-sm ${
                lowStock || outOfStock
                  ? 'bg-error-container/40 font-semibold text-error'
                  : 'bg-surface-container-high text-secondary'
              }`}
            >
              Stok: {product.stok}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onShowDetail(product)}
              className="flex h-10 items-center justify-center gap-1 rounded-xl bg-surface-container text-label-md text-secondary transition-colors hover:bg-surface-container-high"
            >
              <Icon name="info" className="text-[16px]" />
              Detail
            </button>
            <button
              type="button"
              disabled={outOfStock}
              onClick={() => onOrder(product)}
              className="flex h-10 items-center justify-center gap-1 rounded-xl bg-primary-container text-label-md text-on-primary shadow-[0_4px_12px_-2px_rgba(163,59,43,0.3)] transition-all hover:bg-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icon name="shopping_cart" className="text-[16px]" />
              Pesan
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
