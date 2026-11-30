import { AppError } from './AppError.ts';

/** 401: belum login, token hilang, rusak, atau kedaluwarsa. */
export class UnauthorizedError extends AppError {
  constructor(message = 'Anda harus login untuk mengakses halaman ini', errorCode = 'ERR-AUTH-01') {
    super(401, message, undefined, errorCode);
    this.name = 'UnauthorizedError';
  }
}
