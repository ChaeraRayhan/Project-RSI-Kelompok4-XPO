import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { getDb } from '../db/index.ts';
import {
  auditLogs,
  notifications,
  orderStatusLogs,
  orders,
  payments,
  users,
} from '../db/schema.ts';
import { NotificationRepository } from './notificationRepository.ts';
import { OrderRepository } from './orderRepository.ts';
import type { AuditLogTransaction } from './auditlogRepository.ts';
import type {
  PaymentListQuery,
  PaymentMethod,
  VerifyPaymentInput,
} from '../validators/paymentValidator.ts';
import { personNamaOrNull } from './personProfile.ts';

export class PaymentNotFoundError extends Error {
  constructor() {
    super('Pembayaran tidak ditemukan');
    this.name = 'PaymentNotFoundError';
  }
}

export class PaymentOrderStateConflictError extends Error {
  constructor() {
    super('Pesanan tidak bisa menerima pembayaran lagi');
    this.name = 'PaymentOrderStateConflictError';
  }
}

export class PaymentPendingConflictError extends Error {
  constructor() {
    super('Bukti pembayaran sebelumnya masih menunggu verifikasi');
    this.name = 'PaymentPendingConflictError';
  }
}

export class PaymentStateConflictError extends Error {
  constructor(message = 'Pembayaran tidak lagi menunggu verifikasi') {
    super(message);
    this.name = 'PaymentStateConflictError';
  }
}

export class PaymentRepository {
  async getUploadContext(orderId: number, userId: number) {
    const db = await getDb();
    const rows = await db
      .select({
        id: orders.id,
        nomorPesanan: orders.nomorPesanan,
        totalHarga: orders.totalHarga,
        status: orders.status,
      })
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
      .orderBy(asc(orders.id))
      .offset(0)
      .fetch(1);
    const order = rows[0];
    if (!order) throw new PaymentNotFoundError();
    if (order.status !== 'menunggu_pembayaran') {
      throw new PaymentOrderStateConflictError();
    }
    return order;
  }

  /**
   * TSD sp_manage_payment (CATAT): pesanan harus milik Customer dan berstatus
   * menunggu_pembayaran. Jika masih ada pembayaran 'menunggu', bukti lama diganti
   * (UPDATE metode, jumlah, bukti_path); jika tidak, INSERT baris baru.
   */
  async createForOrder(
    orderId: number,
    userId: number,
    metode: PaymentMethod,
    buktiPath: string,
  ) {
    const db = await getDb();
    return db.transaction(
      async (tx) => {
        const orderRows = await tx
          .select({
            id: orders.id,
            totalHarga: orders.totalHarga,
            status: orders.status,
          })
          .from(orders)
          .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
          .orderBy(asc(orders.id))
          .offset(0)
          .fetch(1);
        const order = orderRows[0];
        if (!order) throw new PaymentNotFoundError();
        if (order.status !== 'menunggu_pembayaran') {
          throw new PaymentOrderStateConflictError();
        }

        const pendingRows = await tx
          .select({ id: payments.id, buktiPath: payments.buktiPath })
          .from(payments)
          .where(and(eq(payments.orderId, orderId), eq(payments.status, 'menunggu')))
          .orderBy(asc(payments.id))
          .offset(0)
          .fetch(1);
        const pending = pendingRows[0];

        if (pending) {
          const updatedRows = await tx
            .update(payments)
            .set({
              metode,
              jumlah: order.totalHarga,
              buktiPath,
              createdAt: sql`SYSDATETIME()`,
            })
            .output()
            .where(and(eq(payments.id, pending.id), eq(payments.status, 'menunggu')));
          const updated = updatedRows[0];
          if (!updated) throw new PaymentPendingConflictError();
          return { payment: updated, replacedKey: pending.buktiPath as string | null };
        }

        const rows = await tx
          .insert(payments)
          .output()
          .values({
            orderId,
            metode,
            jumlah: order.totalHarga,
            buktiPath,
            status: 'menunggu',
          });
        const payment = rows[0];
        if (!payment) throw new Error('Database tidak mengembalikan pembayaran yang dibuat');
        return { payment, replacedKey: null as string | null };
      },
      { isolationLevel: 'serializable' },
    );
  }

