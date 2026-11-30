/** Panjang kolom NOTIFICATIONS.pesan (NVARCHAR(255)). */
export const NOTIFICATION_MAX_LENGTH = 255;

/**
 * Memotong pesan notifikasi agar muat di kolom database. Tanpa ini, alasan
 * penolakan atau catatan yang panjang membuat seluruh transaksi gagal (error 500).
 */
export function fitNotificationText(pesan: string): string {
  const text = pesan.trim();
  if (text.length <= NOTIFICATION_MAX_LENGTH) return text;
  return `${text.slice(0, NOTIFICATION_MAX_LENGTH - 3).trimEnd()}...`;
}
