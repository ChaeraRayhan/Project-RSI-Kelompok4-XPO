/**
 * Aturan produk cetak. Samakan dengan frontend/src/lib/printing.ts
 * (printServiceForProduct dan sizeTokenOf).
 */
export type PrintServiceName = 'pas_foto' | 'cetak_foto_besar' | 'stiker';

/** Layanan cetak sebuah produk dari nama + kategorinya; null = bukan produk cetak (mis. pigura). */
export function printServiceForProduct(productName: string, categoryName = ''): PrintServiceName | null {
  const name = productName.toLowerCase();
  const text = `${name} ${categoryName.toLowerCase()}`;
  if (/stiker|sticker/.test(text)) return 'stiker';
  if (/pas ?foto/.test(text)) return 'pas_foto';
  if (/bingkai|frame|album|pigura/.test(name)) return null;
  if (/cetak|print/.test(text)) return 'cetak_foto_besar';
  return null;
}

/** Kode ukuran di dalam teks: "Cetak Foto 4R" → "4r", "A3+" → "a3+", "Pas Foto 3x4" → "3x4"; null bila tidak ada. */
export function sizeTokenOf(text: string): string | null {
  const value = text.toLowerCase().replaceAll(',', '.');
  const r = /\b(\d{1,2})\s*r\b/.exec(value);
  if (r) return `${r[1]}r`;
  const a = /\b(a[0-6]\+?)(?![a-z0-9])/.exec(value);
  if (a) return a[1]!;
  const dimension = /(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/.exec(value);
  return dimension ? `${dimension[1]}x${dimension[2]}` : null;
}

/** Produk yang namanya memuat ukuran hanya boleh dicetak dengan ukuran itu, karena harganya untuk ukuran itu. */
export function isSizeAllowedForProduct(productName: string, ukuranCetak: string): boolean {
  const productSize = sizeTokenOf(productName);
  return productSize === null || sizeTokenOf(ukuranCetak) === productSize;
}
