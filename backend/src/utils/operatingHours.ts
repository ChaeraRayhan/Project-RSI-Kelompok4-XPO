/**
 * Jam operasional toko: Senin–Sabtu 09.00–18.00 WIB, Minggu tutup.
 * Di luar jam ini customer tidak boleh membuat pesanan (POST /orders).
 * Waktu selalu dihitung dalam zona Asia/Jakarta, tidak bergantung zona waktu server.
 */
export const OPERATING_TIMEZONE = 'Asia/Jakarta';
/** 0 = Minggu ... 6 = Sabtu. */
export const OPERATING_DAYS = [1, 2, 3, 4, 5, 6];
export const OPENING_MINUTE = 9 * 60; // 09.00
export const CLOSING_MINUTE = 18 * 60; // 18.00 (tutup tepat pukul 18.00)

export const OUTSIDE_OPERATING_HOURS_MESSAGE = 'Silahkan coba lagi pada jam operasional kami';
export const OUTSIDE_OPERATING_HOURS_CODE = 'ERR-PSN-05';

const WEEKDAY_INDEX: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** true bila waktu `now` berada di dalam jam operasional (WIB). */
export function isWithinOperatingHours(now: Date = new Date()): boolean {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: OPERATING_TIMEZONE,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  const day = WEEKDAY_INDEX[get('weekday')];
  const minutes = Number(get('hour')) * 60 + Number(get('minute'));
  return (
    day !== undefined &&
    OPERATING_DAYS.includes(day) &&
    minutes >= OPENING_MINUTE &&
    minutes < CLOSING_MINUTE
  );
}
