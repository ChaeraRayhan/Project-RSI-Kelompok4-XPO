import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.ts';
import type { UserRole } from '../types/index.ts';

/** Bentuk req.user setelah token diverifikasi. */
export interface AuthUser {
  id: number;
  nama: string;
  email: string;
  role: UserRole;
}

/** Jangan pernah menaruh password di payload: payload hanya di-encode, bukan dienkripsi. */
export function signToken(user: AuthUser): string {
  return jwt.sign(
    { sub: String(user.id), nama: user.nama, email: user.email, role: user.role },
    env.jwt.secret,
    { algorithm: 'HS256', expiresIn: env.jwt.expiresIn as SignOptions['expiresIn'] },
  );
}

/** Melempar error kalau signature salah atau token kedaluwarsa. */
export function verifyToken(token: string): AuthUser {
  const payload = jwt.verify(token, env.jwt.secret, { algorithms: ['HS256'] });

  if (typeof payload === 'string') {
    throw new jwt.JsonWebTokenError('Payload token bukan objek JSON');
  }

  const id = Number(payload.sub);
  const { nama, email, role } = payload as {
    nama?: string;
    email?: string;
    role?: UserRole;
  };

  if (!Number.isInteger(id) || !nama || !email || !role) {
    throw new jwt.JsonWebTokenError('Payload token tidak lengkap');
  }

  return { id, nama, email, role };
}