import type { UserRole } from '../types/auth'

/**
 * Jam operasional toko: Senin–Sabtu 09.00–18.00 WIB, Minggu tutup (lihat SITE.hours di lib/site.ts).
 * Di luar jam ini customer tidak bisa memesan: tombol Cetak/Pesan & lanjut pemesanan
 * menampilkan pesan, bukan membuka halaman pesanan. Backend juga menolak POST /orders (ERR-PSN-05).
 * Waktu dihitung dalam zona Asia/Jakarta, tidak bergantung zona waktu perangkat pengguna.
 */
const OPERATING_TIMEZONE = 'Asia/Jakarta'
/** 0 = Minggu ... 6 = Sabtu. */
const OPERATING_DAYS = [1, 2, 3, 4, 5, 6]
const OPENING_MINUTE = 9 * 60 // 09.00
const CLOSING_MINUTE = 18 * 60 // 18.00 (tutup tepat pukul 18.00)

export const OUTSIDE_OPERATING_HOURS_MESSAGE = 'Silahkan coba lagi pada jam operasional kami'

const WEEKDAY_INDEX: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }

/** true bila waktu `now` berada di dalam jam operasional (WIB). */
export function isWithinOperatingHours(now: Date = new Date()): boolean {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: OPERATING_TIMEZONE,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  const day = WEEKDAY_INDEX[get('weekday')]
  const minutes = Number(get('hour')) * 60 + Number(get('minute'))
  return day !== undefined && OPERATING_DAYS.includes(day) && minutes >= OPENING_MINUTE && minutes < CLOSING_MINUTE
}

/** true bila akun customer sedang mencoba memesan di luar jam operasional. */
export function isOrderingClosedFor(role: UserRole | undefined | null, now: Date = new Date()): boolean {
  return role === 'customer' && !isWithinOperatingHours(now)
}
