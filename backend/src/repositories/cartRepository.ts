import { and, asc, eq, sql } from 'drizzle-orm';
import { getDb } from '../db/index.ts';
import { cartItems, products } from '../db/schema.ts';

export class CartRepository {
  async findUserItems(userId: number) {
    const db = await getDb();
    return db
      .select({
        itemId: cartItems.id,
        productId: products.id,
        nama: products.nama,
        harga: products.harga,
        foto: products.foto,
        stok: products.stok,
        status: products.status,
        qty: cartItems.qty,
      })
      .from(cartItems)
      .innerJoin(products, eq(cartItems.productId, products.id))
      .where(eq(cartItems.userId, userId))
      .orderBy(asc(products.nama), asc(cartItems.id));
  }

  async findProduct(productId: number) {
    const db = await getDb();
    const rows = await db
      .select({
        id: products.id,
        nama: products.nama,
        harga: products.harga,
        stok: products.stok,
        status: products.status,
      })
      .from(products)
      .where(eq(products.id, productId))
      .orderBy(asc(products.id))
      .offset(0)
      .fetch(1);
    return rows[0];
  }

  async findItemById(userId: number, itemId: number) {
    const db = await getDb();
    const rows = await db
      .select({
        id: cartItems.id,
        userId: cartItems.userId,
        productId: products.id,
        stok: products.stok,
        status: products.status,
      })
      .from(cartItems)
      .innerJoin(products, eq(cartItems.productId, products.id))
      .where(and(eq(cartItems.id, itemId), eq(cartItems.userId, userId)))
      .orderBy(asc(cartItems.id))
      .offset(0)
      .fetch(1);
    return rows[0];
  }

  async addItem(userId: number, productId: number, qty: number, stock: number) {
    const db = await getDb();
    return db.transaction(async (tx) => {
      const currentRows = await tx
        .select({ id: cartItems.id, qty: cartItems.qty })
        .from(cartItems)
        .where(and(eq(cartItems.userId, userId), eq(cartItems.productId, productId)))
        .orderBy(asc(cartItems.id))
        .offset(0)
        .fetch(1);
      const current = currentRows[0];

      if (current) {
        const updatedRows = await tx
          .update(cartItems)
          .set({ qty: sql`${cartItems.qty} + ${qty}` })
          .output()
          .where(
            and(
              eq(cartItems.id, current.id),
              eq(cartItems.userId, userId),
              sql`${cartItems.qty} <= ${stock - qty}`,
            ),
          );
        return updatedRows[0] ? 'added' : 'stock_exceeded';
      }

      if (qty > stock) return 'stock_exceeded';
      const insertedRows = await tx
        .insert(cartItems)
        .output()
        .values({ userId, productId, qty });
      return insertedRows[0] ? 'added' : 'failed';
    });
  }

  async updateItemQty(userId: number, itemId: number, qty: number, stock: number) {
    const db = await getDb();
    const rows = await db
      .update(cartItems)
      .set({ qty })
      .output()
      .where(
        and(
          eq(cartItems.id, itemId),
          eq(cartItems.userId, userId),
          sql`${stock} >= ${qty}`,
        ),
      );
    return rows[0];
  }

  async deleteItem(userId: number, itemId: number) {
    const db = await getDb();
    const rows = await db
      .delete(cartItems)
      .output()
      .where(and(eq(cartItems.id, itemId), eq(cartItems.userId, userId)));
    return rows[0];
  }
}
