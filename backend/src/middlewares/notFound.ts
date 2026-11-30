import type { Request, Response } from 'express';
import { sendError } from '../utils/response.ts';

export function notFoundHandler(_req: Request, res: Response) {
  sendError(res, 404, 'Route tidak ditemukan', null, 'ERR-NTF-01');
}
