import { AppError } from '../errors/AppError.ts';
import { NotFoundError } from '../errors/NotFoundError.ts';
import { AuditLogRepository } from '../repositories/auditlogRepository.ts';
import { ResetTokenRepository } from '../repositories/resetTokenRepository.ts';
import {
  UserRepository,
  type UpdateUserProfileInput,
} from '../repositories/userRepository.ts';
import type { AuthUser } from '../utils/jwt.ts';
import { comparePassword, hashPassword } from '../utils/password.ts';
import type {
  UpdateProfileInput,
  UpdateProfilePasswordInput,
} from '../validators/profileValidator.ts';

type ProfileDto = NonNullable<Awaited<ReturnType<UserRepository['findProfileById']>>>;

export class ProfileService {
  constructor(
    private readonly userRepository: UserRepository = new UserRepository(),
    private readonly resetTokenRepository: ResetTokenRepository = new ResetTokenRepository(),
    private readonly auditLogRepository: AuditLogRepository = new AuditLogRepository(),
  ) {}

  async get(user: AuthUser): Promise<ProfileDto> {
    const profile = await this.userRepository.findProfileById(user.id);
    if (!profile) throw new NotFoundError('Profil tidak ditemukan');
    return profile;
  }

  async update(user: AuthUser, input: UpdateProfileInput): Promise<ProfileDto> {
    const current = await this.userRepository.findProfileById(user.id);
    if (!current) throw new NotFoundError('Profil tidak ditemukan');

    // Nomor HP harus unik antar akun aktif (TSD ERR-REG-03), dicek di PELANGGAN dan PEGAWAI.
    if (input.noHp !== current.noHp) {
      const owner = await this.userRepository.findByPhone(input.noHp);
      if (owner && owner.id !== user.id) {
        throw new AppError(409, 'Nomor HP sudah terdaftar', null, 'ERR-REG-03');
      }
    }

    const changes: UpdateUserProfileInput = input;
    const updated = await this.userRepository.updateProfile(user.id, changes);
    if (!updated) throw new NotFoundError('Profil tidak ditemukan');

    await this.auditLogRepository.log({
      userId: user.id,
      action: 'PROFILE_UPDATE',
      // Data orang ada di PELANGGAN (customer) atau PEGAWAI (super admin).
      targetTable: user.role === 'customer' ? 'PELANGGAN' : 'PEGAWAI',
      targetId: user.id,
      metadata: {
        before: {
          nama: current.nama,
          noHp: current.noHp,
          alamat: current.alamat,
        },
        after: {
          nama: updated.nama,
          noHp: updated.noHp,
          alamat: updated.alamat,
        },
      },
    });
    return updated;
  }

  async updatePassword(
    user: AuthUser,
    input: UpdateProfilePasswordInput,
  ): Promise<void> {
    const passwordHash = await this.userRepository.findPasswordHashById(user.id);
    if (!passwordHash) throw new NotFoundError('Profil tidak ditemukan');
    if (!(await comparePassword(input.passwordLama, passwordHash))) {
      throw new AppError(422, 'Password lama salah atau password baru tidak valid.', null, 'ERR-PRF-05');
    }

    await this.userRepository.updatePasswordHash(
      user.id,
      await hashPassword(input.passwordBaru),
    );
    await this.resetTokenRepository.invalidateAllForUser(user.id);
    await this.auditLogRepository.log({
      userId: user.id,
      action: 'PASSWORD_CHANGE',
      targetTable: 'USERS',
      targetId: user.id,
    });
  }
}
