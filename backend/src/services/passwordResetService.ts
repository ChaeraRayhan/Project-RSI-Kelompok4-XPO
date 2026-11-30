import crypto from 'node:crypto';
import { UserRepository } from '../repositories/userRepository.ts';
import { ResetTokenRepository } from '../repositories/resetTokenRepository.ts';
import { AuditLogRepository } from '../repositories/auditlogRepository.ts';
import { MailService } from './mailService.ts';
import { hashPassword } from '../utils/password.ts';
import { AppError } from '../errors/AppError.ts';
import { env } from '../config/env.ts';
import type { ForgotPasswordInput, ResetPasswordInput } from '../validators/passwordResetValidator.ts';

const sha256 = (value: string): string => crypto.createHash('sha256').update(value).digest('hex');

export class PasswordResetService {
  private userRepository: UserRepository;
  private resetTokenRepository: ResetTokenRepository;
  private auditLogRepository: AuditLogRepository;
  private mailService: MailService;

  constructor(
    userRepository: UserRepository = new UserRepository(),
    resetTokenRepository: ResetTokenRepository = new ResetTokenRepository(),
    auditLogRepository: AuditLogRepository = new AuditLogRepository(),
    mailService: MailService = new MailService(),
  ) {
    this.userRepository = userRepository;
    this.resetTokenRepository = resetTokenRepository;
    this.auditLogRepository = auditLogRepository;
    this.mailService = mailService;
  }

  // Sengaja tidak memberi tahu pemanggil apakah email terdaftar atau tidak,
  // supaya endpoint ini tidak bisa dipakai menebak email yang terdaftar.
  async requestReset(input: ForgotPasswordInput): Promise<void> {
    const user = await this.userRepository.findByEmail(input.email);
    await this.auditLogRepository.log({
      userId: user?.id ?? null,
      action: 'FORGOT_PASSWORD_REQUEST',
      targetTable: 'USERS',
      ...(user ? { targetId: user.id } : {}),
    });
    if (!user || user.status === 'blokir') return;

    const ttlMinutes = env.resetTokenTtlMinutes;

    // Satu token aktif per user: yang lama dimatikan.
    await this.resetTokenRepository.invalidateAllForUser(user.id);

    const token = crypto.randomBytes(32).toString('hex'); // 64 karakter hex, hanya ada di email
    const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);
    await this.resetTokenRepository.create(user.id, sha256(token), expiresAt);

    const link = `${env.frontendUrl}/reset-password?token=${token}`;

    try {
      await this.mailService.sendResetPassword(user.email, user.nama, link, ttlMinutes);
    } catch (error) {
      // Gagal kirim email tidak boleh membocorkan bahwa akun ini ada.
      console.error('[mail] gagal mengirim email reset:', error);
    }
  }

  async resetPassword(input: ResetPasswordInput): Promise<void> {
    const row = await this.resetTokenRepository.findByHash(sha256(input.token));

    // Kedaluwarsa dibandingkan di JS (bukan di SQL) supaya tidak terganggu
    // perbedaan zona waktu antara SYSDATETIME() dan UTC.
    if (!row || row.used || new Date(row.expiresAt).getTime() < Date.now()) {
      throw new AppError(422, 'Token tidak valid atau kedaluwarsa', null, 'ERR-RST-02');
    }

    // Akun yang diblokir atau dihapus setelah token dibuat tidak boleh mengganti password.
    const owner = await this.userRepository.findById(row.userId);
    if (!owner || owner.status !== 'aktif') {
      throw new AppError(422, 'Token tidak valid atau kedaluwarsa', null, 'ERR-RST-02');
    }

    const passwordHash = await hashPassword(input.password);
    await this.userRepository.updatePasswordHash(row.userId, passwordHash);

    // Matikan token ini dan semua token lain milik user itu.
    await this.resetTokenRepository.invalidateAllForUser(row.userId);

    await this.auditLogRepository.log({
      userId: row.userId,
      action: 'RESET_PASSWORD',
      targetTable: 'USERS',
      targetId: row.userId,
    });
  }
}