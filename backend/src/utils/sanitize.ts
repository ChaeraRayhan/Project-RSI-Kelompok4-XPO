/**
 * Membersihkan teks bebas (deskripsi, catatan, alasan) sebelum disimpan (TSD 6.2 XSS).
 * Tag HTML dibuang dan karakter kontrol dihapus. Output React tetap di-escape otomatis.
 */
export function sanitizeText(value: string): string {
  return value
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .trim();
}
