import type { NextFunction, Request, Response } from 'express';
import { ForbiddenError } from '../errors/ForbiddenError.ts';
import {
  isWithinOperatingHours,
  OUTSIDE_OPERATING_HOURS_CODE,
  OUTSIDE_OPERATING_HOURS_MESSAGE,
} from '../utils/operatingHours.ts';

/**
 * Tolak pembuatan pesanan oleh customer di luar jam operasional (Senin–Sabtu 09.00–18.00 WIB).
 * Dipasang setelah authenticate, sehingga req.user sudah terisi.
 * Super admin tidak dibatasi.
 */
export function requireOperatingHoursForCustomer(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (req.user?.role === 'customer' && !isWithinOperatingHours()) {
    next(new ForbiddenError(OUTSIDE_OPERATING_HOURS_MESSAGE, OUTSIDE_OPERATING_HOURS_CODE));
    return;
  }
  next();
}
