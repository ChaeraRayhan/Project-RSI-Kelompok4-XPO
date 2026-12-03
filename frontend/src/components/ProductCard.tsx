import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from './Icon'
import { Photo } from './Photo'
import { isLowStock, specSummary } from '../lib/catalog'
import { formatRupiah } from '../lib/format'
import { ROUTES } from '../lib/navigation'
import { printServiceForProduct } from '../lib/printing'
import type { Product } from '../types/catalog'

interface ProductCardProps {
  product: Product
  categoryName: string
  onShowDetail: (product: Product) => void
  /** true = berhasil masuk keranjang. */
  onOrder: (product: Product) => Promise<boolean>
}

const LOGIN_FOR_PRICE = `${ROUTES.login}?redirect=${encodeURIComponent(ROUTES.catalog)}`

/** Kartu produk katalog. Menangani harga null (belum login) dan foto kosong. */
export function ProductCard({ product, categoryName, onShowDetail, onOrder }: ProductCardProps) {
  const lowStock = isLowStock(product)
  const outOfStock = product.stok <= 0
  const summary = specSummary(product)
  // Produk cetak dipesan lewat Percetakan supaya fotonya ikut diunggah.
  const isPrint = printServiceForProduct(product.nama, categoryName) !== null
  const [orderState, setOrderState] = useState<'idle' | 'busy' | 'done'>('idle')

  // Tanda centang tampil sebentar lalu tombol kembali seperti semula.
  useEffect(() => {
    if (orderState !== 'done') return
    const timer = window.setTimeout(() => setOrderState('idle'), 1600)
    return () => window.clearTimeout(timer)
  }, [orderState])

  async function handleOrder() {
    setOrderState('busy')
    const added = await onOrder(product).catch(() => false)
    setOrderState(added ? 'done' : 'idle')
  }

  return (
    <article className="lift group flex w-full flex-col overflow-hidden rounded-2xl bg-surface-container-lowest shadow-sm">
      <div className="relative h-52 w-full overflow-hidden bg-surface-container">
        <Photo src={product.fotoUrl} alt={product.nama} />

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
          {/* Label + stok sebaris, harga di baris sendiri supaya "Rp" dan angkanya tidak terpisah. */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-label-sm text-outline">Harga Pemesanan</span>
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
            {product.harga === null ? (
              <Link to={LOGIN_FOR_PRICE} className="text-label-md font-semibold text-primary hover:underline">
                Masuk untuk lihat harga
              </Link>
            ) : (
              <span className="text-headline-md font-extrabold whitespace-nowrap text-primary">
                {formatRupiah(product.harga)}
              </span>
            )}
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
              disabled={outOfStock || orderState === 'busy'}
              aria-busy={orderState === 'busy'}
              onClick={handleOrder}
              className="flex h-10 items-center justify-center gap-1 rounded-xl bg-primary-container text-label-md text-on-primary shadow-[0_4px_12px_-2px_rgba(163,59,43,0.3)] transition-all hover:bg-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icon
                name={orderState === 'busy' ? 'progress_activity' : orderState === 'done' ? 'check' : isPrint ? 'add_photo_alternate' : 'shopping_cart'}
                className={`text-[16px] ${orderState === 'busy' ? 'animate-spin' : ''}`}
              />
              {orderState === 'done' ? 'Ditambah' : isPrint ? 'Cetak' : 'Pesan'}
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
