import { and, desc, eq, sql } from 'drizzle-orm';
import { getDb } from '../db/index.ts';
import { notifications } from '../db/schema.ts';
import { fitNotificationText } from '../utils/notificationText.ts';
import type { NotificationListQuery } from '../validators/notificationValidator.ts';

type NotificationInsert = (values: typeof notifications.$inferInsert) => Promise<unknown>;

export class NotificationNotFoundError extends Error {
  constructor() {
    super('Notifikasi tidak ditemukan');
    this.name = 'NotificationNotFoundError';
  }
}

export class NotificationRepository {
  async create(
    userId: number,
    orderId: number,
    pesan: string,
    insert?: NotificationInsert,
  ): Promise<void> {
    // NOTIFICATIONS.pesan = NVARCHAR(255). Pesan dipotong agar alasan/catatan panjang
    // tidak menggagalkan transaksi (verifikasi, pembatalan, ubah status).
    const values = { userId, orderId, pesan: fitNotificationText(pesan) };
    if (insert) {
      await insert(values);
      return;
    }

    const db = await getDb();
    await db.insert(notifications).values(values);
  }

  async findMany(userId: number, query: NotificationListQuery) {
    const db = await getDb();
    const where =
      query.unread === true
        ? and(eq(notifications.userId, userId), eq(notifications.sudahDibaca, false))
        : eq(notifications.userId, userId);
    const unreadWhere = and(
      eq(notifications.userId, userId),
      eq(notifications.sudahDibaca, false),
    );
    const offset = (query.page - 1) * query.limit;
    const [rows, countRows, unreadRows] = await Promise.all([
      db
        .select({
          id: notifications.id,
          orderId: notifications.orderId,
          pesan: notifications.pesan,
          sudahDibaca: notifications.sudahDibaca,
          createdAt: notifications.createdAt,
        })
        .from(notifications)
        .where(where)
        .orderBy(desc(notifications.createdAt), desc(notifications.id))
        .offset(offset)
        .fetch(query.limit),
      db
        .select({ total: sql<number>`count(1)` })
        .from(notifications)
        .where(where),
      db
        .select({ total: sql<number>`count(1)` })
        .from(notifications)
        .where(unreadWhere),
    ]);
    return {
      rows,
      total: Number(countRows[0]?.total ?? 0),
      unreadCount: Number(unreadRows[0]?.total ?? 0),
    };
  }

  async markRead(userId: number, notificationId: number): Promise<void> {
    const db = await getDb();
    const updatedRows = await db
      .update(notifications)
      .set({ sudahDibaca: true })
      .output()
      .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)));
    if (updatedRows.length > 0) return;

    const rows = await db
      .select({ id: notifications.id })
      .from(notifications)
      .where(and(eq(notifications.id, notificationId), eq(notifications.userId, userId)))
      .orderBy(desc(notifications.id))
      .offset(0)
      .fetch(1);
    if (!rows[0]) throw new NotificationNotFoundError();
  }
}
