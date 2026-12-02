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
import type { AuthUserDto, LoginResponseDto } from '../dtos/authDto.ts';

type UserRow = NonNullable<Awaited<ReturnType<UserRepository['findByEmail']>>>;

/** TSD ERR-LGN-03 / ERR-LGN-04: pesan generik yang sama untuk semua kegagalan login (AC-11). */
// Hash pengganti: dipakai saat email tidak terdaftar supaya waktu respons login sama
// (bcrypt tetap dijalankan), sehingga email terdaftar tidak bisa ditebak dari waktu.
const DUMMY_PASSWORD_HASH = '$2b$12$BlPT1wWIRVzTm0aOUmcEZeSQ3cnE.MmD3S.9LGbc6kKkhjzlsUBIK';

const LOGIN_FAILED_MESSAGE = 'Login gagal. Periksa kembali data Anda atau hubungi admin';

/** Pembekuan login: 3 kali sandi salah berturut-turut -> akun dibekukan 5 menit (ERR-LGN-05). */
const MAX_GAGAL_LOGIN = 3;
const MENIT_BEKU = 5;

function loginLockedError(sisaDetik: number) {
  const menit = Math.max(1, Math.ceil(sisaDetik / 60));
  return new AppError(
    429,
    `${LOGIN_FAILED_MESSAGE}. Akun Anda dibekukan sementara. Silakan coba lagi setelah ${menit} menit.`,
    [{ field: 'sisa_detik', message: String(sisaDetik) }],
    'ERR-LGN-05',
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
      throw new UnauthorizedError(LOGIN_FAILED_MESSAGE, 'ERR-LGN-03');
    }

    // Akun sedang dibekukan: tolak tanpa memeriksa sandi (sandi benar pun ditolak).
    const lockState = await this.auditLogRepository.getLoginLock(row.id, MENIT_BEKU);
    if (lockState.sisaDetik > 0) {
      await this.auditLogRepository.log({
        userId: row.id,
        action: 'LOGIN_FAILED',
        targetTable: 'USERS',
        targetId: row.id,
        metadata: { email: input.email, ip, alasan: 'akun_dibekukan' },
      });
      throw loginLockedError(lockState.sisaDetik);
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
      const { gagalBeruntun } = await this.auditLogRepository.getLoginLock(row.id, MENIT_BEKU);
      if (gagalBeruntun >= MAX_GAGAL_LOGIN) {
        await this.auditLogRepository.log({
          userId: row.id,
          action: 'LOGIN_LOCKED',
          targetTable: 'USERS',
          targetId: row.id,
          metadata: { email: input.email, ip, gagal: gagalBeruntun, menit: MENIT_BEKU },
        });
        throw loginLockedError(MENIT_BEKU * 60);
      }
      throw new UnauthorizedError(LOGIN_FAILED_MESSAGE, 'ERR-LGN-03');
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
      throw new ForbiddenError(LOGIN_FAILED_MESSAGE, 'ERR-LGN-04');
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

