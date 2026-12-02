/**
 * Pembatas login per IP (menggantikan rate limit login lama dan pembekuan per akun).
 *
 * Aturan:
 * - Yang dihitung adalah IP, bukan akun: login GAGAL dari satu IP ke akun mana pun
 *   (email tidak terdaftar, sandi salah, akun diblokir) dijumlahkan.
 * - 3 kali gagal dalam 5 menit -> IP itu ditolak selama 5 menit sejak kegagalan ke-3,
 *   termasuk bila sandi yang dimasukkan benar.
 * - Kegagalan yang lebih lama dari 5 menit tidak dihitung lagi.
 * - Login berhasil TIDAK mengosongkan hitungan, supaya pembatas tidak bisa dilewati
 *   dengan menyelipkan login ke akun sendiri di antara tebakan.
 * - Error validasi format (ERR-LGN-01/02) tidak dihitung karena ditolak sebelum sampai sini.
 *
 * Disimpan di memori proses: hitungan kembali nol saat backend di-restart.
 * IP dibaca dari req.ip; di belakang reverse proxy, TRUST_PROXY harus diisi.
 */
export const LOGIN_MAX_GAGAL = 3;
export const LOGIN_MENIT_TUNGGU = 5;

const WINDOW_MS = LOGIN_MENIT_TUNGGU * 60 * 1000;

type Entry = { failures: number[]; lockedUntil: number };

const entries = new Map<string, Entry>();

function entryFor(ip: string): Entry {
  let entry = entries.get(ip);
  if (!entry) {
    entry = { failures: [], lockedUntil: 0 };
    entries.set(ip, entry);
  }
  return entry;
}

/** Detik tersisa sebelum IP boleh mencoba login lagi (0 = tidak ditahan). */
export function loginLockSeconds(ip: string, now = Date.now()): number {
  const entry = entries.get(ip);
  if (!entry || entry.lockedUntil <= now) return 0;
  return Math.ceil((entry.lockedUntil - now) / 1000);
}

/**
 * Catat satu login gagal dari IP ini.
 * Mengembalikan detik penahanan bila kegagalan ini adalah yang ke-3 (0 bila belum).
 */
export function recordLoginFailure(ip: string, now = Date.now()): number {
  const entry = entryFor(ip);
  entry.failures = entry.failures.filter((time) => now - time < WINDOW_MS);
  entry.failures.push(now);
  if (entry.failures.length >= LOGIN_MAX_GAGAL) {
    entry.failures = [];
    entry.lockedUntil = now + WINDOW_MS;
    return LOGIN_MENIT_TUNGGU * 60;
  }
  return 0;
}

/** Hanya untuk test: kosongkan semua hitungan. */
export function resetLoginThrottle(): void {
  entries.clear();
}

// Bersihkan IP yang sudah tidak ditahan dan tidak punya kegagalan baru, supaya Map tidak membesar.
const cleanup = setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of entries) {
    const recent = entry.failures.some((time) => now - time < WINDOW_MS);
    if (!recent && entry.lockedUntil <= now) entries.delete(ip);
  }
}, 60 * 1000);
cleanup.unref();
