import { z } from 'zod';
import type { payments } from '../db/schema.ts';
import { paginated } from './common.ts';
import { sanitizeText } from '../utils/sanitize.ts';

export type PaymentMethod = typeof payments.$inferSelect.metode;
type PaymentStatus = typeof payments.$inferSelect.status;

const paymentMethods = ['QRIS', 'transfer'] as const satisfies readonly PaymentMethod[];
const paymentStatuses = [
  'menunggu',
  'terverifikasi',
  'ditolak',
  'semua',
] as const satisfies readonly (PaymentStatus | 'semua')[];

export const paymentIdParamsSchema = z
  .object({ id: z.coerce.number().int().positive() })
  .strict();

// TSD #32: metode wajib; jumlahBayar opsional tetapi bila diisi harus sama dengan total pesanan.
export const createPaymentSchema = z
  .object({
    metode: z.enum(paymentMethods),
    jumlahBayar: z.coerce.number().finite().positive().optional(),
  })
  .strict();

// TSD #33: ?status=menunggu&page=1&per_page=15
export const paymentListQuerySchema = paginated({
  status: z.enum(paymentStatuses).default('menunggu'),
});

export const verifyPaymentSchema = z.discriminatedUnion('status', [
  z
    .object({
      status: z.literal('terverifikasi'),
      catatan: z.string().trim().max(255).transform(sanitizeText).optional(),
    })
    .strict(),
  z
    .object({
      status: z.literal('ditolak'),
      catatan: z
        .string({ required_error: 'alasan penolakan wajib diisi' })
        .trim()
        .min(3, 'alasan penolakan minimal 3 karakter')
        .max(255)
        .transform(sanitizeText),
    })
    .strict(),
]);

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
export type PaymentListQuery = z.infer<typeof paymentListQuerySchema>;
export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;
