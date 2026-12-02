import { AppError } from '../errors/AppError.ts';
import { NotFoundError } from '../errors/NotFoundError.ts';
import { AuditLogRepository } from '../repositories/auditlogRepository.ts';
import {
  PrintFileCopiesConflictError,
  PrintFileLimitConflictError,
  PrintFileNotFoundError,
  PrintFileOrderStateConflictError,
  PrintFileRepository,
  PrintFileSizeConflictError,
} from '../repositories/printFileRepository.ts';
import type { UploadedImage } from '../middlewares/upload.ts';
import type { AuthUser } from '../utils/jwt.ts';
import type { UploadPrintFileInput } from '../validators/printFileValidator.ts';
import { MediaRepository } from '../repositories/mediaRepository.ts';
import { StorageService } from './storageService.ts';

export class PrintFileService {
  constructor(
    private readonly printFileRepository: PrintFileRepository = new PrintFileRepository(),
    private readonly storageService: StorageService = new StorageService(),
    private readonly auditLogRepository: AuditLogRepository = new AuditLogRepository(),
    private readonly mediaRepository: MediaRepository = new MediaRepository(),
  ) {}

  async upload(
    user: AuthUser,
    orderId: number,
    input: UploadPrintFileInput,
    image: UploadedImage,
  ) {
    try {
      const orderItemId =
        input.orderItemId ??
        (await this.printFileRepository.findFirstItemId(orderId, user.id));
      if (orderItemId === undefined) {
        throw new NotFoundError('Pesanan atau item pesanan tidak ditemukan');
      }
      const { nomorPesanan } = await this.printFileRepository.getUploadContext(
        orderId,
        orderItemId,
        user.id,
        input,
      );
      const key = this.storageService.printKey(nomorPesanan, orderItemId, image.ext);
      const namaAsli =
        image.originalName
          .split(/[\\/]/)
          .pop()
          ?.replace(/[\u0000-\u001f\u007f-\u009f]/g, '')
          .slice(0, 255) || 'file';

      await this.storageService.upload('private', key, image.buffer, image.contentType);
      let file;
      try {
        file = await this.printFileRepository.createForOrder(
          orderId,
          orderItemId,
          user.id,
          {
            jenisLayanan: input.jenisLayanan,
            namaAsli,
            pathFile: key,
            ukuranByte: image.size,
            mimeType: image.contentType,
            ukuranCetak: input.ukuranCetak,
            jenisKertas: input.jenisKertas,
            jumlahCetak: input.jumlahCetak,
          },
        );
      } catch (error) {
        try {
          await this.storageService.remove('private', key);
        } catch (cleanupError) {
          console.error(`Gagal membersihkan file cetak ${key}:`, cleanupError);
        }
        throw error;
      }

      await this.auditLogRepository.log({
        userId: user.id,
        action: 'PRINT_FILE_UPLOAD',
        targetTable: 'PRINT_FILES',
        targetId: file.id,
        metadata: { orderId, orderItemId },
      });

      try {
        await this.mediaRepository.record({
          entitas: 'print_file',
          entitasId: file.id,
          bucket: 'private',
          objectKey: key,
          namaAsli,
          mimeType: image.contentType,
          ukuranByte: image.size,
          utama: true,
        });
      } catch (mediaError) {
        console.error(`Gagal mencatat MEDIA file cetak ${key}:`, mediaError);
      }

      return {
        id: file.id,
        orderItemId: file.orderItemId,
        jenisLayanan: file.jenisLayanan,
        ukuranCetak: file.ukuranCetak,
        jenisKertas: file.jenisKertas,
        jumlahCetak: file.jumlahCetak,
        namaAsli: file.namaAsli,
        ukuranByte: file.ukuranByte,
        mimeType: file.mimeType,
        createdAt: file.createdAt,
      };
    } catch (error) {
      if (error instanceof PrintFileNotFoundError) {
        throw new NotFoundError('Pesanan atau item pesanan tidak ditemukan');
      }
      if (error instanceof PrintFileOrderStateConflictError) {
        throw new AppError(409, 'Pesanan tidak bisa menerima file lagi');
      }
      if (error instanceof PrintFileSizeConflictError) {
        throw new AppError(422, `Ukuran cetak tidak sesuai produk ${error.namaProduk}.`, null, 'ERR-UFT-03');
      }
      if (error instanceof PrintFileCopiesConflictError) {
        throw new AppError(
          409,
          error.sisa > 0
            ? `Jumlah cetak melebihi pesanan. Sisa yang bisa dicetak ${error.sisa} dari ${error.qty} lembar.`
            : `Semua ${error.qty} lembar yang dipesan sudah memiliki berkas.`,
          null,
          'ERR-UFT-05',
        );
      }
      if (error instanceof PrintFileLimitConflictError) {
        throw new AppError(409, 'Maksimal 20 file per item pesanan');
      }
      throw error;
    }
  }

  async getForUser(fileId: number, user: AuthUser) {
    const file = await this.printFileRepository.findById(fileId);
    if (!file || (user.role === 'customer' && file.userId !== user.id)) {
      throw new NotFoundError('File tidak ditemukan');
    }
    return file;
  }

  /**
   * Membuat URL bertanda tangan 300 detik (TSD #31). Setiap akses staf ke file privat
   * dicatat sebagai DATA_EXPORTED pada audit log (TSD 6.2).
   */
  async signedUrlFor(file: { id: number; pathFile: string }, user: AuthUser) {
    if (user.role !== 'customer') {
      await this.auditLogRepository.log({
        userId: user.id,
        action: 'DATA_EXPORTED',
        targetTable: 'PRINT_FILES',
        targetId: file.id,
      });
    }
    return {
      url: await this.storageService.privateSignedUrl(file.pathFile, 300),
      expires_in: 300,
    };
  }
}
