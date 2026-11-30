import { z } from 'zod';
import { strongPasswordSchema } from './common.ts';

export const forgotPasswordSchema = z
  .object({
    email: z
      .string({ required_error: 'email wajib diisi' })
      .trim()
      .toLowerCase()
      .email('Format email tidak valid')
      .max(100),
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    token: z.string({ required_error: 'token wajib diisi' }).regex(/^[a-f0-9]{64}$/, 'Token tidak valid'),
    password: strongPasswordSchema,
    confirmPassword: z.string({ required_error: 'konfirmasi password wajib diisi' }),
  })
  .strict()
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Konfirmasi password tidak cocok',
    path: ['confirmPassword'],
  });

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
