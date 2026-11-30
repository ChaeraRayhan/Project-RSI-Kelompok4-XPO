import { AppError } from '../errors/AppError.ts';
import { ForbiddenError } from '../errors/ForbiddenError.ts';
import { NotFoundError } from '../errors/NotFoundError.ts';
import { AuditLogRepository } from '../repositories/auditlogRepository.ts';
import {
  AdminCustomerProfileError,
  AdminUserConflictError,
  AdminUserNotFoundError,
  PhoneTakenError,
  UserRepository,
} from '../repositories/userRepository.ts';
import { ResetTokenRepository } from '../repositories/resetTokenRepository.ts';
import { comparePassword, hashPassword } from '../utils/password.ts';
import { buildMeta } from '../utils/response.ts';
import { toAdminUserDto } from '../dtos/adminDto.ts';
import type {
  AdminCreateUserInput,
  AdminDeleteUserInput,
  AdminLogsQuery,
  AdminUpdateUserInput,
  AdminUpdateUserStatusInput,
  AdminUserListQuery,
} from '../validators/adminValidator.ts';

/** Ringkasan dashboard sesuai TSD endpoint #49 (bagian sistem) dan statistik operasional. */
const ORDER_STATUSES = [
  'menunggu_pembayaran',
  'diterima',
  'dikemas',
  'dikirim',
  'siap_diambil',
  'selesai',
  'dibatalkan',
] as const;

const processStartedAt = Date.now();

function mapRepositoryError(error: unknown): never {
  if (error instanceof AdminUserNotFoundError) {
    throw new NotFoundError('Data tidak ditemukan', 'ERR-NTF-01');
  }
  if (error instanceof AdminCustomerProfileError) {
    throw new ForbiddenError(error.message);
  }
  if (error instanceof AdminUserConflictError) {
    throw new AppError(409, error.message, null, error.errorCode);
  }
  if (error instanceof PhoneTakenError) {
    throw new AppError(409, 'Email atau nomor HP sudah terdaftar', null, 'ERR-CNF-01');
  }
  throw error;
}

export class AdminService {
  constructor(
    private readonly userRepository: UserRepository = new UserRepository(),
    private readonly auditLogRepository: AuditLogRepository = new AuditLogRepository(),
    private readonly resetTokenRepository: ResetTokenRepository = new ResetTokenRepository(),
  ) {}

  /** Verifikasi identitas Super Admin untuk aksi sensitif (TSD #45, ERR-ADM-01). */
  private async verifySuperAdmin(actorId: number, email: string, password: string): Promise<void> {
    const actor = await this.userRepository.findById(actorId);
    if (!actor) throw new ForbiddenError('Verifikasi gagal.', 'ERR-ADM-01');
    const emailCocok = actor.email.toLowerCase() === email.toLowerCase();
    const passwordCocok = await comparePassword(password, actor.passwordHash);
    if (!emailCocok || !passwordCocok) {
      await this.auditLogRepository.log({
        userId: actorId,
        action: 'AKSES_DITOLAK',
        targetTable: 'USERS',
        metadata: { alasan: 'verifikasi_gagal' },
      });
      throw new ForbiddenError('Verifikasi gagal.', 'ERR-ADM-01');
    }
  }

  async listUsers(query: AdminUserListQuery) {
    const result = await this.userRepository.findAdminUsers(query);
    return {
      data: result.rows.map(toAdminUserDto),
      meta: buildMeta(query.page, query.limit, result.total),
    };
  }

  async createUser(actorId: number, input: AdminCreateUserInput) {
    try {
      const user = await this.userRepository.createAdmin({
        ...input,
        passwordHash: await hashPassword(input.password),
      });
      await this.auditLogRepository.log({
        userId: actorId,
        action: 'USER_CREATED',
        targetTable: 'USERS',
        targetId: user.id,
        metadata: { email: user.email, role: user.role },
      });
      return toAdminUserDto(user);
    } catch (error) {
      mapRepositoryError(error);
    }
  }

