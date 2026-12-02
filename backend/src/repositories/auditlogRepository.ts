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