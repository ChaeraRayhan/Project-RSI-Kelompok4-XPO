import type { UpdatableOrderStatus } from '../types/admin'
import type { OrderStatus, PickupMethod } from '../types/order'
import type { UserRole } from '../types/auth'

/** Role yang boleh membuka panel admin (sama dengan authorize('admin', 'super_admin') di backend). */
export const ADMIN_ROLES: UserRole[] = ['admin', 'super_admin']

/**
 * Status berikutnya yang boleh dipilih admin (salinan isValidOrderTransition di backend/orderStatusRules.ts):
 *   diterima → dikemas → dikirim (metode kirim) | siap_diambil (metode ambil) → selesai.
 * menunggu_pembayaran → diterima terjadi lewat verifikasi pembayaran, bukan tombol status.
 */
export function nextOrderStatus(status: OrderStatus, metode: PickupMethod): UpdatableOrderStatus | null {
  switch (status) {
    case 'diterima':
      return 'dikemas'
    case 'dikemas':
      return metode === 'kirim' ? 'dikirim' : 'siap_diambil'
    case 'dikirim':
    case 'siap_diambil':
      return 'selesai'
    default:
      return null
  }
}

/** Label tombol aksi status untuk admin. */
export const NEXT_STATUS_ACTIONS: Record<UpdatableOrderStatus, { label: string; icon: string; hint: string }> = {
  diterima: { label: 'Terima Pesanan', icon: 'task_alt', hint: 'Pesanan diterima dan masuk antrean.' },
  dikemas: { label: 'Tandai Sedang Dikemas', icon: 'inventory_2', hint: 'Pelanggan diberi tahu bahwa pesanan sedang dicetak & dikemas.' },
  dikirim: {
    label: 'Tandai Sudah Dikirim',
    icon: 'local_shipping',
    hint: 'Isi catatan dengan kurir & nomor resi; catatan ikut dikirim ke pelanggan.',
  },
  siap_diambil: {
    label: 'Tandai Siap Diambil',
    icon: 'storefront',
    hint: 'Isi catatan, mis. jam pengambilan; catatan ikut dikirim ke pelanggan.',
  },
  selesai: { label: 'Tandai Selesai', icon: 'verified', hint: 'Pesanan sudah diterima atau diambil pelanggan.' },
}

/** Status yang boleh dibatalkan staf (STAFF_CANCELLABLE_STATUSES di backend). */
export const STAFF_CANCELLABLE_STATUSES: OrderStatus[] = ['menunggu_pembayaran', 'diterima', 'dikemas']

/** Batas gambar dari .env backend (UPLOAD_MAX_IMAGE_MB = 2, UPLOAD_MAX_PORTFOLIO_MB = 10). Samakan bila diubah. */
export const MAX_PRODUCT_IMAGE_MB = 2
export const MAX_PORTFOLIO_IMAGE_MB = 10
export const ADMIN_IMAGE_ACCEPT = '.jpg,.jpeg,.png,image/jpeg,image/png'

/** Stok dianggap menipis bila ≤ angka ini (hanya untuk penanda di tabel). */
export const LOW_STOCK_THRESHOLD = 5