  async updateUser(actorId: number, id: number, input: AdminUpdateUserInput) {
    await this.verifySuperAdmin(actorId, input.emailVerifikasi, input.passwordVerifikasi);

    const target = await this.userRepository.findAdminUserById(id);
    if (!target) throw new NotFoundError('Data tidak ditemukan', 'ERR-NTF-01');

    // ERR-ADM-04: Super Admin terakhir tidak boleh diturunkan perannya.
    if (
      input.role !== undefined &&
      target.role === 'super_admin' &&
      input.role !== 'super_admin' &&
      target.status === 'aktif' &&
      (await this.userRepository.countActiveSuperAdmins()) <= 1
    ) {
      throw new AppError(
        409,
        'Super Admin terakhir tidak dapat diubah atau dihapus.',
        null,
        'ERR-ADM-04',
      );
    }

    // No. HP unik antar akun aktif (dulu dijaga indeks USERS, sekarang data orang di PEGAWAI).
    if (input.noHp !== undefined && input.noHp !== target.noHp) {
      const owner = await this.userRepository.findByPhone(input.noHp);
      if (owner && owner.id !== id) {
        throw new AppError(409, 'Nomor HP sudah terdaftar', null, 'ERR-CNF-01');
      }
    }

    try {
      await this.userRepository.updateAdminUser(id, {
        nama: input.nama,
        noHp: input.noHp,
        alamat: input.alamat,
        ...(input.password ? { passwordHash: await hashPassword(input.password) } : {}),
        ...(input.role !== undefined ? { role: input.role } : {}),
      });
    } catch (error) {
      mapRepositoryError(error);
    }

    if (input.password !== undefined) {
      await this.resetTokenRepository.invalidateAllForUser(id);
    }

    const changedFields = ['nama', 'noHp', 'alamat', 'password', 'role'].filter(
      (field) => input[field as keyof AdminUpdateUserInput] !== undefined,
    );
    await this.auditLogRepository.log({
      userId: actorId,
      action: 'USER_UPDATED',
      targetTable: 'USERS',
      targetId: id,
      // nama/noHp/alamat tersimpan di PEGAWAI; password/role di USERS.
      metadata: { fields: changedFields },
    });
    if (input.role !== undefined && input.role !== target.role) {
      await this.auditLogRepository.log({
        userId: actorId,
        action: 'ROLE_CHANGED',
        targetTable: 'USERS',
        targetId: id,
        metadata: { dari: target.role, ke: input.role },
      });
    }

    const result = await this.userRepository.findAdminUserById(id);
    if (!result) throw new NotFoundError('Data tidak ditemukan', 'ERR-NTF-01');
    return toAdminUserDto(result);
  }

  async updateUserStatus(actorId: number, id: number, input: AdminUpdateUserStatusInput) {
    let user;
    try {
      user = await this.userRepository.updateAdminUserStatus(id, actorId, input.status);
    } catch (error) {
      mapRepositoryError(error);
    }
    await this.auditLogRepository.log({
      userId: actorId,
      action: 'USER_STATUS_CHANGED',
      targetTable: 'USERS',
      targetId: id,
      metadata: { status: input.status, alasan: input.alasanStatus },
    });
    return { id: user.id, status: user.status };
  }

  async deleteUser(actorId: number, id: number, input: AdminDeleteUserInput) {
    let user;
    try {
      user = await this.userRepository.softDeleteAdminUser(id, actorId);
    } catch (error) {
      mapRepositoryError(error);
    }
    await this.resetTokenRepository.invalidateAllForUser(id);
    await this.auditLogRepository.log({
      userId: actorId,
      action: 'USER_DELETED',
      targetTable: 'USERS',
      targetId: id,
      metadata: { email: user.email, role: user.role, alasan: input.alasanStatus },
    });
    return { id, status: 'dihapus' as const };
  }

  async listLogs(query: AdminLogsQuery) {
    const result = await this.auditLogRepository.findAdminLogs(query);
    return {
      data: result.rows.map((row) => {
        let metadata: unknown = row.metadata;
        if (row.metadata !== null) {
          try {
            metadata = JSON.parse(row.metadata) as unknown;
          } catch {
            metadata = row.metadata;
          }
        }
        return { ...row, metadata };
      }),
      meta: buildMeta(query.page, query.limit, result.total),
    };
  }

  async dashboard(actorId: number) {
    // TSD ADMIN_PANEL_ACCESS: setiap pembukaan dashboard panel admin dicatat.
    await this.auditLogRepository.log({
      userId: actorId,
      action: 'ADMIN_PANEL_ACCESS',
      targetTable: null,
    });

    const data = await this.userRepository.getAdminDashboard();
    const perStatus = Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0])) as Record<
      (typeof ORDER_STATUSES)[number],
      number
    >;
    for (const row of data.orderCounts) perStatus[row.status] = Number(row.total);

    const pengguna = {
      customer: 0,
      admin: 0,
      super_admin: 0,
      diblokir: 0,
    };
    for (const row of data.userRoles) pengguna[row.role] = Number(row.total);
    for (const row of data.userStatuses) {
      if (row.status === 'blokir') pengguna.diblokir = Number(row.total);
    }

    return {
      sistem: {
        system_status: 'aktif',
        server_status: 'running',
        database_status: 'connected',
        api_status: 'operational',
        server_uptime_detik: Math.floor((Date.now() - processStartedAt) / 1000),
        last_checked: new Date().toISOString(),
      },
      orders: {
        total: data.orderTotal,
        perStatus,
        hariIni: data.todayOrders,
      },
      pembayaranMenunggu: data.pendingPayments,
      pendapatan: { total: data.revenue, bulanIni: data.monthRevenue },
      pengguna,
      stokMenipis: data.lowStock,
      pesananTerbaru: data.recentOrders.map((order) => ({
        ...order,
        totalHarga: Number(order.totalHarga),
      })),
    };
  }
}
