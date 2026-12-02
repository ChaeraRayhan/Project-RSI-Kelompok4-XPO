import { and, asc, desc, eq, getColumns, sql } from 'drizzle-orm';
import { getDb } from '../db/index.ts';
import {
  auditLogs,
  cartItems,
  categories,
  orderItems,
  orders,
  orderStatusLogs,
  notifications,
  payments,
  products,
  users,
} from '../db/schema.ts';
import { PrintFileRepository } from './printFileRepository.ts';
import { NotificationRepository } from './notificationRepository.ts';
import { createOrderNumber } from '../utils/orderNumber.ts';
import { printServiceForProduct } from '../utils/printProduct.ts';
import type { AuditLogTransaction } from './auditlogRepository.ts';
import type {
  OrderListQuery,
  OrderStatus,
  UpdateOrderStatusInput,
} from '../validators/orderValidator.ts';
import type { DeliveryMethod, OrderStatusValue } from '../services/orderStatusRules.ts';
import { personFields, personNama, personNamaOrNull } from './personProfile.ts';

export class CartEmptyError extends Error {
  constructor() {
    super('Keranjang masih kosong');
    this.name = 'CartEmptyError';
  }
}

export class OrderStockConflictError extends Error {
  constructor(productName: string) {
    super(`Stok produk ${productName} tidak mencukupi`);
    this.name = 'OrderStockConflictError';
  }
}

export class OrderProductUnavailableError extends Error {
  constructor(productName: string) {
    super(`Produk ${productName} sudah tidak tersedia. Hapus dari keranjang terlebih dahulu.`);
    this.name = 'OrderProductUnavailableError';
  }
}

/** TSD ERR-STS-03: pesanan belum memiliki pembayaran terverifikasi. */
export class OrderNotPaidError extends Error {
  constructor() {
    super('Pesanan belum lunas.');
    this.name = 'OrderNotPaidError';
  }
}

/** Produk cetak belum punya foto, jadi pesanan belum bisa dikerjakan. */
export class OrderPrintFileMissingError extends Error {
  constructor(public readonly produk: string[]) {
    super('Foto cetak belum diunggah');
    this.name = 'OrderPrintFileMissingError';
  }
}

export class OrderNotFoundError extends Error {
  constructor() {
    super('Pesanan tidak ditemukan');
    this.name = 'OrderNotFoundError';
  }
}

export class OrderStateConflictError extends Error {
  constructor() {
    super('Status pesanan tidak dapat dibatalkan');
    this.name = 'OrderStateConflictError';
  }
}

export class OrderStatusConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OrderStatusConflictError';
  }
}

function getSqlErrorNumber(error: unknown): number | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 5; depth += 1) {
    if (typeof current !== 'object' || current === null) return undefined;
    const number = (current as { number?: unknown }).number;
    if (typeof number === 'number') return number;
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}

interface OrderAuditInfo {
  id: number;
  nomorPesanan: string;
  totalHarga: string;
}

type OrderAuditCallback = (
  transaction: AuditLogTransaction,
  order: OrderAuditInfo,
) => Promise<void>;

type OrderStatusAuditCallback = (
  transaction: AuditLogTransaction,
  from: OrderStatus,
  to: OrderStatus,
  orderId: number,
) => Promise<void>;

export type TransitionGuard = (
  from: OrderStatusValue,
  to: OrderStatusValue,
  metode: DeliveryMethod,
) => boolean;

export class OrderRepository {
  async addStatusLog(
    insert: (values: typeof orderStatusLogs.$inferInsert) => Promise<unknown>,
    values: typeof orderStatusLogs.$inferInsert,
  ): Promise<void> {
    await insert(values);
  }

