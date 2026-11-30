import { z } from 'zod';
import { sanitizeText } from '../utils/sanitize.ts';

export const categoryIdParamsSchema = z
  .object({ id: z.coerce.number().int().positive() })
  .strict();

// TSD #9: nama_kategori wajib (max 100), deskripsi opsional.
export const categoryInputSchema = z
  .object({
    nama: z
      .string({ required_error: 'nama wajib diisi' })
      .trim()
      .min(1, 'nama wajib diisi')
      .max(100, 'nama maksimal 100 karakter'),
    deskripsi: z
      .string()
      .max(255, 'deskripsi maksimal 255 karakter')
      .transform(sanitizeText)
      .nullable()
      .optional(),
  })
  .strict();

export type CategoryInput = z.infer<typeof categoryInputSchema>;
