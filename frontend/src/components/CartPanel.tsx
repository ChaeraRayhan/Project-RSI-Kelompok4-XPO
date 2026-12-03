import { AnimatePresence, motion } from 'motion/react'
import { Icon } from './Icon'
import { NumberPop } from './motion/NumberPop'
import { cartTotal } from '../lib/cart'
import { formatRupiah } from '../lib/format'
import { EASE_OUT, SPRING_SOFT } from '../lib/motion'
import type { CartItem } from '../types/cart'

interface CartPanelProps {
  items: CartItem[]
  /** true = pengunjung: tampilkan ajakan masuk, bukan isi keranjang. */
  isGuest: boolean
  onLogin: () => void
  onChangeQty: (item: CartItem, qty: number) => void
  onRemove: (item: CartItem) => void
  onCheckout: () => void
}

export const CART_PANEL_ID = 'keranjang-pesanan'

const STEP_BUTTON =
  'flex h-6 w-6 items-center justify-center rounded-md text-secondary transition-colors hover:bg-surface-container hover:text-primary disabled:cursor-not-allowed disabled:opacity-40'

/*
 * Panel "Keranjang Pesanan" di samping katalog.
 * Rencana sambungan:
 *   isi      ← GET /api/v1/cart → { items, total }
 *   + / −    → PUT /api/v1/cart/{itemId} { qty }   (409 ERR-PSN-01 bila melebihi stok)
 *   hapus    → DELETE /api/v1/cart/{itemId}
 *   lanjut   → halaman Pemesanan (checkout: POST /api/v1/orders { metodePengambilan, alamatKirim?, catatan? })
 */
