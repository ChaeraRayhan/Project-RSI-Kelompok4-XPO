import type { ErrorRequestHandler } from 'express';
import { MulterError } from 'multer';
import { AppError } from '../errors/AppError.ts';
import type { UploadErrorCodes } from './upload.ts';
import { sendError } from '../utils/response.ts';

// Kode error SQL Server bisa terbungkus di `cause` (dibungkus Drizzle).
function getSqlErrorNumber(error: unknown): number | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 5; depth += 1) {
    if (typeof current !== 'object' || current === null) return undefined;
    const code = (current as { number?: unknown }).number;
    if (typeof code === 'number') return code;
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}

/** Kode error default per HTTP status, bila layanan tidak menentukan kode spesifik. */
const DEFAULT_CODES: Record<number, string> = {
  400: 'ERR-VAL-01',
  401: 'ERR-AUTH-01',
  403: 'ERR-AUTH-02',
  404: 'ERR-NTF-01',
  409: 'ERR-CNF-01',
  413: 'ERR-UGP-02',
  415: 'ERR-UGP-01',
  422: 'ERR-VAL-01',
  429: 'ERR-RATE-01',
  503: 'ERR-SYS-01',
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  const uploadCodes = res.locals.uploadCodes as UploadErrorCodes | undefined;
  if (error instanceof MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      const limitMb = (error as MulterError & { uploadLimitMb?: number }).uploadLimitMb ?? 0;
      const formattedLimit = Number.isInteger(limitMb)
        ? String(limitMb)
        : String(Number(limitMb.toFixed(2)));
      error = new AppError(413, `Ukuran file melebihi batas ${formattedLimit} MB`, undefined, 'ERR-UGP-02');
    } else {
      error = new AppError(400, 'File tidak dapat diunggah', undefined, 'ERR-UGP-03');
    }
  }

  // 1) Body JSON rusak.
  const bodyError = error as SyntaxError & { status?: number; type?: string };
  if (
    error instanceof SyntaxError &&
    bodyError.status === 400 &&
    bodyError.type === 'entity.parse.failed'
  ) {
    sendError(res, 400, 'JSON pada body tidak valid', null, 'ERR-VAL-01');
    return;
  }

  // 2a) Penyimpanan Garage gagal pada endpoint upload: pakai kode TSD endpoint itu
  //     (ERR-UGP-03, ERR-UFT-04, ERR-PAY-04).
  if (error instanceof AppError && error.statusCode === 503 && !error.errorCode && uploadCodes) {
    sendError(
      res,
      503,
      uploadCodes.failedMessage ?? error.message,
      null,
      uploadCodes.failed,
    );
    return;
  }

  // 2) Error aplikasi yang disengaja (semua turunan AppError).
  if (error instanceof AppError) {
    sendError(
      res,
      error.statusCode,
      error.message,
      error.details ?? null,
      error.errorCode ?? DEFAULT_CODES[error.statusCode] ?? 'ERR-SYS-01',
    );
    return;
  }

  // 3) Konflik constraint database: 2627/2601 = unique, 547 = foreign key.
  const sqlNumber = getSqlErrorNumber(error);
  if (sqlNumber === 2627 || sqlNumber === 2601 || sqlNumber === 547) {
    sendError(res, 409, 'Data bentrok dengan data yang sudah ada', null, 'ERR-CNF-01');
    return;
  }

  // 4) Error tak terduga: detail hanya ke log sistem, tidak ke client (AC-11).
  console.error('Unhandled error:', error);
  sendError(res, 500, 'Terjadi kesalahan pada server', null, 'ERR-SYS-01');
};
