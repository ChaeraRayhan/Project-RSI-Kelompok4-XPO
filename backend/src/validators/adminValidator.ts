import { z } from 'zod';
import type { users } from '../db/schema.ts';
import { paginated, personNameSchema, phoneSchema, strongPasswordSchema } from './common.ts';

type UserRole = typeof users.$inferSelect.role;
type UserStatus = typeof users.$inferSelect.status;

const roles = ['customer', 'admin', 'super_admin'] as const satisfies readonly UserRole[];
const accountStatuses = ['aktif', 'blokir'] as const satisfies readonly UserStatus[];

const alasanSchema = z
  .string({ required_error: 'alasan wajib diisi' })
  .trim()
  .min(3, 'Alasan minimal 3 karakter')
  .max(255, 'Alasan maksimal 255 karakter');

// Query TSD endpoint 43: ?role=&status_akun=&search=&page=1&per_page=15
export const adminUserListQuerySchema = paginated({
  role: z.enum(roles).optional(),
  status_akun: z.enum(accountStatuses).optional(),
  search: z.string().trim().max(100).optional(),
});

export const adminCreateUserSchema = z
  .object({
    nama: personNameSchema,
    email: z.string({ required_error: 'email wajib diisi' }).trim().toLowerCase().email().max(100),
    noHp: phoneSchema,
    alamat: z.string().trim().max(255).nullable().optional(),
    password: strongPasswordSchema,
  })
  .strict();

export const adminUserIdParamsSchema = z
  .object({ id: z.coerce.number().int().positive() })
  .strict();

// Endpoint 45: perubahan profil Admin / Super Admin wajib diverifikasi dengan
// email dan password Super Admin yang sedang login (ERR-ADM-01).
export const adminUpdateUserSchema = z
  .object({
    nama: personNameSchema.optional(),
    noHp: phoneSchema.optional(),
    alamat: z.string().trim().max(255).nullable().optional(),
    password: strongPasswordSchema.optional(),
    role: z.enum(['admin', 'super_admin']).optional(),
    emailVerifikasi: z.string({ required_error: 'emailVerifikasi wajib diisi' }).trim().toLowerCase(),
    passwordVerifikasi: z.string({ required_error: 'passwordVerifikasi wajib diisi' }).min(1),
  })
  .strict()
  .refine(
    (value) =>
      value.nama !== undefined ||
      value.noHp !== undefined ||
      value.alamat !== undefined ||
      value.password !== undefined ||
      value.role !== undefined,
    { message: 'Minimal satu field harus diubah' },
  );

// Endpoint 46: status_akun + alasan_status wajib.
export const adminUpdateUserStatusSchema = z
  .object({
    status: z.enum(accountStatuses),
    alasanStatus: alasanSchema,
  })
  .strict();

// Endpoint 47: hapus akun (soft delete) wajib menyertakan alasan.
export const adminDeleteUserSchema = z
  .object({
    alasanStatus: alasanSchema,
  })
  .strict();

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, 'Tanggal harus valid dengan format YYYY-MM-DD');

// Query TSD endpoint 48: ?tanggal_mulai=&tanggal_akhir=&id_user=&aktivitas=&page=&per_page=
export const adminLogsQuerySchema = paginated({
  tanggal_mulai: dateSchema.optional(),
  tanggal_akhir: dateSchema.optional(),
  id_user: z.coerce.number().int().positive().optional(),
  aktivitas: z.string().trim().min(1).max(50).optional(),
  targetTable: z.string().trim().min(1).max(50).optional(),
})
  .transform((value) => ({
    action: value.aktivitas,
    userId: value.id_user,
    dateFrom: value.tanggal_mulai,
    dateTo: value.tanggal_akhir,
    targetTable: value.targetTable,
    page: value.page,
    limit: value.limit,
  }))
  .refine(
    (value) => !value.dateFrom || !value.dateTo || value.dateFrom <= value.dateTo,
    { path: ['tanggal_akhir'], message: 'tanggal_akhir tidak boleh sebelum tanggal_mulai' },
  );

export type AdminUserListQuery = z.infer<typeof adminUserListQuerySchema>;
export type AdminCreateUserInput = z.infer<typeof adminCreateUserSchema>;
export type AdminUpdateUserInput = z.infer<typeof adminUpdateUserSchema>;
export type AdminUpdateUserStatusInput = z.infer<typeof adminUpdateUserStatusSchema>;
export type AdminDeleteUserInput = z.infer<typeof adminDeleteUserSchema>;
export type AdminLogsQuery = z.infer<typeof adminLogsQuerySchema>;
