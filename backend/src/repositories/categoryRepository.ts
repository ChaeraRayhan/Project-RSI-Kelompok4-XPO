import { asc, eq, sql } from 'drizzle-orm';
import { getDb } from '../db/index.ts';
import { categories, portfolios, products } from '../db/schema.ts';

export class CategoryRepository {
  async findAll() {
    const db = await getDb();
    return db.select().from(categories).orderBy(asc(categories.nama), asc(categories.id));
  }

  async findById(id: number) {
    const db = await getDb();
    const rows = await db
      .select()
      .from(categories)
      .where(eq(categories.id, id))
      .orderBy(asc(categories.id))
      .offset(0)
      .fetch(1);
    return rows[0];
  }

  async findByName(nama: string) {
    const db = await getDb();
    const rows = await db
      .select()
      .from(categories)
      .where(eq(categories.nama, nama))
      .orderBy(asc(categories.id))
      .offset(0)
      .fetch(1);
    return rows[0];
  }

  async findByNameExcludingId(nama: string, id: number) {
    const db = await getDb();
    const rows = await db
      .select()
      .from(categories)
      .where(sql`${categories.nama} = ${nama} AND ${categories.id} <> ${id}`)
      .orderBy(asc(categories.id))
      .offset(0)
      .fetch(1);
    return rows[0];
  }

  async create(nama: string, deskripsi: string | null = null) {
    const db = await getDb();
    const rows = await db.insert(categories).output().values({ nama, deskripsi });
    return rows[0];
  }

  async update(id: number, nama: string, deskripsi: string | null = null) {
    const db = await getDb();
    const rows = await db
      .update(categories)
      .set({ nama, deskripsi })
      .output()
      .where(eq(categories.id, id));
    return rows[0];
  }

  async deleteIfUnused(id: number): Promise<'deleted' | 'missing' | 'in_use'> {
    const db = await getDb();

    return db.transaction(async (tx) => {
      const productRows = await tx
        .select({ id: products.id })
        .from(products)
        .where(eq(products.categoryId, id))
        .orderBy(asc(products.id))
        .offset(0)
        .fetch(1);
      if (productRows.length > 0) return 'in_use';

      // PORTFOLIOS.category_id juga FK ke CATEGORIES.
      const portfolioRows = await tx
        .select({ id: portfolios.id })
        .from(portfolios)
        .where(eq(portfolios.categoryId, id))
        .orderBy(asc(portfolios.id))
        .offset(0)
        .fetch(1);
      if (portfolioRows.length > 0) return 'in_use';

      const deletedRows = await tx
        .delete(categories)
        .output()
        .where(eq(categories.id, id));
      return deletedRows.length > 0 ? 'deleted' : 'missing';
    });
  }
}
