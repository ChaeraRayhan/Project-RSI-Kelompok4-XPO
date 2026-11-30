import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ForbiddenError } from '../errors/ForbiddenError.ts';
import { UnauthorizedError } from '../errors/UnauthorizedError.ts';
import { AuditLogRepository } from '../repositories/auditlogRepository.ts';
import { UserRepository } from '../repositories/userRepository.ts';
import type { UserRole } from '../types/index.ts';
import { verifyToken, type AuthUser } from '../utils/jwt.ts';
import { clearAuthCookie, readAuthCookie } from '../utils/cookie.ts';

const BEARER_PREFIX = 'Bearer ';
const userRepository = new UserRepository();
const auditLogRepository = new AuditLogRepository();

/**
 * Sumber token utama: cookie HttpOnly (dipasang saat login).
 * Header Bearer tetap diterima sebagai cadangan untuk Swagger "Authorize" dan smoke test.
 */
function extractToken(req: Request): string | null {
  const cookieToken = readAuthCookie(req);
  if (cookieToken) return cookieToken;

  const header = req.headers.authorization;
  if (!header || !header.startsWith(BEARER_PREFIX)) return null;
  const token = header.slice(BEARER_PREFIX.length).trim();
  return token.length > 0 ? token : null;
}

async function authenticateRequest(req: Request): Promise<void> {
  const token = extractToken(req);
  if (!token) throw new UnauthorizedError();

  let tokenUser: AuthUser;
  try {
    tokenUser = verifyToken(token);
  } catch {
    throw new UnauthorizedError();
  }

  // AC-10: status akun diperiksa di database pada setiap request terproteksi.
  const user = await userRepository.findById(tokenUser.id);
  if (!user) throw new UnauthorizedError('Anda harus login untuk mengakses halaman ini');
  // AC-11 / ERR-LGN-04: pesan generik, tidak membocorkan alasan pemblokiran.
  if (user.status === 'blokir') {
    throw new ForbiddenError(
      'Login gagal. Periksa kembali data Anda atau hubungi admin',
      'ERR-LGN-04',
    );
  }

  req.user = {
    id: user.id,
    nama: user.nama,
    email: user.email,
    role: user.role,
  };
}

/** Memastikan sesi masih valid di database, lalu mengisi req.user dari data terbaru. */
export const authenticate: RequestHandler = async (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  try {
    await authenticateRequest(req);
    return next();
  } catch (error) {
    return next(error);
  }
};

/** Memeriksa role dan mencatat percobaan akses yang ditolak. */
export function authorize(...roles: UserRole[]): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction) => {
    const user = getUser(req);
    if (roles.includes(user.role)) return next();

    // TSD FSD-2.17 / 6.2: setiap akses ditolak dicatat ke audit log.
    await auditLogRepository.log({
      userId: user.id,
      action: 'AKSES_DITOLAK',
      metadata: { path: `${req.baseUrl}${req.path}`, method: req.method, role: user.role },
    });
    return next(new ForbiddenError('Anda tidak memiliki izin untuk mengakses halaman ini'));
  };
}

/** Mengautentikasi hanya jika header Authorization disertakan. */
export const optionalAuthenticate: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const hasHeader = req.headers.authorization !== undefined;
  // Tanpa cookie login dan tanpa header Authorization = pengunjung publik.
  if (!hasHeader && readAuthCookie(req) === null) return next();

  try {
    await authenticateRequest(req);
    return next();
  } catch (error) {
    // Browser mengirim cookie otomatis. Cookie kedaluwarsa/tidak valid atau milik akun yang
    // diblokir tidak boleh membuat endpoint publik gagal: hapus cookie, lanjut sebagai publik.
    if (!hasHeader && (error instanceof UnauthorizedError || error instanceof ForbiddenError)) {
      clearAuthCookie(res);
      req.user = undefined;
      return next();
    }
    return next(error);
  }
};

/** Pembaca req.user yang aman: melempar 401 kalau authenticate belum terpasang. */
export function getUser(req: Request): AuthUser {
  if (!req.user) {
    throw new UnauthorizedError('Endpoint ini harus dipakai setelah middleware authenticate');
  }
  return req.user;
}