export function CartPanel({ items, isGuest, onLogin, onChangeQty, onRemove, onCheckout }: CartPanelProps) {
  const total = cartTotal(items)
  const hasUnavailable = items.some((item) => !item.product.tersedia)

  return (
    <aside
      id={CART_PANEL_ID}
      aria-label="Keranjang pesanan"
      className="w-full shrink-0 scroll-mt-24 xl:sticky xl:top-24 xl:w-96"
    >
      <div className="flex flex-col gap-5 rounded-2xl bg-surface-container-lowest p-6 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-container text-on-primary">
              <Icon name="shopping_bag" className="text-[18px]" />
            </div>
            <div>
              <h2 className="text-headline-sm leading-tight text-on-surface">Keranjang Pesanan</h2>
              <span className="text-body-sm text-on-surface-variant">Pesanan Sementara</span>
            </div>
          </div>
          {!isGuest && (
            <span className="shrink-0 rounded-full bg-surface-container-high px-2.5 py-1 text-label-sm font-bold text-primary">
              <NumberPop value={items.length} /> Item Dipilih
            </span>
          )}
        </div>

        {isGuest ? (
          <div className="flex flex-col items-center gap-3 rounded-xl bg-surface-container-low/60 p-5 text-center">
            <Icon name="lock" className="text-[32px] text-outline" />
            <p className="text-body-sm text-on-surface-variant">
              Masuk sebagai pelanggan untuk menyimpan produk di keranjang dan melanjutkan pemesanan.
            </p>
            <button
              type="button"
              onClick={onLogin}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary-container text-label-md font-semibold text-on-primary transition-colors hover:bg-primary"
            >
              <Icon name="login" className="text-[16px]" />
              Masuk
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl bg-surface-container-low/60 p-5 text-center">
            <Icon name="remove_shopping_cart" className="text-[32px] text-outline" />
            <p className="text-label-md text-on-surface">Keranjang masih kosong</p>
            <p className="text-body-sm text-on-surface-variant">
              Tekan tombol Pesan pada produk untuk menambahkannya ke sini.
            </p>
          </div>
        ) : (
          <>
            <ul className="flex flex-col gap-3">
              <AnimatePresence initial={false} mode="popLayout">
              {items.map((item) => {
                const atMax = item.qty >= item.product.stok
                return (
                  <motion.li
                    key={item.id}
                    layout="position"
                    initial={{ opacity: 0, x: 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 24, transition: { duration: 0.18, ease: EASE_OUT } }}
                    transition={SPRING_SOFT}
                    className="flex items-center gap-3 rounded-xl bg-surface-container-low/60 p-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-container text-outline">
                      {item.product.fotoUrl ? (
                        <img src={item.product.fotoUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <Icon name="image" className="text-[22px]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-label-md text-on-surface">{item.product.nama}</h3>
                      <span className="block text-label-sm font-bold text-primary">
                        {formatRupiah(item.product.harga)}
                      </span>
                      {!item.product.tersedia && (
                        <span className="text-label-sm text-error">Produk tidak tersedia lagi</span>
                      )}
                      <div className="mt-1 flex items-center gap-2">
                        <div className="inline-flex items-center gap-1 rounded-lg bg-surface-container-lowest px-1 py-0.5 text-label-sm text-on-surface">
                          <button
                            type="button"
                            onClick={() => onChangeQty(item, item.qty - 1)}
                            disabled={item.qty <= 1}
                            aria-label={`Kurangi jumlah ${item.product.nama}`}
                            className={STEP_BUTTON}
                          >
                            <Icon name="remove" className="text-[16px]" />
                          </button>
                          <span className="min-w-6 text-center font-semibold" aria-live="polite">
                            <NumberPop value={item.qty} />
                          </span>
                          <button
                            type="button"
                            onClick={() => onChangeQty(item, item.qty + 1)}
                            disabled={atMax}
                            aria-label={`Tambah jumlah ${item.product.nama}`}
                            className={STEP_BUTTON}
                          >
                            <Icon name="add" className="text-[16px]" />
                          </button>
                        </div>
                        <span className="text-body-sm text-outline">= {formatRupiah(item.subtotal)}</span>
                      </div>
                      {atMax && <span className="text-label-sm text-outline">Maksimal sesuai stok</span>}
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemove(item)}
                      aria-label={`Hapus ${item.product.nama} dari keranjang`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-container-lowest text-outline transition-colors hover:bg-error-container/40 hover:text-error"
                    >
                      <Icon name="delete" className="text-[16px]" />
                    </button>
                  </motion.li>
                )
              })}
              </AnimatePresence>
            </ul>

            <dl className="flex flex-col gap-2 rounded-xl bg-surface-container-low/40 p-4">
              <div className="flex justify-between text-body-sm text-on-surface-variant">
                <dt>Subtotal Item</dt>
                <dd className="font-semibold text-on-surface">{formatRupiah(total)}</dd>
              </div>
              <div className="flex justify-between text-body-sm text-on-surface-variant">
                <dt>Biaya Layanan</dt>
                <dd className="font-medium text-secondary">Gratis</dd>
              </div>
              <div className="my-1 h-px bg-outline-variant/30" />
              <div className="flex items-baseline justify-between">
                <dt className="text-label-md font-semibold text-on-surface">Total Sementara</dt>
                <dd className="text-headline-md font-extrabold text-primary">
                  <NumberPop value={formatRupiah(total)} />
                </dd>
              </div>
            </dl>

            <p className="flex items-start gap-2 rounded-xl bg-surface-container-low/80 p-3 text-body-sm text-on-surface-variant">
              <Icon name="info" className="mt-0.5 shrink-0 text-[16px] text-secondary" />
              <span>
                {hasUnavailable
                  ? 'Hapus produk yang tidak tersedia sebelum melanjutkan.'
                  : 'Lanjutkan untuk memilih kirim atau ambil di studio, lalu unggah foto dan bukti pembayaran.'}
              </span>
            </p>

            <button
              type="button"
              onClick={onCheckout}
              disabled={hasUnavailable}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary-container text-label-lg font-semibold text-on-primary shadow-[0_4px_12px_-2px_rgba(163,59,43,0.3)] transition-all hover:bg-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>Lanjut ke Detail Pesanan</span>
              <Icon name="arrow_forward" className="nudge text-[18px]" />
            </button>
          </>
        )}
      </div>
    </aside>
  )
}
