import type { Response } from 'express';

/** Metadata pagination sesuai TSD 7.2. */
export interface PaginationMeta {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
}

/** Envelope standar AC-03: { status, data, message, errors }. */
export interface ApiEnvelope<T> {
  status: 'success' | 'error';
  data: T | null;
  message: string;
  errors: unknown;
  meta?: PaginationMeta;
  error_code?: string;
}

export function buildMeta(page: number, perPage: number, total: number): PaginationMeta {
  return {
    current_page: page,
    per_page: perPage,
    total,
    last_page: Math.max(1, Math.ceil(total / perPage)),
  };
}

export function sendSuccess<T>(
  res: Response,
  statusCode: number,
  data: T,
  message = '',
  meta?: PaginationMeta,
): void {
  const body: ApiEnvelope<T> = { status: 'success', data, message, errors: null };
  if (meta) body.meta = meta;
  res.status(statusCode).json(body);
}

/** Envelope error TSD: { status, data, message, errors, error_code }. */
export function sendError(
  res: Response,
  statusCode: number,
  message: string,
  errors: unknown = null,
  errorCode: string = 'ERR-SYS-01',
): void {
  res.status(statusCode).json({
    status: 'error',
    data: null,
    message,
    errors,
    error_code: errorCode,
  });
}
