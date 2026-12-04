import { and, asc, eq, sql } from 'drizzle-orm';
import { getDb } from '../db/index.ts';
import { cartItems, categories, orderItems, products } from '../db/schema.ts';
import type { ProductInput, ProductUpdateInput, ProductListQuery } from '../validators/productValidator.ts';
import { effectiveSubkategori } from './productSubcategorySql.ts';

export interface ProductListFilter extends ProductListQuery {
  offset: number;
}

export class ProductRepository {
  async findMany(filter: ProductListFilter) {
    const db = await getDb();
    // Katalog hanya menampilkan produk aktif. Produk yang "dihapus" setelah pernah
    // dipesan disimpan dengan status 'arsip' agar riwayat pesanan tetap utuh (TSD #16).
    const conditions = [eq(products.status, 'aktif')];
    if (filter.search) {
      conditions.push(sql`CHARINDEX(${filter.search}, ${products.nama}) > 0`);
    }
    if (filter.categoryId !== undefined) {
      conditions.push(eq(products.categoryId, filter.categoryId));
    }
    if (filter.subkategori) {
      // Subkategori efektif: isian admin, atau tebakan dari nama produk bila masih kosong.
      conditions.push(sql`${effectiveSubkategori} = ${filter.subkategori}`);
    }
    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const [rows, countRows] = await Promise.all([
      db
        .select({
          id: products.id,
          categoryId: products.categoryId,
          subkategori: effectiveSubkategori,
          nama: products.nama,
          deskripsi: products.deskripsi,
          spesifikasi: products.spesifikasi,
          harga: products.harga,
          stok: products.stok,
          foto: products.foto,
          status: products.status,
          createdAt: products.createdAt,
          updatedAt: products.updatedAt,
        })
        .from(products)
        .where(where)
        .orderBy(asc(products.nama), asc(products.id))
        .offset(filter.offset)
        .fetch(filter.limit),
      db.select({ total: sql<number>`count(1)` }).from(products).where(where),
    ]);

    return { rows, total: countRows[0]?.total ?? 0 };
  }

  async findById(id: number) {
    const db = await getDb();
    const rows = await db
      .select({
        id: products.id,
        categoryId: products.categoryId,
        subkategori: effectiveSubkategori,
        nama: products.nama,
        deskripsi: products.deskripsi,
        spesifikasi: products.spesifikasi,
        harga: products.harga,
        stok: products.stok,
        foto: products.foto,
        status: products.status,
        createdAt: products.createdAt,
        updatedAt: products.updatedAt,
      })
      .from(products)
      .where(eq(products.id, id))
      .orderBy(asc(products.id))
      .offset(0)
      .fetch(1);
    return rows[0];
  }

  /** Nama kategori (dipakai untuk menentukan subkategori otomatis); undefined bila kategori tidak ada. */
  async findCategoryName(categoryId: number): Promise<string | undefined> {
    const db = await getDb();
    const rows = await db
      .select({ nama: categories.nama })
      .from(categories)
      .where(eq(categories.id, categoryId))
      .orderBy(asc(categories.id))
      .offset(0)
      .fetch(1);
    return rows[0]?.nama;
  }

  async categoryExists(categoryId: number) {
    const db = await getDb();
    const rows = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.id, categoryId))
      .orderBy(asc(categories.id))
      .offset(0)
      .fetch(1);
    return rows.length > 0;
  }

  /** Cek nama unik produk (TSD #14). excludeId dipakai saat update. */
  async findByName(nama: string, excludeId?: number) {
    const db = await getDb();
    const rows = await db
      .select({ id: products.id })
      .from(products)
      .where(
        excludeId === undefined
          ? eq(products.nama, nama)
          : and(eq(products.nama, nama), sql`${products.id} <> ${excludeId}`),
      )
      .orderBy(asc(products.id))
      .offset(0)
      .fetch(1);
    return rows[0];
  }

  async create(input: ProductInput, fotoKey: string | null = null) {
    const db = await getDb();
    const rows = await db
      .insert(products)
      .output()
      .values({
        categoryId: input.categoryId,
        subkategori: input.subkategori ?? null,
        nama: input.nama,
        deskripsi: input.deskripsi ?? null,
        spesifikasi: input.spesifikasi ?? null,
        harga: input.harga.toFixed(2),
        stok: input.stok,
        foto: fotoKey,
      });
    return rows[0];
  }

  /**
   * Tanpa stokAwal, stok ditulis apa adanya. Dengan stokAwal: stok yang tidak diubah admin dibiarkan,
   * dan stok yang diubah hanya disimpan bila belum berubah sejak form dibuka (0 baris = bentrok).
   */
  async update(id: number, input: ProductUpdateInput, fotoKey?: string) {
    const db = await getDb();
    const stokDiubah = input.stokAwal === undefined || input.stok !== input.stokAwal;
    const rows = await db
      .update(products)
      .set({
        categoryId: input.categoryId,
        subkategori: input.subkategori ?? null,
        nama: input.nama,
        deskripsi: input.deskripsi ?? null,
        spesifikasi: input.spesifikasi ?? null,
        harga: input.harga.toFixed(2),
        ...(stokDiubah ? { stok: input.stok } : {}),
        ...(fotoKey !== undefined ? { foto: fotoKey } : {}),
        updatedAt: sql`SYSDATETIME()`,
      })
      .output()
      .where(
        and(
          eq(products.id, id),
          stokDiubah && input.stokAwal !== undefined ? eq(products.stok, input.stokAwal) : undefined,
        ),
      );
    return rows[0];
  }

  /**
   * TSD #16 (produk: D atau U status): produk yang belum pernah dipesan dihapus permanen;
   * produk yang sudah ada di ORDER_ITEMS diarsipkan (status = 'arsip') supaya riwayat
   * pesanan dan harga satuannya tetap utuh. Keduanya mengosongkan produk dari keranjang.
   */
  async deleteOrArchive(id: number): Promise<'deleted' | 'archived' | 'missing'> {
    const db = await getDb();
    return db.transaction(async (tx) => {
      const orderRows = await tx
        .select({ id: orderItems.id })
        .from(orderItems)
        .where(eq(orderItems.productId, id))
        .orderBy(asc(orderItems.id))
        .offset(0)
        .fetch(1);

      await tx.delete(cartItems).where(eq(cartItems.productId, id));

      if (orderRows.length > 0) {
        const archivedRows = await tx
          .update(products)
          .set({ status: 'arsip', updatedAt: sql`SYSDATETIME()` })
          .output()
          .where(and(eq(products.id, id), eq(products.status, 'aktif')));
        return archivedRows.length > 0 ? 'archived' : 'missing';
      }

      const deletedRows = await tx
        .delete(products)
        .output()
        .where(eq(products.id, id));
      return deletedRows.length > 0 ? 'deleted' : 'missing';
    });
  }
}
