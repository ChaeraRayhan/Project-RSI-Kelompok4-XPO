/**
 * Subkategori produk ditentukan otomatis dari NAMA produk (keputusan Naila, 3 Des 2026).
 * Aturan yang sama ada di frontend (frontend/src/lib/subcategories.ts) dan di
 * db/07-subkategori-produk.sql, dan repositories/productSubcategorySql.ts; ubah keempatnya bersamaan.
 *
 * - Kategori album (nama kategori mengandung "album"): kata kunci frasa, mis. "album magnetik".
 *   "Album Magnetik Cover DLB" → Album Magnetik (frasa "album magnetik" dicek lebih dulu).
 * - Kategori frame ("frame"/"bingkai"/"pigura"): kata kunci jenis frame, mis. "linen".
 *   Urutan: ukir → double → linen → tepi → pas, jadi "30x45 5TP double/linen" → Frame Foto Double.
 * - Kategori lain (Cetak Foto, Stiker, Pas Foto, …): tanpa subkategori (null).
 */

export const ALBUM_SUBCATEGORIES = [
  'Album Sambung',
  'Album Magnetik',
  'Album MBT',
  'Album Sticker',
  'Album DLK',
  'Album DLB',
] as const;

export const FRAME_SUBCATEGORIES = [
  'Frame Foto Pas',
  'Frame Foto Tepi',
  'Frame Foto Linen',
  'Frame Foto Double',
  'Frame Foto Ukir',
] as const;

const ALBUM_RULES: ReadonlyArray<readonly [RegExp, string]> = [
  [/album\s+sambung/, 'Album Sambung'],
  [/album\s+magnetik/, 'Album Magnetik'],
  [/album\s+mbt/, 'Album MBT'],
  [/album\s+stic?ker/, 'Album Sticker'],
  [/album\s+dlk/, 'Album DLK'],
  [/album\s+dlb/, 'Album DLB'],
];

const FRAME_RULES: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bukir\b/, 'Frame Foto Ukir'],
  [/\bdouble\b/, 'Frame Foto Double'],
  [/\blinen\b/, 'Frame Foto Linen'],
  [/\btepi\b/, 'Frame Foto Tepi'],
  [/\bpas\b/, 'Frame Foto Pas'],
];

function kindOf(categoryName: string | null | undefined): 'album' | 'frame' | null {
  const name = (categoryName ?? '').toLowerCase();
  if (name.includes('album')) return 'album';
  if (name.includes('frame') || name.includes('bingkai') || name.includes('pigura')) return 'frame';
  return null;
}

/** Pilihan subkategori untuk sebuah kategori (kosong = kategori tanpa subkategori). */
export function subcategoriesFor(categoryName: string | null | undefined): readonly string[] {
  const kind = kindOf(categoryName);
  if (kind === 'album') return ALBUM_SUBCATEGORIES;
  if (kind === 'frame') return FRAME_SUBCATEGORIES;
  return [];
}

/** Subkategori dari nama produk; null bila tidak ada kata kunci yang cocok. */
export function deriveSubkategori(categoryName: string | null | undefined, productName: string): string | null {
  const kind = kindOf(categoryName);
  if (!kind) return null;
  const name = productName.toLowerCase();
  const rules = kind === 'album' ? ALBUM_RULES : FRAME_RULES;
  return rules.find(([pattern]) => pattern.test(name))?.[1] ?? null;
}

/**
 * Subkategori yang disimpan: pilihan admin bila sah untuk kategorinya; bila kosong, ditebak dari nama;
 * kategori tanpa subkategori selalu null (subkategori lama dibuang saat produk dipindah kategori).
 */
export function resolveSubkategori(
  categoryName: string | null | undefined,
  productName: string,
  chosen: string | null | undefined,
): string | null {
  const options = subcategoriesFor(categoryName);
  if (options.length === 0) return null;
  if (chosen && options.includes(chosen)) return chosen;
  return deriveSubkategori(categoryName, productName);
}
