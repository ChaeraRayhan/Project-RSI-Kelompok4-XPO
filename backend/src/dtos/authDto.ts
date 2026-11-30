import type { UserRole } from '../types/index.ts';

/** Aman dikirim ke client: tidak memuat passwordHash. */
export interface AuthUserDto {
  id: number;
  nama: string;
  email: string;
  role: UserRole;
}

/** TSD #3: data login berisi token, expires_in (detik), dan user. */
export interface LoginResponseDto {
  token: string;
  expires_in: number;
  user: AuthUserDto;
}