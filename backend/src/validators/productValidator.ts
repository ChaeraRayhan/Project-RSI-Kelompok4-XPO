import { z } from 'zod';
import { paginated } from './common.ts';
import { sanitizeText } from '../utils/sanitize.ts';

export const productIdParamsSchema = z
  .object({ id: z.coerce.number().int().positive() })
  .strict();

// TSD #12: ?search=&category=&page=1&per_page=15 (categoryId tetap diterima sebagai alias).
// Tambahan 3 Des 2026: ?subkategori=<nama persis>, mis. "Album Magnetik" (dipakai Portofolio → Katalog).
export const productListQuerySchema = paginated({
  search: z.string().trim().optional(),
  subkategori: z.string().trim().min(1).max(50).optional(),
  category: z.coerce.number().int().positive().optional(),
  categoryId: z.coerce.number().int().positive().optional(),
})
  .transform(({ category, categoryId, ...rest }) => ({
    ...rest,
    categoryId: category ?? categoryId,
  }));

// TSD #14: nama unik, harga > 0, stok 0–9999, deskripsi max 500, spesifikasi opsional.
export const productInputSchema = z
  .object({
    nama: z
      .string({ required_error: 'nama wajib diisi' })
      .trim()
      .min(1, 'nama wajib diisi')
      .max(100, 'nama maksimal 100 karakter'),
    deskripsi: z
      .string()
      .max(500, 'deskripsi maksimal 500 karakter')
      .transform(sanitizeText)
      .nullable()
      .optional(),
    spesifikasi: z
      .string()
      .max(1000, 'spesifikasi maksimal 1000 karakter')
      .transform(sanitizeText)
      .nullable()
      .optional(),
    harga: z.coerce
      .number({ required_error: 'harga wajib diisi' })
      .finite()
      .gt(0, 'harga harus lebih dari 0')
      .max(9_999_999_999.99),
    stok: z.coerce.number().int().min(0).max(9999),
    categoryId: z.coerce.number().int().positive(),
    // Opsional; string kosong dianggap tidak ada (null). Wajib-tidaknya per kategori diatur di form admin.
    subkategori: z
      .string()
      .trim()
      .max(50, 'subkategori maksimal 50 karakter')
      .transform((value) => (value === '' ? null : sanitizeText(value)))
      .nullable()
      .optional(),
  })
  .strict();

export type ProductListQuery = z.infer<typeof productListQuerySchema>;
// Saat mengubah: stokAwal = stok yang dilihat admin ketika membuka form. Bila stok berubah
// sementara itu (ada pesanan), perubahan stok ditolak agar penjualan tidak tertimpa.
export const productUpdateSchema = productInputSchema.extend({
  stokAwal: z.coerce.number().int().min(0).max(9999).optional(),
});

export type ProductInput = z.infer<typeof productInputSchema>;
export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;
