import { z } from 'zod';
import type { orders } from '../db/schema.ts';
import { paginated } from './common.ts';
import { sanitizeText } from '../utils/sanitize.ts';

export type OrderStatus = typeof orders.$inferSelect.status;

const orderStatuses = [
  'menunggu_pembayaran',
  'diterima',
  'dikemas',
  'dikirim',
  'siap_diambil',
  'selesai',
  'dibatalkan',
] as const satisfies readonly OrderStatus[];

// TSD #26: metode_pengambilan + alamat_pengiriman (wajib untuk kirim) + catatan opsional.
export const createOrderSchema = z
  .object({
    metodePengambilan: z.enum(['kirim', 'ambil'], {
      errorMap: () => ({ message: 'Pilih metode pengambilan (kirim atau ambil).' }),
    }),
    alamatKirim: z.string().trim().min(1).max(255).optional(),
    catatan: z.string().trim().max(255).transform(sanitizeText).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.metodePengambilan === 'kirim' && !value.alamatKirim) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['alamatKirim'],
        message: 'Alamat pengiriman wajib diisi untuk pengiriman',
      });
    }
  });

export const orderIdParamsSchema = z
  .object({ id: z.coerce.number().int().positive() })
  .strict();

// TSD #28: ?status=&page=1&per_page=15
export const orderListQuerySchema = paginated({
  status: z.enum(orderStatuses).optional(),
});

// TSD #36: 'diterima' boleh dikirim bila pembayaran sudah terverifikasi (ERR-STS-03 jika belum).
const updatableOrderStatuses = [
  'diterima',
  'dikemas',
  'dikirim',
  'siap_diambil',
  'selesai',
] as const satisfies readonly OrderStatus[];

// TSD #30: alasan pembatalan wajib (ERR-BTL-04).
export const cancelOrderSchema = z
  .object({
    alasan: z
      .string({ required_error: 'Alasan pembatalan wajib diisi.' })
      .trim()
      .min(3, 'Alasan pembatalan minimal 3 karakter')
      .max(255, 'Alasan pembatalan maksimal 255 karakter')
      .transform(sanitizeText),
  })
  .strict();

export const updateOrderStatusSchema = z
  .object({
    status: z.enum(updatableOrderStatuses),
    catatan: z.string().trim().max(255).transform(sanitizeText).optional(),
  })
  .strict();

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type OrderListQuery = z.infer<typeof orderListQuerySchema>;
export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
