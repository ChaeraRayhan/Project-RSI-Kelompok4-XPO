import { and, desc, eq, gte, lt, sql } from 'drizzle-orm';
import { getDb } from '../db/index.ts';
import { auditLogs, users } from '../db/schema.ts';
import type { AdminLogsQuery } from '../validators/adminValidator.ts';
import { personNamaOrNull } from './personProfile.ts';

export interface AuditEntry {
  userId?: number | null;
  action: string;
  targetTable?: string | null;
  targetId?: number | null;
  metadata?: unknown;
}

export interface AuditLogTransaction {
  insertAuditLog(values: {
    userId: number | null;
    action: string;
    targetTable: string | null;
    targetId: number | null;
    metadata: string | null;
  }): Promise<void>;
}

export class AuditLogRepository {
  // Gagal menulis log tidak boleh menggagalkan aksi utama, jadi hanya dicatat di console.
  async log(entry: AuditEntry, transaction?: AuditLogTransaction): Promise<void> {
    const values = {
      userId: entry.userId ?? null,
      action: entry.action,
      targetTable: entry.targetTable ?? null,
      targetId: entry.targetId ?? null,
      metadata: entry.metadata ? JSON.stringify(entry.metadata) : null,
    };

    if (transaction) {
      await transaction.insertAuditLog(values);
      return;
    }

    try {
      const db = await getDb();
      await db.insert(auditLogs).values(values);
    } catch (error) {
      console.error('[audit] gagal menulis log:', error);
    }
  }

  /**
   * Status pembekuan login satu akun, dihitung dari AUDIT_LOGS (tanpa kolom baru).
   * - sisaDetik     : detik tersisa sejak LOGIN_LOCKED terakhir (0 = tidak dibekukan)
   * - gagalBeruntun : jumlah sandi salah sejak LOGIN_SUCCESS / LOGIN_LOCKED / RESET_PASSWORD terakhir
   * Waktu dihitung di SQL Server (SYSDATETIME) supaya tidak terpengaruh zona waktu Node.
   */
  async getLoginLock(userId: number, lockMinutes: number) {
    const db = await getDb();
    const minutes = sql.raw(String(Math.trunc(lockMinutes)));

    const [lock] = await db
      .select({
        sisaDetik: sql<number | null>`DATEDIFF(SECOND, SYSDATETIME(), DATEADD(MINUTE, ${minutes}, MAX(${auditLogs.createdAt})))`,
      })
      .from(auditLogs)
      .where(and(eq(auditLogs.userId, userId), eq(auditLogs.action, 'LOGIN_LOCKED')));

    const [failed] = await db
      .select({ jumlah: sql<number>`COUNT(*)` })
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.userId, userId),
          eq(auditLogs.action, 'LOGIN_FAILED'),
          sql`${auditLogs.metadata} LIKE '%"alasan":"password_salah"%'`,
          sql`${auditLogs.createdAt} > COALESCE((SELECT MAX(r.created_at) FROM dbo.AUDIT_LOGS r
                WHERE r.user_id = ${userId}
                  AND r.action IN ('LOGIN_SUCCESS', 'LOGIN_LOCKED', 'RESET_PASSWORD')), '19000101')`,
        ),
      );

    return {
      sisaDetik: Math.max(0, Number(lock?.sisaDetik ?? 0)),
      gagalBeruntun: Number(failed?.jumlah ?? 0),
    };
  }

  async findAdminLogs(query: AdminLogsQuery) {
    const db = await getDb();
    const conditions = [];
    if (query.action) conditions.push(eq(auditLogs.action, query.action));
    if (query.userId !== undefined) conditions.push(eq(auditLogs.userId, query.userId));
    if (query.targetTable) conditions.push(eq(auditLogs.targetTable, query.targetTable));
    if (query.dateFrom) conditions.push(gte(auditLogs.createdAt, new Date(`${query.dateFrom}T00:00:00`)));
    if (query.dateTo) {
      const exclusiveEnd = new Date(`${query.dateTo}T00:00:00`);
      exclusiveEnd.setDate(exclusiveEnd.getDate() + 1);
      conditions.push(lt(auditLogs.createdAt, exclusiveEnd));
    }
    const where = conditions.length > 0 ? and(...conditions) : undefined;
    const [rows, countRows] = await Promise.all([
      db
        .select({
          id: auditLogs.id,
          userId: auditLogs.userId,
          namaUser: personNamaOrNull(),
          action: auditLogs.action,
          targetTable: auditLogs.targetTable,
          targetId: auditLogs.targetId,
          metadata: auditLogs.metadata,
          createdAt: auditLogs.createdAt,
        })
        .from(auditLogs)
        .leftJoin(users, eq(auditLogs.userId, users.id))
        .where(where)
        .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
        .offset((query.page - 1) * query.limit)
        .fetch(query.limit),
      db.select({ total: sql<number>`count(1)` }).from(auditLogs).where(where),
    ]);
    return { rows, total: Number(countRows[0]?.total ?? 0) };
  }
}