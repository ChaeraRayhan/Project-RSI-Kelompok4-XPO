import { PhoneTakenError, UserRepository } from '../repositories/userRepository.ts';
import { AuditLogRepository } from '../repositories/auditlogRepository.ts';
import { hashPassword, comparePassword } from '../utils/password.ts';
import { signToken } from '../utils/jwt.ts';
import { env } from '../config/env.ts';
import { AppError } from '../errors/AppError.ts';
import { NotFoundError } from '../errors/NotFoundError.ts';
import { UnauthorizedError } from '../errors/UnauthorizedError.ts';
import { ForbiddenError } from '../errors/ForbiddenError.ts';
import type { LoginInput, RegisterInput } from '../validators/authValidator.ts';
import { loginLockSeconds, recordLoginFailure } from '../utils/loginThrottle.ts';
import type { AuthUserDto, LoginResponseDto } from '../dtos/authDto.ts';

type UserRow = NonNullable<Awaited<ReturnType<UserRepository['findByEmail']>>>;

/** TSD ERR-LGN-03 / ERR-LGN-04: pesan generik yang sama untuk semua kegagalan login (AC-11). */
// Hash pengganti: dipakai saat email tidak terdaftar supaya waktu respons login sama
// (bcrypt tetap dijalankan), sehingga email terdaftar tidak bisa ditebak dari waktu.
const DUMMY_PASSWORD_HASH = '$2b$12$BlPT1wWIRVzTm0aOUmcEZeSQ3cnE.MmD3S.9LGbc6kKkhjzlsUBIK';

const LOGIN_FAILED_MESSAGE = 'Login gagal. Periksa kembali data Anda atau hubungi admin';

/** 429 ERR-RATE-01: IP ini sudah 3 kali gagal login (akun mana pun); sisa waktu dikirim di detail "sisa_detik". */
function tooManyAttemptsError(sisaDetik: number) {
  const menit = Math.max(1, Math.ceil(sisaDetik / 60));
  return new AppError(
    429,
    `Terlalu banyak percobaan masuk. Demi keamanan akun, tunggu sekitar ${menit} menit lalu coba lagi.`,
    [{ field: 'sisa_detik', message: String(sisaDetik) }],
    'ERR-RATE-01',
  );
}

export class AuthService {
  private userRepository: UserRepository;
  private auditLogRepository: AuditLogRepository;

  constructor(
    userRepository: UserRepository = new UserRepository(),
    auditLogRepository: AuditLogRepository = new AuditLogRepository(),
  ) {
    this.userRepository = userRepository;
    this.auditLogRepository = auditLogRepository;
  }

  // passwordHash sengaja tidak ikut: itulah gunanya DTO.
  private toDto(row: Pick<UserRow, 'id' | 'nama' | 'email' | 'role'>): AuthUserDto {
    return { id: row.id, nama: row.nama, email: row.email, role: row.role };
  }

  async register(input: RegisterInput): Promise<AuthUserDto & { status: 'aktif' }> {
    // ERR-REG-03: email ATAU nomor HP sudah terdaftar.
    const [byEmail, byPhone] = await Promise.all([
      this.userRepository.findByEmail(input.email),
      this.userRepository.findByPhone(input.noHp),
    ]);
    if (byEmail || byPhone) {
      throw new AppError(409, 'Email atau nomor HP sudah terdaftar', null, 'ERR-REG-03');
    }

    const passwordHash = await hashPassword(input.password);

    // Role dan status tidak dikirim: database mengisi 'customer' dan 'aktif'.
    let row;
    try {
      // USERS (akun) + PELANGGAN (data orang) dibuat dalam satu transaksi.
      row = await this.userRepository.create({
        nama: input.nama,
        email: input.email,
        noHp: input.noHp,
        alamat: input.alamat,
        passwordHash,
      });
    } catch (error) {
      if (error instanceof PhoneTakenError) {
        throw new AppError(409, 'Email atau nomor HP sudah terdaftar', null, 'ERR-REG-03');
      }
      throw error;
    }
    if (!row) throw new AppError(503, 'Registrasi belum berhasil. Silakan coba lagi.', null, 'ERR-REG-04');

    await this.auditLogRepository.log({
      userId: row.id,
      action: 'USER_CREATED',
      targetTable: 'USERS',
      targetId: row.id,
      metadata: { sumber: 'registrasi_mandiri' },
    });

    return { ...this.toDto(row), status: 'aktif' };
  }

