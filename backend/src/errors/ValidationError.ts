import { AppError } from './AppError.ts';

export interface ValidationIssue {
  field: string;
  message: string;
}

/**
 * TSD: validasi input gagal memakai HTTP 422. Kode default ERR-VAL-01;
 * setiap endpoint dapat memakai kode TSD-nya sendiri (mis. ERR-REG-01, ERR-PAY-03).
 */
export class ValidationError extends AppError {
  constructor(
    public readonly issues: ValidationIssue[],
    errorCode = 'ERR-VAL-01',
    message = 'Input tidak valid',
  ) {
    super(422, message, issues, errorCode);
    this.name = 'ValidationError';
  }
}
