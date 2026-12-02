import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { getDb } from '../db/index.ts';
import { orderItems, orders, printFiles, products } from '../db/schema.ts';
import { isSizeAllowedForProduct } from '../utils/printProduct.ts';
import type { PrintService } from '../validators/printFileValidator.ts';

export class PrintFileNotFoundError extends Error {
  constructor() {
    super('File atau pesanan tidak ditemukan');
    this.name = 'PrintFileNotFoundError';
  }
}

export class PrintFileOrderStateConflictError extends Error {
  constructor() {
    super('Pesanan tidak bisa menerima file lagi');
    this.name = 'PrintFileOrderStateConflictError';
  }
}

export class PrintFileLimitConflictError extends Error {
  constructor() {
    super('Maksimal 20 file per item pesanan');
    this.name = 'PrintFileLimitConflictError';
  }
}

/** Ukuran cetak tidak sesuai ukuran produk yang dibayar. */
export class PrintFileSizeConflictError extends Error {
  constructor(public readonly namaProduk: string) {
    super('Ukuran cetak tidak sesuai produk');
    this.name = 'PrintFileSizeConflictError';
  }
}

/** Total jumlah cetak melebihi qty yang dipesan. */
export class PrintFileCopiesConflictError extends Error {
  constructor(public readonly sisa: number, public readonly qty: number) {
    super('Jumlah cetak melebihi jumlah yang dipesan');
    this.name = 'PrintFileCopiesConflictError';
  }
}

interface PrintSpecCheck {
  ukuranCetak: string;
  jumlahCetak: number;
}

/** Ukuran harus sesuai produk, dan total lembar semua berkas tidak boleh melebihi qty yang dibayar. */
export function assertPrintSpec(
  item: { namaProduk: string; qty: number },
  usedCopies: number,
  spec: PrintSpecCheck,
): void {
  if (!isSizeAllowedForProduct(item.namaProduk, spec.ukuranCetak)) {
    throw new PrintFileSizeConflictError(item.namaProduk);
  }
  const sisa = Math.max(0, item.qty - usedCopies);
  if (spec.jumlahCetak > sisa) throw new PrintFileCopiesConflictError(sisa, item.qty);
}

export class PrintFileRepository {
  async getUploadContext(orderId: number, orderItemId: number, userId: number, spec: PrintSpecCheck) {
    const db = await getDb();
    const orderRows = await db
      .select({
        id: orders.id,
        nomorPesanan: orders.nomorPesanan,
        status: orders.status,
      })
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
      .orderBy(asc(orders.id))
      .offset(0)
      .fetch(1);
    const order = orderRows[0];
    if (!order) throw new PrintFileNotFoundError();

    const itemRows = await db
      .select({ id: orderItems.id, qty: orderItems.qty, namaProduk: products.nama })
      .from(orderItems)
      .innerJoin(products, eq(orderItems.productId, products.id))
      .where(and(eq(orderItems.id, orderItemId), eq(orderItems.orderId, orderId)))
      .orderBy(asc(orderItems.id))
      .offset(0)
      .fetch(1);
    const item = itemRows[0];
    if (!item) throw new PrintFileNotFoundError();
    if (order.status !== 'menunggu_pembayaran' && order.status !== 'diterima') {
      throw new PrintFileOrderStateConflictError();
    }

    const countRows = await db
      .select({ total: sql<number>`count(1)`, lembar: sql<number>`COALESCE(SUM(COALESCE(${printFiles.jumlahCetak}, 1)), 0)` })
      .from(printFiles)
      .where(eq(printFiles.orderItemId, orderItemId));
    if (Number(countRows[0]?.total ?? 0) >= 20) {
      throw new PrintFileLimitConflictError();
    }
    assertPrintSpec(item, Number(countRows[0]?.lembar ?? 0), spec);

    return { nomorPesanan: order.nomorPesanan };
  }

