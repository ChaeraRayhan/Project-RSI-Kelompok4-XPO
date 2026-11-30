/**
 * Aturan bisnis status pesanan (TSD 5.1 sp_update_order_status dan sp_cancel_order).
 * Berada di service layer sesuai AC-02; repository hanya menerapkannya di dalam transaksi.
 */
import type { UserRole } from '../types/index.ts';

export type OrderStatusValue =
  | 'menunggu_pembayaran'
  | 'diterima'
  | 'dikemas'
  | 'dikirim'
  | 'siap_diambil'
  | 'selesai'
  | 'dibatalkan';

export type DeliveryMethod = 'kirim' | 'ambil';

/**
 * TSD sp_update_order_status langkah 3:
 * menunggu_pembayaran → diterima (hanya bila ada pembayaran terverifikasi, dicek di repository);
 * diterima → dikemas; dikemas → dikirim (kirim) / siap_diambil (ambil);
 * dikirim → selesai; siap_diambil → selesai.
 */
export function isValidOrderTransition(
  from: OrderStatusValue,
  to: OrderStatusValue,
  metode: DeliveryMethod,
): boolean {
  return (
    (from === 'menunggu_pembayaran' && to === 'diterima') ||
    (from === 'diterima' && to === 'dikemas') ||
    (from === 'dikemas' && to === 'dikirim' && metode === 'kirim') ||
    (from === 'dikemas' && to === 'siap_diambil' && metode === 'ambil') ||
    (from === 'dikirim' && to === 'selesai') ||
    (from === 'siap_diambil' && to === 'selesai')
  );
}

/** Status yang boleh dibatalkan Customer (hanya pesanan miliknya). */
export const CUSTOMER_CANCELLABLE_STATUSES: readonly OrderStatusValue[] = [
  'menunggu_pembayaran',
  'diterima',
];

/** Status yang boleh dibatalkan Admin dan Super Admin (semua pesanan). */
export const STAFF_CANCELLABLE_STATUSES: readonly OrderStatusValue[] = [
  'menunggu_pembayaran',
  'diterima',
  'dikemas',
];

export function isStaffRole(role: UserRole): boolean {
  return role === 'admin' || role === 'super_admin';
}

/**
 * TSD sp_cancel_order langkah 3: Customer hanya saat menunggu_pembayaran atau diterima;
 * Admin dan Super Admin sampai dikemas.
 */
export function cancellableStatusesFor(role: UserRole): readonly OrderStatusValue[] {
  return isStaffRole(role) ? STAFF_CANCELLABLE_STATUSES : CUSTOMER_CANCELLABLE_STATUSES;
}

export function isCancellableStatus(
  status: OrderStatusValue,
  role: UserRole = 'customer',
): boolean {
  return cancellableStatusesFor(role).includes(status);
}
