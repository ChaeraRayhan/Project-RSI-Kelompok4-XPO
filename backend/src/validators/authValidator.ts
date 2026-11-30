import { z } from 'zod';
import { personNameSchema, phoneSchema, strongPasswordSchema } from './common.ts';

const emailSchema = z
  .string({ required_error: 'email wajib diisi' })
  .trim()
  .toLowerCase()
  .email('Format email tidak valid')
  .max(100, 'Email maksimal 100 karakter');

// Schema ini SENGAJA tanpa `role` dan `status`: keduanya ditentukan server.
// .strict() menolak kunci asing, jadi percobaan mengirim role dibalas 422.
export const registerSchema = z
  .object({
    nama: personNameSchema,
    email: emailSchema,
    noHp: phoneSchema,
    alamat: z
      .string({ required_error: 'alamat wajib diisi' })
      .trim()
      .min(1, 'alamat wajib diisi')
      .max(255, 'Alamat maksimal 255 karakter'),
    password: strongPasswordSchema,
  })
  .strict({ message: 'Body hanya boleh berisi nama, email, noHp, alamat, dan password' });

export const loginSchema = z
  .object({
    email: emailSchema,
    password: z
      .string({ required_error: 'password wajib diisi' })
      .min(8, 'Password minimal 8 karakter'),
  })
  .strict({ message: 'Body hanya boleh berisi email dan password' });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
