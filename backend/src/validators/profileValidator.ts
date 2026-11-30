import { z } from 'zod';
import { personNameSchema, phoneSchema, strongPasswordSchema } from './common.ts';

// TSD #41: PUT /profile mewajibkan nama, no_telepon, dan alamat.
export const updateProfileSchema = z
  .object({
    nama: personNameSchema,
    noHp: phoneSchema,
    alamat: z
      .string({ required_error: 'alamat wajib diisi' })
      .trim()
      .min(1, 'alamat wajib diisi')
      .max(255, 'Alamat maksimal 255 karakter'),
  })
  .strict();

// TSD #42: password lama wajib, password baru minimal 8 karakter huruf+angka.
export const updateProfilePasswordSchema = z
  .object({
    passwordLama: z.string({ required_error: 'passwordLama wajib diisi' }).min(1, 'passwordLama wajib diisi'),
    passwordBaru: strongPasswordSchema,
    konfirmasiPassword: z.string({ required_error: 'konfirmasiPassword wajib diisi' }),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.passwordBaru !== value.konfirmasiPassword) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['konfirmasiPassword'],
        message: 'Konfirmasi password tidak sama',
      });
    }
    if (value.passwordBaru === value.passwordLama) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['passwordBaru'],
        message: 'Password baru tidak boleh sama dengan password lama',
      });
    }
  });

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type UpdateProfilePasswordInput = z.infer<typeof updateProfilePasswordSchema>;