  async login(input: LoginInput, ip: string): Promise<LoginResponseDto> {
    // IP sedang ditahan (sudah 3x gagal): tolak sebelum memeriksa email dan sandi.
    const sisaDetik = loginLockSeconds(ip);
    if (sisaDetik > 0) {
      await this.auditLogRepository.log({
        action: 'RATE_LIMITED',
        targetTable: 'USERS',
        metadata: { path: '/api/v1/auth/login', ip, email: input.email, sisaDetik },
      });
      throw tooManyAttemptsError(sisaDetik);
    }

    const row = await this.userRepository.findByEmail(input.email);

    // Pesan sama untuk "email tidak ada", "password salah", dan "akun diblokir",
    // supaya endpoint ini tidak bisa dipakai menebak email atau status akun.
    if (!row) {
      await comparePassword(input.password, DUMMY_PASSWORD_HASH);
      await this.auditLogRepository.log({
        action: 'LOGIN_FAILED',
        targetTable: 'USERS',
        metadata: { email: input.email, ip, alasan: 'email_tidak_terdaftar' },
      });
      throw await this.failLogin(ip, input.email, new UnauthorizedError(LOGIN_FAILED_MESSAGE, 'ERR-LGN-03'));
    }

    const passwordValid = await comparePassword(input.password, row.passwordHash);
    if (!passwordValid) {
      await this.auditLogRepository.log({
        userId: row.id,
        action: 'LOGIN_FAILED',
        targetTable: 'USERS',
        targetId: row.id,
        metadata: { email: input.email, ip, alasan: 'password_salah' },
      });
      throw await this.failLogin(ip, input.email, new UnauthorizedError(LOGIN_FAILED_MESSAGE, 'ERR-LGN-03'));
    }

    // Status dicek setelah password benar; pesannya tetap generik (ERR-LGN-04).
    if (row.status === 'blokir') {
      await this.auditLogRepository.log({
        userId: row.id,
        action: 'LOGIN_FAILED',
        targetTable: 'USERS',
        targetId: row.id,
        metadata: { email: input.email, ip, alasan: 'akun_diblokir' },
      });
      throw await this.failLogin(ip, input.email, new ForbiddenError(LOGIN_FAILED_MESSAGE, 'ERR-LGN-04'));
    }

    const user: AuthUserDto = this.toDto(row);
    await this.auditLogRepository.log({
      userId: row.id,
      action: 'LOGIN_SUCCESS',
      targetTable: 'USERS',
      targetId: row.id,
      metadata: { ip },
    });
    return {
      token: signToken(user),
      expires_in: env.jwt.expiresInSeconds,
      user,
    };
  }

  /**
   * Catat satu login gagal untuk IP ini. Kegagalan ke-3 dalam 5 menit mengubah jawabannya
   * menjadi 429 ERR-RATE-01 (IP ditahan 5 menit); sebelum itu error aslinya yang dikembalikan.
   */
  private async failLogin(ip: string, email: string, error: Error): Promise<Error> {
    const lockedFor = recordLoginFailure(ip);
    if (lockedFor === 0) return error;
    await this.auditLogRepository.log({
      action: 'RATE_LIMITED',
      targetTable: 'USERS',
      metadata: { path: '/api/v1/auth/login', ip, email, alasan: 'gagal_3x', menit: lockedFor / 60 },
    });
    return tooManyAttemptsError(lockedFor);
  }

  /** TSD #5 GET /auth/me: data akun dari database; status diperiksa lagi (AC-10). */
  async me(userId: number) {
    const row = await this.userRepository.findMeById(userId);
    if (!row) throw new NotFoundError('Data tidak ditemukan');
    if (row.status === 'blokir') {
      throw new ForbiddenError(LOGIN_FAILED_MESSAGE, 'ERR-LGN-04');
    }
    return {
      id: row.id,
      nama: row.nama,
      email: row.email,
      noHp: row.noHp,
      alamat: row.alamat,
      role: row.role,
      status: row.status,
    };
  }

  // JWT bersifat stateless: token tidak dicabut di server, hanya dicatat di audit log.
  // Frontend yang menghapus token dari penyimpanannya.
  async logout(userId: number): Promise<void> {
    await this.auditLogRepository.log({
      userId,
      action: 'LOGOUT',
      targetTable: 'USERS',
      targetId: userId,
    });
  }
}

