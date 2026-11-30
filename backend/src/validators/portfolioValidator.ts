import { z } from 'zod';
import { paginated } from './common.ts';
import { sanitizeText } from '../utils/sanitize.ts';

export const portfolioIdParamsSchema = z
  .object({ id: z.coerce.number().int().positive() })
  .strict();

// TSD #17: ?category=&page=1&per_page=15
export const portfolioListQuerySchema = paginated({
  category: z.coerce.number().int().positive().optional(),
}).transform(({ category, ...rest }) => ({ ...rest, categoryId: category }));

// TSD #19: judul wajib, id_kategori wajib, deskripsi opsional, gambar wajib (JPG/PNG maks 10 MB).
export const portfolioInputSchema = z
  .object({
    judul: z
      .string({ required_error: 'judul wajib diisi' })
      .trim()
      .min(1, 'judul wajib diisi')
      .max(100, 'judul maksimal 100 karakter'),
    categoryId: z.coerce.number().int().positive(),
    deskripsi: z
      .string()
      .max(500, 'deskripsi maksimal 500 karakter')
      .transform(sanitizeText)
      .nullable()
      .optional(),
  })
  .strict();

export type PortfolioListQuery = z.infer<typeof portfolioListQuerySchema>;
export type PortfolioInput = z.infer<typeof portfolioInputSchema>;
