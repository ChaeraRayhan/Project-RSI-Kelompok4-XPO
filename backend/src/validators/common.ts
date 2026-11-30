import { z } from 'zod';

/**
 * Aturan password TSD (endpoint register, reset, ubah password, admin):
 * minimal 8 karakter dan wajib memuat huruf dan angka. Maksimal 72 karakter karena bcrypt.
 */
export const strongPasswordSchema = z
  .string({ required_error: 'password wajib diisi' })
  .min(8, 'Password minimal 8 karakter')
  .max(72, 'Password maksimal 72 karakter')
  .refine((value) => /[A-Za-z]/.test(value) && /\d/.test(value), {
    message: 'Password harus mengandung huruf dan angka',
  });

/** Nomor HP: awalan 08 atau +62, 10–13 digit (TSD endpoint 2 dan 41). */
export const phoneSchema = z
  .string({ required_error: 'no_telepon wajib diisi' })
  .trim()
  .regex(/^(08\d{8,11}|\+628\d{8,11})$/, 'No. telepon harus diawali 08 atau +62 (10–13 digit)')
  .max(20, 'No. telepon maksimal 13 digit');

/** Nama: huruf, spasi, titik, dan apostrof saja (TSD endpoint 2). */
export const personNameSchema = z
  .string({ required_error: 'nama wajib diisi' })
  .trim()
  .min(3, 'Nama minimal 3 karakter')
  .max(100, 'Nama maksimal 100 karakter')
  .regex(/^[\p{L} .'\u2019]+$/u, 'Nama hanya boleh berisi huruf, spasi, titik, dan apostrof');

/**
 * Pagination TSD 7.2: ?page=1&per_page=15, default 15, dibatasi 100.
 * Hasil parse memakai nama internal `limit` agar repository tidak perlu berubah.
 */
export function paginated<T extends z.ZodRawShape>(shape: T) {
  return z
    .object({
      ...shape,
      page: z.coerce.number().int().positive().max(1_000_000).default(1),
      per_page: z.coerce.number().int().min(1).default(15),
    })
    .strict()
    .transform((input) => {
      const { per_page, ...rest } = input as typeof input & { page: number; per_page: number };
      return { ...rest, page: rest.page, limit: Math.min(per_page, 100) } as Omit<
        typeof rest,
        'page'
      > & { page: number; limit: number };
    });
}