  async findMany(query: PaymentListQuery) {
    const db = await getDb();
    const where =
      query.status === 'semua' ? undefined : eq(payments.status, query.status);
    const offset = (query.page - 1) * query.limit;
    const [rows, countRows] = await Promise.all([
      db
        .select({
          id: payments.id,
          orderId: payments.orderId,
          nomorPesanan: orders.nomorPesanan,
          namaCustomer: personNamaOrNull(),
          metode: payments.metode,
          jumlah: payments.jumlah,
          status: payments.status,
          catatan: payments.catatan,
          createdAt: payments.createdAt,
        })
        .from(payments)
        .innerJoin(orders, eq(payments.orderId, orders.id))
        .innerJoin(users, eq(orders.userId, users.id))
        .where(where)
        .orderBy(
          sql`CASE WHEN ${payments.status} = 'menunggu' THEN 0 ELSE 1 END`,
          asc(sql`CASE WHEN ${payments.status} = 'menunggu' THEN ${payments.createdAt} END`),
          asc(sql`CASE WHEN ${payments.status} = 'menunggu' THEN ${payments.id} END`),
          desc(payments.createdAt),
          desc(payments.id),
        )
        .offset(offset)
        .fetch(query.limit),
      db.select({ total: sql<number>`count(1)` }).from(payments).where(where),
    ]);
    return { rows, total: Number(countRows[0]?.total ?? 0) };
  }

  async verify(
    paymentId: number,
    adminId: number,
    input: VerifyPaymentInput,
    audit: (transaction: AuditLogTransaction, orderId: number) => Promise<void>,
    notificationRepository = new NotificationRepository(),
    orderRepository = new OrderRepository(),
  ) {
    const db = await getDb();
    return db.transaction(
      async (tx) => {
        const rows = await tx
          .select({
            id: payments.id,
            orderId: payments.orderId,
            status: payments.status,
            userId: orders.userId,
            orderStatus: orders.status,
          })
          .from(payments)
          .innerJoin(orders, eq(payments.orderId, orders.id))
          .where(eq(payments.id, paymentId))
          .orderBy(asc(payments.id))
          .offset(0)
          .fetch(1);
        const payment = rows[0];
        if (!payment) throw new PaymentNotFoundError();
        if (payment.status !== 'menunggu') throw new PaymentStateConflictError();
        if (
          input.status === 'terverifikasi' &&
          payment.orderStatus !== 'menunggu_pembayaran'
        ) {
          throw new PaymentStateConflictError('Pesanan sudah tidak menunggu pembayaran');
        }

        const updatedRows = await tx
          .update(payments)
          .set({
            status: input.status,
            catatan: input.catatan ?? null,
            verifiedBy: adminId,
            verifiedAt: sql`SYSDATETIME()`,
          })
          .output()
          .where(and(eq(payments.id, paymentId), eq(payments.status, 'menunggu')));
        const updatedPayment = updatedRows[0];
        if (!updatedPayment) throw new PaymentStateConflictError();

        if (input.status === 'terverifikasi') {
          const updatedOrders = await tx
            .update(orders)
            .set({ status: 'diterima', updatedAt: sql`SYSDATETIME()` })
            .output()
            .where(and(eq(orders.id, payment.orderId), eq(orders.status, 'menunggu_pembayaran')));
          if (updatedOrders.length === 0) {
            throw new PaymentStateConflictError('Pesanan sudah tidak menunggu pembayaran');
          }

          await orderRepository.addStatusLog(
            (values) => tx.insert(orderStatusLogs).values(values),
            {
              orderId: payment.orderId,
              status: 'diterima',
              catatan: 'Pembayaran terverifikasi',
              updatedBy: adminId,
            },
          );
          await notificationRepository.create(
            payment.userId,
            payment.orderId,
            'Pembayaran terverifikasi. Pesanan kamu telah diterima.',
            (values) => tx.insert(notifications).values(values),
          );
        } else {
          await notificationRepository.create(
            payment.userId,
            payment.orderId,
            `Pembayaran ditolak: ${input.catatan}. Silakan unggah ulang bukti pembayaran.`,
            (values) => tx.insert(notifications).values(values),
          );
        }

        const auditTransaction: AuditLogTransaction = {
          insertAuditLog: async (values) => {
            await tx.insert(auditLogs).values(values);
          },
        };
        await audit(auditTransaction, payment.orderId);
        return updatedPayment;
      },
      { isolationLevel: 'serializable' },
    );
  }

  async findProof(paymentId: number) {
    const db = await getDb();
    const rows = await db
      .select({
        id: payments.id,
        buktiPath: payments.buktiPath,
        nomorPesanan: orders.nomorPesanan,
        userId: orders.userId,
      })
      .from(payments)
      .innerJoin(orders, eq(payments.orderId, orders.id))
      .where(eq(payments.id, paymentId))
      .orderBy(asc(payments.id))
      .offset(0)
      .fetch(1);
    return rows[0];
  }
}