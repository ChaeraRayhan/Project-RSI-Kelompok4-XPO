import { orderApi } from './api'
import type { OrderDetail, OrderStatus, PickupMethod } from '../types/order'

/** ?order=<id> dari URL, null bila tidak ada / tidak valid. */
export function orderIdFromSearch(search: string): number | null {
  const value = Number(new URLSearchParams(search).get('order'))
  return Number.isInteger(value) && value > 0 ? value : null
}

/** Pesanan dari ?order=<id>, atau pesanan terbaru yang masih menunggu pembayaran (null bila tidak ada). */
export async function loadOrderOrLatestUnpaid(orderId: number | null): Promise<OrderDetail | null> {
  if (orderId) return orderApi.get(orderId)
  const latest = await orderApi.list({ status: 'menunggu_pembayaran', per_page: 1 })
  return latest.data[0] ? orderApi.get(latest.data[0].id) : null
}

/** Warna chip status pesanan (token tema). */
export const ORDER_STATUS_TONES: Record<OrderStatus, string> = {
  menunggu_pembayaran: 'bg-primary-fixed/50 text-primary',
  diterima: 'bg-secondary-container/30 text-secondary',
  dikemas: 'bg-secondary-container/30 text-secondary',
  dikirim: 'bg-secondary-container/30 text-secondary',
  siap_diambil: 'bg-secondary-container/40 text-secondary',
  selesai: 'bg-surface-container-high text-on-surface',
  dibatalkan: 'bg-error-container/40 text-error',
}

export interface TimelineStep {
  key: OrderStatus
  label: string
}

/** Alur status sesuai FSD-2.13 (menunggu_pembayaran → diterima → dikemas → dikirim/siap diambil → selesai). */
export function orderTimeline(metode: PickupMethod): TimelineStep[] {
  return [
    { key: 'menunggu_pembayaran', label: 'Menunggu Pembayaran' },
    { key: 'diterima', label: 'Pembayaran Diterima' },
    { key: 'dikemas', label: 'Dikemas' },
    metode === 'kirim' ? { key: 'dikirim', label: 'Dikirim' } : { key: 'siap_diambil', label: 'Siap Diambil' },
    { key: 'selesai', label: metode === 'kirim' ? 'Diterima Pelanggan' : 'Sudah Diambil' },
  ]
}

/** Indeks langkah timeline untuk status saat ini (-1 bila dibatalkan). */
export function timelineIndex(status: OrderStatus, metode: PickupMethod): number {
  if (status === 'dibatalkan') return -1
  // "dikirim" dan "siap_diambil" menempati langkah ke-4 yang sama.
  if (status === 'dikirim' || status === 'siap_diambil') return 3
  return orderTimeline(metode).findIndex((step) => step.key === status)
}

/** Pesan penjelasan per status (termasuk pemberitahuan "siap diambil"). */
export const ORDER_STATUS_MESSAGES: Record<OrderStatus, { title: string; body: string }> = {
  menunggu_pembayaran: {
    title: 'Menunggu pembayaran',
    body: 'Selesaikan pembayaran lewat QRIS atau transfer bank, lalu unggah bukti pembayarannya.',
  },
  diterima: {
    title: 'Pembayaran sudah diverifikasi',
    body: 'Pesanan Anda masuk antrean dan akan segera diproses oleh tim studio.',
  },
  dikemas: {
    title: 'Pesanan sedang dicetak & dikemas',
    body: 'Tim studio sedang menyiapkan pesanan Anda. Pesanan tidak bisa dibatalkan lagi.',
  },
  dikirim: {
    title: 'Pesanan dalam perjalanan',
    body: 'Pesanan sudah diserahkan ke kurir menuju alamat Anda.',
  },
  siap_diambil: {
    title: 'Pesanan siap diambil!',
    body: 'Silakan ambil pesanan di Xpress Photo Salatiga sesuai jam operasional dengan menyebutkan nomor pesanan.',
  },
  selesai: {
    title: 'Pesanan selesai',
    body: 'Terima kasih telah mempercayakan momen Anda kepada Xpress Photo Salatiga.',
  },
  dibatalkan: {
    title: 'Pesanan dibatalkan',
    body: 'Pesanan ini sudah dibatalkan. Bila sudah membayar, admin akan menghubungi Anda untuk pengembalian dana.',
  },
}

/** Pilihan alasan pembatalan (FSD-2.7). "Lainnya" wajib diisi keterangan. */
export const CANCEL_REASONS = [
  'Salah memilih produk, ukuran, atau jumlah',
  'Ingin mengganti foto atau berkas yang dicetak',
  'Ingin mengubah metode pengambilan atau alamat',
  'Waktu pengerjaan tidak sesuai kebutuhan',
  'Berubah pikiran',
  'Lainnya',
] as const

export type CancelReason = (typeof CANCEL_REASONS)[number]