  async createFromCart(
    userId: number,
    metodePengambilan: 'kirim' | 'ambil',
    alamatKirim: string | null,
    audit: OrderAuditCallback,
    catatan: string | null = null,
  ) {
    const db = await getDb();

    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        return await db.transaction(
          async (tx) => {
            const cart = await tx
              .select({
                productId: products.id,
                nama: products.nama,
                harga: products.harga,
                stok: products.stok,
                status: products.status,
                qty: cartItems.qty,
              })
              .from(cartItems)
              .innerJoin(products, eq(cartItems.productId, products.id))
              .where(eq(cartItems.userId, userId))
              .orderBy(asc(products.id));

            if (cart.length === 0) throw new CartEmptyError();
            const unavailable = cart.find((item) => item.status !== 'aktif');
            if (unavailable) throw new OrderProductUnavailableError(unavailable.nama);

            const pricedItems = cart.map((item) => ({
              ...item,
              unitPrice: Number(item.harga),
            }));
            const totalCents = pricedItems.reduce((sum, item) => {
              return sum + Math.round(item.unitPrice * 100) * item.qty;
            }, 0);
            if (!Number.isSafeInteger(totalCents) || totalCents > 999_999_999_999) {
              throw new RangeError('Total pesanan melebihi batas DECIMAL(12,2)');
            }

            const dateRows = await tx.execute<{ datePart: string }>(
              sql`SELECT CONVERT(char(8), GETDATE(), 112) AS datePart`,
              'objects',
            );
            const datePart = dateRows[0]?.datePart;
            if (!datePart) throw new Error('Database tidak mengembalikan tanggal pesanan');

            const sequenceRows = await tx.execute<{ nextSequence: number | string }>(
              sql`
                SELECT COALESCE(MAX(TRY_CONVERT(int, RIGHT(nomor_pesanan, 4))), 0) + 1 AS nextSequence
                FROM dbo.ORDERS WITH (UPDLOCK, HOLDLOCK)
                WHERE nomor_pesanan LIKE ${`XPO-${datePart}-%`}
              `,
              'objects',
            );
            const sequence = Number(sequenceRows[0]?.nextSequence);
            if (!Number.isInteger(sequence) || sequence < 1 || sequence > 9999) {
              throw new RangeError('Nomor pesanan harian telah mencapai batas 9999');
            }
            const nomorPesanan = createOrderNumber(datePart, sequence);
            const totalHarga = (totalCents / 100).toFixed(2);

            const orderRows = await tx
              .insert(orders)
              .output()
              .values({
                nomorPesanan,
                userId,
                totalHarga,
                status: 'menunggu_pembayaran',
                metodePengambilan,
                alamatKirim,
              });
            const order = orderRows[0];
            if (!order) throw new Error('Database tidak mengembalikan pesanan yang dibuat');

            const createdItems = [];
            for (const item of pricedItems) {
              const stockRows = await tx
                .update(products)
                .set({
                  stok: sql`${products.stok} - ${item.qty}`,
                  updatedAt: sql`SYSDATETIME()`,
                })
                .output()
                .where(and(eq(products.id, item.productId), sql`${products.stok} >= ${item.qty}`));
              if (stockRows.length === 0) {
                throw new OrderStockConflictError(item.nama);
              }

              const itemRows = await tx
                .insert(orderItems)
                .output()
                .values({
                  orderId: order.id,
                  productId: item.productId,
                  qty: item.qty,
                  hargaSatuan: item.unitPrice.toFixed(2),
                });
              const createdItem = itemRows[0];
              if (!createdItem) throw new Error('Database tidak mengembalikan item pesanan');
              createdItems.push({
                id: createdItem.id,
                productId: item.productId,
                namaProduk: item.nama,
                qty: item.qty,
                hargaSatuan: item.unitPrice.toFixed(2),
              });
            }

            await tx.delete(cartItems).where(eq(cartItems.userId, userId));
            await tx.insert(orderStatusLogs).values({
              orderId: order.id,
              status: 'menunggu_pembayaran',
              catatan: catatan ?? 'Pesanan dibuat',
              updatedBy: userId,
            });

            const auditTransaction: AuditLogTransaction = {
              insertAuditLog: async (values) => {
                await tx.insert(auditLogs).values(values);
              },
            };
            await audit(auditTransaction, {
              id: order.id,
              nomorPesanan: order.nomorPesanan,
              totalHarga: order.totalHarga,
            });

            return { ...order, items: createdItems };
          },
          { isolationLevel: 'serializable' },
        );
      } catch (error) {
        const sqlNumber = getSqlErrorNumber(error);
        if (attempt === 0 && (sqlNumber === 2601 || sqlNumber === 2627)) continue;
        throw error;
      }
    }

    throw new Error('Pesanan gagal dibuat setelah percobaan ulang');
  }

  async findMany(
    userId: number | undefined,
    query: OrderListQuery,
  ) {
    const db = await getDb();
    const conditions = [];
    if (userId !== undefined) conditions.push(eq(orders.userId, userId));
    if (query.status !== undefined) conditions.push(eq(orders.status, query.status));
    const where = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (query.page - 1) * query.limit;

    const [rows, countRows] = await Promise.all([
      db
        .select({ ...getColumns(orders), namaCustomer: personNama() })
        .from(orders)
        .innerJoin(users, eq(orders.userId, users.id))
        .where(where)
        .orderBy(desc(orders.createdAt), desc(orders.id))
        .offset(offset)
        .fetch(query.limit),
      db.select({ total: sql<number>`count(1)` }).from(orders).where(where),
    ]);

    return { rows, total: countRows[0]?.total ?? 0 };
  }

  async findById(orderId: number, userId?: number) {
    const db = await getDb();
    const where =
      userId === undefined
        ? eq(orders.id, orderId)
        : and(eq(orders.id, orderId), eq(orders.userId, userId));
    const rows = await db
      .select()
      .from(orders)
      .where(where)
      .orderBy(asc(orders.id))
      .offset(0)
      .fetch(1);
    const order = rows[0];
    if (!order) return undefined;

    // Kontak pemesan hanya untuk staf (userId tidak dibatasi); customer melihat pesanannya sendiri.
    const customerQuery =
      userId === undefined
        ? db
            .select({ ...personFields(), email: users.email })
            .from(users)
            .where(eq(users.id, order.userId))
        : Promise.resolve([]);

    const [items, statusHistory, paymentRows, customerRows] = await Promise.all([
      db
        .select({
          id: orderItems.id,
          productId: products.id,
          namaProduk: products.nama,
          namaKategori: categories.nama,
          qty: orderItems.qty,
          hargaSatuan: orderItems.hargaSatuan,
        })
        .from(orderItems)
        .innerJoin(products, eq(orderItems.productId, products.id))
        .innerJoin(categories, eq(products.categoryId, categories.id))
        .where(eq(orderItems.orderId, orderId))
        .orderBy(asc(orderItems.id)),
      db
        .select()
        .from(orderStatusLogs)
        .where(eq(orderStatusLogs.orderId, orderId))
        .orderBy(asc(orderStatusLogs.createdAt), asc(orderStatusLogs.id)),
      db
        .select({
          id: payments.id,
          metode: payments.metode,
          status: payments.status,
          catatan: payments.catatan,
          createdAt: payments.createdAt,
        })
        .from(payments)
        .where(eq(payments.orderId, orderId))
        .orderBy(desc(payments.createdAt), desc(payments.id))
        .offset(0)
        .fetch(1),
      customerQuery,
    ]);

    const printFilesForItems = await new PrintFileRepository().listForOrderItems(
      items.map((item) => item.id),
    );
    const filesByItem = new Map<number, typeof printFilesForItems>();
    for (const file of printFilesForItems) {
      const itemFiles = filesByItem.get(file.orderItemId) ?? [];
      itemFiles.push(file);
      filesByItem.set(file.orderItemId, itemFiles);
    }

    return {
      ...order,
      items: items.map(({ namaKategori, ...item }) => ({
        ...item,
        butuhFile: printServiceForProduct(item.namaProduk, namaKategori) !== null,
        files: (filesByItem.get(item.id) ?? []).map(
          ({ orderItemId: _orderItemId, ...file }) => file,
        ),
      })),
      pembayaran: paymentRows[0] ?? null,
      ...(userId === undefined ? { pelanggan: customerRows[0] ?? null } : {}),
      statusHistory,
    };
  }

  async findTracking(orderId: number, userId?: number) {
    const db = await getDb();
    const where =
      userId === undefined
        ? eq(orders.id, orderId)
        : and(eq(orders.id, orderId), eq(orders.userId, userId));
    const orderRows = await db
      .select({
        id: orders.id,
        nomorPesanan: orders.nomorPesanan,
        status: orders.status,
        metodePengambilan: orders.metodePengambilan,
      })
      .from(orders)
      .where(where)
      .orderBy(asc(orders.id))
      .offset(0)
      .fetch(1);
    const order = orderRows[0];
    if (!order) return undefined;

    const history = await db
      .select({
        status: orderStatusLogs.status,
        catatan: orderStatusLogs.catatan,
        waktu: orderStatusLogs.createdAt,
        updatedBy: orderStatusLogs.updatedBy,
        namaPetugas: personNamaOrNull(),
      })
      .from(orderStatusLogs)
      .leftJoin(users, eq(orderStatusLogs.updatedBy, users.id))
      .where(eq(orderStatusLogs.orderId, orderId))
      .orderBy(asc(orderStatusLogs.createdAt), asc(orderStatusLogs.id));

    return { ...order, history };
  }

  async updateStatus(
    orderId: number,
    updatedBy: number,
    input: UpdateOrderStatusInput,
    audit: OrderStatusAuditCallback,
    transitionAllowed: TransitionGuard,
  ) {
    const db = await getDb();
    return db.transaction(async (tx) => {
      const rows = await tx
        .select({
          id: orders.id,
          nomorPesanan: orders.nomorPesanan,
          userId: orders.userId,
          status: orders.status,
          metodePengambilan: orders.metodePengambilan,
        })
        .from(orders)
        .where(eq(orders.id, orderId))
        .orderBy(asc(orders.id))
        .offset(0)
        .fetch(1);
      const order = rows[0];
      if (!order) throw new OrderNotFoundError();

      if (
        !transitionAllowed(
          order.status as OrderStatusValue,
          input.status,
          order.metodePengambilan as DeliveryMethod,
        )
      ) {
        // TSD ERR-STS-03: pesanan yang belum dibayar tidak boleh diproses.
        if (order.status === 'menunggu_pembayaran') throw new OrderNotPaidError();
        throw new OrderStatusConflictError(
          `Status tidak bisa diubah dari ${order.status} ke ${input.status}`,
        );
      }

      // TSD sp_update_order_status langkah 4: menunggu_pembayaran → diterima
      // hanya bila sudah ada pembayaran terverifikasi.
      if (order.status === 'menunggu_pembayaran') {
        const paidRows = await tx
          .select({ id: payments.id })
          .from(payments)
          .where(and(eq(payments.orderId, orderId), eq(payments.status, 'terverifikasi')))
          .orderBy(asc(payments.id))
          .offset(0)
          .fetch(1);
        if (paidRows.length === 0) throw new OrderNotPaidError();
      }

      if (input.status === 'dikemas') {
        const itemRows = await tx
          .select({
            namaProduk: products.nama,
            namaKategori: categories.nama,
            jumlahFile: sql<number>`(SELECT COUNT(*) FROM dbo.PRINT_FILES f WHERE f.order_item_id = [ORDER_ITEMS].[id])`,
          })
          .from(orderItems)
          .innerJoin(products, eq(orderItems.productId, products.id))
          .innerJoin(categories, eq(products.categoryId, categories.id))
          .where(eq(orderItems.orderId, orderId));
        const tanpaFoto = itemRows
          .filter((item) => Number(item.jumlahFile) === 0 && printServiceForProduct(item.namaProduk, item.namaKategori) !== null)
          .map((item) => item.namaProduk);
        if (tanpaFoto.length > 0) throw new OrderPrintFileMissingError(tanpaFoto);
      }

      const updatedRows = await tx
        .update(orders)
        .set({ status: input.status, updatedAt: sql`SYSDATETIME()` })
        .output()
        .where(and(eq(orders.id, orderId), eq(orders.status, order.status)));
      const updatedOrder = updatedRows[0];
      if (!updatedOrder) {
        throw new OrderStatusConflictError('Status pesanan sudah berubah, muat ulang');
      }

      const catatan = input.catatan || null;
      await this.addStatusLog((values) => tx.insert(orderStatusLogs).values(values), {
        orderId,
        status: input.status,
        catatan,
        updatedBy,
      });

      const statusMessage = {
        diterima: `Pesanan ${order.nomorPesanan} telah diterima dan akan segera diproses.`,
        dikemas: `Pesanan ${order.nomorPesanan} sedang dikemas.`,
        dikirim: `Pesanan ${order.nomorPesanan} sedang dalam perjalanan.`,
        siap_diambil: `Pesanan ${order.nomorPesanan} siap diambil di toko.`,
        selesai: `Pesanan ${order.nomorPesanan} telah selesai. Terima kasih!`,
      }[input.status];
      const message = catatan &&
        (input.status === 'dikirim' || input.status === 'siap_diambil')
        ? `${statusMessage} ${catatan}`
        : statusMessage;
      await new NotificationRepository().create(
        order.userId,
        orderId,
        message,
        (values) => tx.insert(notifications).values(values),
      );

      const auditTransaction: AuditLogTransaction = {
        insertAuditLog: async (values) => {
          await tx.insert(auditLogs).values(values);
        },
      };
      await audit(auditTransaction, order.status, input.status, orderId);
      return updatedOrder;
    });
  }

  /**
   * TSD sp_cancel_order. Customer hanya pesanan miliknya; Admin dan Super Admin
   * boleh membatalkan pesanan siapa pun. Status yang diizinkan ditentukan service.
   * Tanpa payment gateway (AC-12): jika pesanan sudah lunas, pengembalian dana
   * dilakukan manual dan ditandai `perluRefund`.
   */
  async cancelOrder(
    orderId: number,
    actor: { id: number; ownOnly: boolean },
    alasan: string,
    audit: (
      transaction: AuditLogTransaction,
      order: OrderAuditInfo & { perluRefund: boolean; statusSebelum: string },
    ) => Promise<void>,
    allowedStatuses: readonly OrderStatusValue[],
  ) {
    const db = await getDb();
    return db.transaction(
      async (tx) => {
        const ownership = actor.ownOnly
          ? and(eq(orders.id, orderId), eq(orders.userId, actor.id))
          : eq(orders.id, orderId);
        const orderRows = await tx
          .select()
          .from(orders)
          .where(ownership)
          .orderBy(asc(orders.id))
          .offset(0)
          .fetch(1);
        const existing = orderRows[0];
        if (!existing) throw new OrderNotFoundError();
        if (!allowedStatuses.includes(existing.status as OrderStatusValue)) {
          throw new OrderStateConflictError();
        }

        const updatedRows = await tx
          .update(orders)
          .set({
            status: 'dibatalkan',
            alasanBatal: alasan,
            updatedAt: sql`SYSDATETIME()`,
          })
          .output()
          .where(and(eq(orders.id, orderId), eq(orders.status, existing.status)));
        const canceled = updatedRows[0];
        if (!canceled) throw new OrderStateConflictError();

        // Stok dikembalikan (sp_update_product_stock +qty, sumber BATAL_PESANAN).
        const items = await tx
          .select({ productId: orderItems.productId, qty: orderItems.qty })
          .from(orderItems)
          .where(eq(orderItems.orderId, orderId))
          .orderBy(asc(orderItems.id));
        for (const item of items) {
          await tx
            .update(products)
            .set({
              stok: sql`${products.stok} + ${item.qty}`,
              updatedAt: sql`SYSDATETIME()`,
            })
            .where(eq(products.id, item.productId));
        }

        // Bukti pembayaran yang masih menunggu tidak perlu diverifikasi lagi.
        await tx
          .update(payments)
          .set({
            status: 'ditolak',
            catatan: 'Pesanan dibatalkan',
            verifiedBy: actor.id,
            verifiedAt: sql`SYSDATETIME()`,
          })
          .where(and(eq(payments.orderId, orderId), eq(payments.status, 'menunggu')));

        const paidRows = await tx
          .select({ id: payments.id })
          .from(payments)
          .where(and(eq(payments.orderId, orderId), eq(payments.status, 'terverifikasi')))
          .orderBy(asc(payments.id))
          .offset(0)
          .fetch(1);
        const perluRefund = paidRows.length > 0;

        await tx.insert(orderStatusLogs).values({
          orderId,
          status: 'dibatalkan',
          catatan: alasan,
          updatedBy: actor.id,
        });
        const oleh = actor.ownOnly || existing.userId === actor.id ? '' : ' oleh admin';
        const refundNote = perluRefund
          ? ' Pengembalian dana akan diproses manual oleh admin.'
          : '';
        await new NotificationRepository().create(
          existing.userId,
          orderId,
          `Pesanan ${existing.nomorPesanan} telah dibatalkan${oleh}. Alasan: ${alasan}.${refundNote}`,
          (values) => tx.insert(notifications).values(values),
        );

        const auditTransaction: AuditLogTransaction = {
          insertAuditLog: async (values) => {
            await tx.insert(auditLogs).values(values);
          },
        };
        await audit(auditTransaction, {
          id: canceled.id,
          nomorPesanan: canceled.nomorPesanan,
          totalHarga: canceled.totalHarga,
          perluRefund,
          statusSebelum: existing.status,
        });

        return { ...canceled, perluRefund };
      },
      { isolationLevel: 'serializable' },
    );
  }
}
