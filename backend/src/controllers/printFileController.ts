import type { Request, Response } from 'express';
import { AppError } from '../errors/AppError.ts';
import { getUser } from '../middlewares/auth.ts';
import { getValidated } from '../middlewares/validate.ts';
import { PrintFileService } from '../services/printFileService.ts';
import { sendSuccess } from '../utils/response.ts';
import type { UploadPrintFileInput } from '../validators/printFileValidator.ts';

export class PrintFileController {
  constructor(private readonly printFileService: PrintFileService = new PrintFileService()) {}

  upload = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: number }>(res, 'params');
    const input = getValidated<UploadPrintFileInput>(res, 'body');
    const image = req.uploadedImage;
    if (!image) {
      throw new AppError(422, 'Lengkapi jenis layanan dan spesifikasi cetak.', null, 'ERR-UFT-03');
    }

    const file = await this.printFileService.upload(getUser(req), id, input, image);
    sendSuccess(res, 201, file, 'Foto berhasil diunggah');
  };

  /** TSD #31: mengembalikan URL bertanda tangan (expires_in 300), bukan isi file. */
  get = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: number }>(res, 'params');
    const user = getUser(req);
    const file = await this.printFileService.getForUser(id, user);
    const extension = file.pathFile.split('.').pop()?.toLowerCase();
    if (extension !== 'jpg' && extension !== 'jpeg' && extension !== 'png') {
      throw new AppError(404, 'File tidak ditemukan', null, 'ERR-NTF-01');
    }

    const signed = await this.printFileService.signedUrlFor(file, user);
    sendSuccess(res, 200, signed, 'URL file berhasil dibuat');
  };
}