  /** Item pertama pada pesanan milik customer (dipakai bila orderItemId tidak dikirim). */
  async findFirstItemId(orderId: number, userId: number): Promise<number | undefined> {
    const db = await getDb();
    const rows = await db
      .select({ id: orderItems.id })
      .from(orderItems)
      .innerJoin(orders, eq(orderItems.orderId, orders.id))
      .where(and(eq(orderItems.orderId, orderId), eq(orders.userId, userId)))
      .orderBy(asc(orderItems.id))
      .offset(0)
      .fetch(1);
    return rows[0]?.id;
  }

  async createForOrder(
    orderId: number,
    orderItemId: number,
    userId: number,
    values: {
      jenisLayanan: PrintService;
      namaAsli: string;
      pathFile: string;
      ukuranByte: number;
      mimeType: string | null;
      ukuranCetak: string;
      jenisKertas: string;
      jumlahCetak: number;
    },
  ) {
    const db = await getDb();
    return db.transaction(
      async (tx) => {
        const orderRows = await tx
          .select({ status: orders.status })
          .from(orders)
          .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
          .orderBy(asc(orders.id))
          .offset(0)
          .fetch(1);
        const order = orderRows[0];
        if (!order) throw new PrintFileNotFoundError();
        if (order.status !== 'menunggu_pembayaran' && order.status !== 'diterima') {
          throw new PrintFileOrderStateConflictError();
        }

        const itemRows = await tx
          .select({ id: orderItems.id, qty: orderItems.qty, namaProduk: products.nama })
          .from(orderItems)
          .innerJoin(products, eq(orderItems.productId, products.id))
          .where(and(eq(orderItems.id, orderItemId), eq(orderItems.orderId, orderId)))
          .orderBy(asc(orderItems.id))
          .offset(0)
          .fetch(1);
        const item = itemRows[0];
        if (!item) throw new PrintFileNotFoundError();

        const countRows = await tx
          .select({ total: sql<number>`count(1)`, lembar: sql<number>`COALESCE(SUM(COALESCE(${printFiles.jumlahCetak}, 1)), 0)` })
          .from(printFiles)
          .where(eq(printFiles.orderItemId, orderItemId));
        if (Number(countRows[0]?.total ?? 0) >= 20) {
          throw new PrintFileLimitConflictError();
        }
        assertPrintSpec(item, Number(countRows[0]?.lembar ?? 0), values);

        const rows = await tx.insert(printFiles).output().values({
          orderItemId,
          ...values,
        });
        const file = rows[0];
        if (!file) throw new Error('Database tidak mengembalikan file cetak yang dibuat');
        return file;
      },
      { isolationLevel: 'serializable' },
    );
  }

  async findById(fileId: number) {
    const db = await getDb();
    const rows = await db
      .select({
        id: printFiles.id,
        orderItemId: printFiles.orderItemId,
        jenisLayanan: printFiles.jenisLayanan,
        namaAsli: printFiles.namaAsli,
        pathFile: printFiles.pathFile,
        ukuranByte: printFiles.ukuranByte,
        mimeType: printFiles.mimeType,
        userId: orders.userId,
      })
      .from(printFiles)
      .innerJoin(orderItems, eq(printFiles.orderItemId, orderItems.id))
      .innerJoin(orders, eq(orderItems.orderId, orders.id))
      .where(eq(printFiles.id, fileId))
      .orderBy(asc(printFiles.id))
      .offset(0)
      .fetch(1);
    return rows[0];
  }

  async listForOrderItems(orderItemIds: number[]) {
    if (orderItemIds.length === 0) return [];
    const db = await getDb();
    return db
      .select({
        id: printFiles.id,
        orderItemId: printFiles.orderItemId,
        jenisLayanan: printFiles.jenisLayanan,
        namaAsli: printFiles.namaAsli,
        ukuranByte: printFiles.ukuranByte,
        ukuranCetak: printFiles.ukuranCetak,
        jenisKertas: printFiles.jenisKertas,
        jumlahCetak: printFiles.jumlahCetak,
      })
      .from(printFiles)
      .where(inArray(printFiles.orderItemId, orderItemIds))
      .orderBy(asc(printFiles.id));
  }
}
