import { AppError } from './AppError.ts';

/** 403: sudah login, tetapi tidak boleh mengakses. */
export class ForbiddenError extends AppError {
  constructor(
    message = 'Anda tidak memiliki izin untuk mengakses halaman ini',
    errorCode = 'ERR-AUTH-02',
  ) {
    super(403, message, undefined, errorCode);
    this.name = 'ForbiddenError';
  }
}
