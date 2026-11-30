import { AppError } from '../errors/AppError.ts';
import { NotFoundError } from '../errors/NotFoundError.ts';
import { AuditLogRepository } from '../repositories/auditlogRepository.ts';
import { MediaRepository } from '../repositories/mediaRepository.ts';
import {
  PaymentNotFoundError,
  PaymentOrderStateConflictError,
  PaymentPendingConflictError,
  PaymentRepository,
  PaymentStateConflictError,
} from '../repositories/paymentRepository.ts';
import type { UploadedImage } from '../middlewares/upload.ts';
import type { AuthUser } from '../utils/jwt.ts';
import type {
  CreatePaymentInput,
  PaymentListQuery,
  VerifyPaymentInput,
} from '../validators/paymentValidator.ts';
import { StorageService } from './storageService.ts';
import { buildMeta } from '../utils/response.ts';

export class PaymentService {
  constructor(
    private readonly paymentRepository: PaymentRepository = new PaymentRepository(),
    private readonly storageService: StorageService = new StorageService(),
    private readonly auditLogRepository: AuditLogRepository = new AuditLogRepository(),
    private readonly mediaRepository: MediaRepository = new MediaRepository(),
  ) {}

  async upload(
    user: AuthUser,
    orderId: number,
    input: CreatePaymentInput,
    image: UploadedImage,
  ) {
    try {
      const order = await this.paymentRepository.getUploadContext(orderId, user.id);
      // TSD #32: jumlah_bayar harus sama dengan total pesanan bila dikirim.
      if (
        input.jumlahBayar !== undefined &&
        Math.abs(input.jumlahBayar - Number(order.totalHarga)) > 0.001
      ) {
        throw new AppError(422, 'Jumlah pembayaran tidak sesuai dengan total pesanan', null, 'ERR-PAY-06');
      }
      const key = this.storageService.paymentKey(order.nomorPesanan, image.ext);
      await this.storageService.upload('private', key, image.buffer, image.contentType);

      let payment;
      let replacedKey: string | null = null;
      try {
        ({ payment, replacedKey } = await this.paymentRepository.createForOrder(
          orderId,
          user.id,
          input.metode,
          key,
        ));
      } catch (error) {
        try {
          await this.storageService.remove('private', key);
        } catch (cleanupError) {
          console.error(`Gagal membersihkan bukti pembayaran ${key}:`, cleanupError);
        }
        throw error;
      }

      if (replacedKey && replacedKey !== key) {
        try {
          await this.storageService.remove('private', replacedKey);
        } catch (cleanupError) {
          console.error(`Gagal menghapus bukti pembayaran lama ${replacedKey}:`, cleanupError);
        }
      }

      await this.auditLogRepository.log({
        userId: user.id,
        action: replacedKey ? 'PAYMENT_REUPLOAD' : 'PAYMENT_UPLOAD',
        targetTable: 'PAYMENTS',
        targetId: payment.id,
        metadata: { orderId },
      });

      try {
        await this.mediaRepository.record({
          entitas: 'pembayaran',
          entitasId: payment.id,
          bucket: 'private',
          objectKey: key,
          namaAsli: image.originalName,
          mimeType: image.contentType,
          ukuranByte: image.size,
          utama: true,
        });
      } catch (mediaError) {
        console.error(`Gagal mencatat MEDIA pembayaran ${key}:`, mediaError);
      }

      return {
        id: payment.id,
        orderId: payment.orderId,
        metode: payment.metode,
        jumlah: Number(payment.jumlah),
        status: payment.status,
        createdAt: payment.createdAt,
      };
    } catch (error) {
      if (error instanceof PaymentNotFoundError) {
        throw new NotFoundError('Pesanan tidak ditemukan');
      }
      if (error instanceof PaymentPendingConflictError) {
        throw new AppError(409, 'Bukti pembayaran sedang diproses. Silakan coba lagi.', null, 'ERR-PAY-05');
      }
      if (error instanceof PaymentOrderStateConflictError) {
        throw new AppError(409, 'Pesanan tidak dalam status menunggu pembayaran.', null, 'ERR-PAY-05');
      }
      throw error;
    }
  }

  async list(query: PaymentListQuery) {
    const result = await this.paymentRepository.findMany(query);
    return {
      data: result.rows.map((payment) => ({
        ...payment,
        jumlah: Number(payment.jumlah),
      })),
      meta: buildMeta(query.page, query.limit, result.total),
    };
  }

  async verify(paymentId: number, adminId: number, input: VerifyPaymentInput) {
    try {
      const payment = await this.paymentRepository.verify(
        paymentId,
        adminId,
        input,
        (transaction, orderId) =>
          this.auditLogRepository.log(
            {
              userId: adminId,
              action: input.status === 'terverifikasi' ? 'PAYMENT_VERIFY' : 'PAYMENT_REJECT',
              targetTable: 'PAYMENTS',
              targetId: paymentId,
              metadata: { orderId, status: input.status },
            },
            transaction,
          ),
      );
      return {
        id: payment.id,
        orderId: payment.orderId,
        metode: payment.metode,
        jumlah: Number(payment.jumlah),
        status: payment.status,
        catatan: payment.catatan,
        createdAt: payment.createdAt,
        verifiedBy: payment.verifiedBy,
        verifiedAt: payment.verifiedAt,
      };
    } catch (error) {
      if (error instanceof PaymentNotFoundError) {
        throw new NotFoundError('Pembayaran tidak ditemukan');
      }
      if (error instanceof PaymentStateConflictError) {
        // TSD ERR-VER-03: pembayaran sudah diproses / pesanan tidak lagi menunggu.
        const message =
          error.message === 'Pembayaran tidak lagi menunggu verifikasi'
            ? 'Pembayaran sudah diverifikasi.'
            : error.message;
        throw new AppError(409, message, null, 'ERR-VER-03');
      }
      throw error;
    }
  }

  async getProof(paymentId: number, user: AuthUser) {
    const payment = await this.paymentRepository.findProof(paymentId);
    if (!payment || (user.role === 'customer' && payment.userId !== user.id)) {
      throw new NotFoundError('Bukti pembayaran tidak ditemukan');
    }
    return payment;
  }

  /** TSD #35: URL bertanda tangan 300 detik untuk bukti pembayaran. */
  async signedProofUrl(paymentId: number, user: AuthUser) {
    const payment = await this.getProof(paymentId, user);
    if (user.role !== 'customer') {
      await this.auditLogRepository.log({
        userId: user.id,
        action: 'DATA_EXPORTED',
        targetTable: 'PAYMENTS',
        targetId: paymentId,
      });
    }
    return {
      url: await this.storageService.privateSignedUrl(payment.buktiPath, 300),
      expires_in: 300,
    };
  }
}