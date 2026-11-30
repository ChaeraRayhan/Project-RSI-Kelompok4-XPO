import type { Request, Response } from 'express';
import { AppError } from '../errors/AppError.ts';
import { getUser } from '../middlewares/auth.ts';
import { getValidated } from '../middlewares/validate.ts';
import { PaymentService } from '../services/paymentService.ts';
import { sendSuccess } from '../utils/response.ts';
import type {
  CreatePaymentInput,
  PaymentListQuery,
  VerifyPaymentInput,
} from '../validators/paymentValidator.ts';

export class PaymentController {
  constructor(private readonly paymentService: PaymentService = new PaymentService()) {}

  upload = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: number }>(res, 'params');
    const input = getValidated<CreatePaymentInput>(res, 'body');
    const image = req.uploadedImage;
    if (!image) {
      throw new AppError(422, 'Metode dan bukti pembayaran wajib diisi.', null, 'ERR-PAY-03');
    }

    const payment = await this.paymentService.upload(getUser(req), id, input, image);
    sendSuccess(res, 201, payment, 'Bukti pembayaran terkirim, menunggu verifikasi.');
  };

  list = async (_req: Request, res: Response): Promise<void> => {
    const result = await this.paymentService.list(
      getValidated<PaymentListQuery>(res, 'query'),
    );
    sendSuccess(res, 200, result.data, 'Daftar pembayaran berhasil diambil', result.meta);
  };

  verify = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: number }>(res, 'params');
    const input = getValidated<VerifyPaymentInput>(res, 'body');
    const payment = await this.paymentService.verify(id, getUser(req).id, input);
    sendSuccess(res, 200, payment, 'Verifikasi pembayaran berhasil');
  };

  /** TSD #35: URL bertanda tangan, bukan isi file. */
  proof = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: number }>(res, 'params');
    const signed = await this.paymentService.signedProofUrl(id, getUser(req));
    sendSuccess(res, 200, signed, 'URL bukti pembayaran berhasil dibuat');
  };
}
