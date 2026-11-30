import { AppError } from './AppError.ts';

export class NotFoundError extends AppError {
  constructor(message = 'Data tidak ditemukan', errorCode = 'ERR-NTF-01') {
    super(404, message, undefined, errorCode);
    this.name = 'NotFoundError';
  }
}
