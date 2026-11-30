import type { CookieOptions, Request, Response } from 'express';
import { env } from '../config/env.ts';

/**
 * Token login disimpan di cookie HttpOnly sehingga tidak bisa dibaca JavaScript
 * di browser. Masa berlaku cookie sama dengan masa berlaku JWT (TSD AC-04: 24 jam).
 */
function baseOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: env.cookie.sameSite,
    secure: env.cookie.secure,
    path: '/',
  };
}

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(env.cookie.name, token, {
    ...baseOptions(),
    maxAge: env.jwt.expiresInSeconds * 1000,
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(env.cookie.name, baseOptions());
}

/** Membaca cookie login dari header Cookie tanpa library tambahan. */
export function readAuthCookie(req: Request): string | null {
  const header = req.headers.cookie;
  if (!header) return null;

  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;
    const name = part.slice(0, separator).trim();
    if (name !== env.cookie.name) continue;
    const value = part.slice(separator + 1).trim();
    if (value.length === 0) return null;
    try {
      return decodeURIComponent(value);
    } catch {
      return null;
    }
  }
  return null;
}
