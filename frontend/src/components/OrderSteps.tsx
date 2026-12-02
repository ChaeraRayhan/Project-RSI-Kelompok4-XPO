import { motion } from 'motion/react'
import { Icon } from './Icon'
import { EASE_OUT, SPRING_SOFT } from '../lib/motion'

/**
 * Langkah pemesanan (permintaan Naila 26 Nov 2026). Dua pintu masuk, satu akhir yang sama:
 *   Pemesanan (Katalog) : Pilih Produk → Detail Pesanan → Pembayaran & Pengiriman
 *   Percetakan          : Unggah Foto  → Detail Pesanan → Pembayaran & Pengiriman
 * Detail Pesanan (/pemesanan) menggabungkan produk Katalog + pesanan cetak, lalu keduanya
 * lanjut ke langkah 3 yang terdiri dari dua layar: Pengiriman (pesanan dibuat) → Pembayaran (unggah bukti).
 * Tata letak (permintaan Naila 27 Nov): deretan langkah DI TENGAH kartu (maks. 4xl, jarak kiri = kanan);
 * langkah terakhir selebar isinya (tanpa garis), jadi tidak ada ruang kosong di kanan. Di HP (susun ke bawah)
 * bloknya juga di tengah (w-fit). Label boleh turun baris, tidak dipotong.
 */
export type OrderEntry = 'produk' | 'foto' | 'semua'

const FIRST_STEP_LABEL: Record<OrderEntry, string> = {
  produk: 'Pilih Produk',
  foto: 'Unggah Foto',
  semua: 'Pilih Produk / Unggah Foto',
}

export const LAST_STEP_LABEL = 'Pembayaran & Pengiriman'

interface OrderStepsProps {
  /** Indeks langkah yang sedang dikerjakan (0 = pilih/unggah, 1 = detail pesanan, 2 = pembayaran & pengiriman). */
  current: 0 | 1 | 2
  /** Asal pesanan untuk label langkah pertama. */
  entry?: OrderEntry
  /** Layar di dalam langkah 3. */
  sub?: 'pengiriman' | 'pembayaran'
}

export function OrderSteps({ current, entry = 'semua', sub }: OrderStepsProps) {
  const steps = [FIRST_STEP_LABEL[entry], 'Detail Pesanan', LAST_STEP_LABEL]
  return (
    <nav aria-label="Langkah pemesanan" className="rounded-2xl bg-surface-container-lowest p-4 shadow-sm sm:p-5">
      <ol className="mx-auto flex w-fit flex-col gap-3 sm:w-auto sm:max-w-4xl sm:flex-row sm:items-center sm:gap-2">
        {steps.map((label, index) => {
          const isDone = index < current
          const isCurrent = index === current
          return (
            <li
              key={label}
              aria-current={isCurrent ? 'step' : undefined}
              className={`flex min-w-0 items-center gap-2 ${index < steps.length - 1 ? 'sm:flex-1' : 'sm:flex-none'}`}
            >
              <motion.span
                initial={isCurrent ? { scale: 0.6 } : false}
                animate={{ scale: 1 }}
                transition={{ ...SPRING_SOFT, delay: 0.15 + index * 0.25 }}
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-label-md font-bold ${
                  isDone
                    ? 'bg-primary text-on-primary'
                    : isCurrent
                      ? 'bg-primary-container text-on-primary ring-4 ring-primary-container/20'
                      : 'bg-surface-container-high text-on-surface-variant'
                }`}
              >
                {isDone ? <Icon name="check" className="text-[18px]" /> : index + 1}
              </motion.span>
              <span className="flex min-w-0 flex-col">
                <span
                  className={`text-label-md leading-tight ${
                    isCurrent ? 'font-bold text-primary' : isDone ? 'text-on-surface' : 'text-on-surface-variant'
                  }`}
                >
                  {label}
                  {isDone && <span className="sr-only"> (selesai)</span>}
                </span>
                {index === 2 && isCurrent && sub && (
                  <span className="text-body-sm text-on-surface-variant">
                    <span className={sub === 'pengiriman' ? 'font-semibold text-primary' : ''}>a. Pengiriman</span>
                    <span aria-hidden="true"> → </span>
                    <span className={sub === 'pembayaran' ? 'font-semibold text-primary' : ''}>b. Pembayaran</span>
                  </span>
                )}
              </span>
              {index < steps.length - 1 && (
                <span
                  aria-hidden="true"
                  className="hidden h-0.5 min-w-6 flex-1 overflow-hidden rounded-full bg-surface-container-high sm:block"
                >
                  {isDone && (
                    <motion.span
                      className="block h-full origin-left bg-primary/60"
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.15 + index * 0.25 }}
                    />
                  )}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
