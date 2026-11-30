import multer from 'multer';
import type { RequestHandler } from 'express';
import { MulterError } from 'multer';
import { AppError } from '../errors/AppError.ts';

export interface UploadedImage {
  buffer: Buffer;
  size: number;
  originalName: string;
  ext: 'jpg' | 'png';
  contentType: 'image/jpeg' | 'image/png';
}

/**
 * Kode error TSD untuk tiap jenis upload.
 * format → 415, size → 413, failed → 503 (penyimpanan Garage gagal).
 */
export interface UploadErrorCodes {
  format: string;
  size: string;
  failed: string;
  formatMessage?: string;
  sizeMessage?: string;
  failedMessage?: string;
}

/** TSD #14, #15, #19, #20: gambar produk dan portofolio. */
export const CATALOG_UPLOAD_CODES: UploadErrorCodes = {
  format: 'ERR-UGP-01',
  size: 'ERR-UGP-02',
  failed: 'ERR-UGP-03',
  formatMessage: 'Format gambar tidak didukung. Gunakan JPG, JPEG, atau PNG.',
  sizeMessage: 'Ukuran gambar terlalu besar. Pilih gambar yang lebih kecil.',
  failedMessage: 'Gambar belum berhasil disimpan. Silakan coba lagi.',
};

/** TSD #27: foto untuk dicetak. */
export const PRINT_UPLOAD_CODES: UploadErrorCodes = {
  format: 'ERR-UFT-01',
  size: 'ERR-UFT-02',
  failed: 'ERR-UFT-04',
  formatMessage: 'Format foto tidak didukung. Gunakan JPG, JPEG, atau PNG.',
  failedMessage: 'Foto belum berhasil diunggah. Silakan coba lagi.',
};

/** TSD #32: bukti pembayaran. */
export const PAYMENT_UPLOAD_CODES: UploadErrorCodes = {
  format: 'ERR-PAY-01',
  size: 'ERR-PAY-02',
  failed: 'ERR-PAY-04',
  failedMessage: 'Pembayaran belum berhasil disimpan. Silakan coba lagi.',
};

export function imageUpload(
  fieldName: string,
  maxMb: number,
  codes: UploadErrorCodes = CATALOG_UPLOAD_CODES,
): RequestHandler {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: maxMb * 1024 * 1024,
      files: 1,
    },
  }).single(fieldName);

  return (req, res, next) => {
    // Dipakai validateImageContent dan errorHandler (503 saat Garage gagal).
    res.locals.uploadCodes = codes;
    res.locals.uploadMaxMb = maxMb;
    upload(req, res, (error: unknown) => {
      if (error instanceof MulterError && error.code === 'LIMIT_FILE_SIZE') {
        next(
          new AppError(
            413,
            codes.sizeMessage ?? `Ukuran file terlalu besar (maksimal ${maxMb} MB).`,
            undefined,
            codes.size,
          ),
        );
        return;
      }
      if (error instanceof MulterError) {
        // Field file salah nama atau lebih dari satu file.
        next(new AppError(422, 'File tidak dapat diunggah. Periksa nama field file.', undefined, 'ERR-VAL-01'));
        return;
      }
      next(error);
    });
  };
}

export const validateImageContent: RequestHandler = (req, res, next) => {
  const file = req.file;
  if (!file) {
    next();
    return;
  }

  const isJpeg =
    file.buffer.length >= 3 &&
    file.buffer[0] === 0xff &&
    file.buffer[1] === 0xd8 &&
    file.buffer[2] === 0xff;
  const isPng =
    file.buffer.length >= 8 &&
    file.buffer
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));

  if (!isJpeg && !isPng) {
    const codes = (res.locals.uploadCodes as UploadErrorCodes | undefined) ?? CATALOG_UPLOAD_CODES;
    next(
      new AppError(
        415,
        codes.formatMessage ?? 'File harus berupa gambar JPG, JPEG, atau PNG.',
        undefined,
        codes.format,
      ),
    );
    return;
  }

  req.uploadedImage = isJpeg
    ? {
        buffer: file.buffer,
        size: file.size,
        originalName: file.originalname,
        ext: 'jpg',
        contentType: 'image/jpeg',
      }
    : {
        buffer: file.buffer,
        size: file.size,
        originalName: file.originalname,
        ext: 'png',
        contentType: 'image/png',
      };
  next();
};