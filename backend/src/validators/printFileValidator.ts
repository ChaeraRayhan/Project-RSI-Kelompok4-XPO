import { z } from 'zod';
import type { printFiles } from '../db/schema.ts';

export type PrintService = typeof printFiles.$inferSelect.jenisLayanan;
const printServices = [
  'pas_foto',
  'cetak_foto_besar',
  'stiker',
] as const satisfies readonly PrintService[];

export const printFileIdParamsSchema = z
  .object({ id: z.coerce.number().int().positive() })
  .strict();

// TSD #27: jenis_layanan, ukuran_cetak, jenis_kertas, jumlah_cetak wajib.
// orderItemId opsional: bila kosong dipakai item pertama pada pesanan.
export const uploadPrintFileSchema = z
  .object({
    orderItemId: z.coerce.number().int().positive().optional(),
    jenisLayanan: z.enum(printServices, {
      errorMap: () => ({ message: 'Lengkapi jenis layanan dan spesifikasi cetak.' }),
    }),
    ukuranCetak: z
      .string({ required_error: 'ukuranCetak wajib diisi' })
      .trim()
      .min(1, 'ukuranCetak wajib diisi')
      .max(50, 'ukuranCetak maksimal 50 karakter'),
    jenisKertas: z
      .string({ required_error: 'jenisKertas wajib diisi' })
      .trim()
      .min(1, 'jenisKertas wajib diisi')
      .max(50, 'jenisKertas maksimal 50 karakter'),
    jumlahCetak: z.coerce.number().int().min(1, 'jumlahCetak minimal 1').max(9999),
  })
  .strict();

export type UploadPrintFileInput = z.infer<typeof uploadPrintFileSchema>;
