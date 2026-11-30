import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { getDb } from '../db/index.ts';
import { categories, portfolios } from '../db/schema.ts';

export interface PortfolioFilter {
  categoryId?: number;
  page: number;
  limit: number;
}

const portfolioColumns = {
  id: portfolios.id,
  judul: portfolios.judul,
  categoryId: portfolios.categoryId,
  namaKategori: categories.nama,
  deskripsi: portfolios.deskripsi,
  foto: portfolios.foto,
  createdAt: portfolios.createdAt,
  updatedAt: portfolios.updatedAt,
};

export class PortfolioRepository {
  async findMany(filter: PortfolioFilter) {
    const db = await getDb();
    const where = filter.categoryId !== undefined ? eq(portfolios.categoryId, filter.categoryId) : undefined;
    const [rows, countRows] = await Promise.all([
      db
        .select(portfolioColumns)
        .from(portfolios)
        .innerJoin(categories, eq(portfolios.categoryId, categories.id))
        .where(where)
        .orderBy(desc(portfolios.createdAt), desc(portfolios.id))
        .offset((filter.page - 1) * filter.limit)
        .fetch(filter.limit),
      db.select({ total: sql<number>`count(1)` }).from(portfolios).where(where),
    ]);
    return { rows, total: Number(countRows[0]?.total ?? 0) };
  }

  async findById(id: number) {
    const db = await getDb();
    const rows = await db
      .select(portfolioColumns)
      .from(portfolios)
      .innerJoin(categories, eq(portfolios.categoryId, categories.id))
      .where(eq(portfolios.id, id))
      .orderBy(asc(portfolios.id))
      .offset(0)
      .fetch(1);
    return rows[0];
  }

  async categoryExists(categoryId: number): Promise<boolean> {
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

  async create(values: { judul: string; categoryId: number; deskripsi: string | null; foto: string }) {
    const db = await getDb();
    const rows = await db.insert(portfolios).output().values(values);
    return rows[0];
  }

  async update(
    id: number,
    values: { judul: string; categoryId: number; deskripsi: string | null; foto?: string },
  ) {
    const db = await getDb();
    const rows = await db
      .update(portfolios)
      .set({
        judul: values.judul,
        categoryId: values.categoryId,
        deskripsi: values.deskripsi,
        ...(values.foto !== undefined ? { foto: values.foto } : {}),
        updatedAt: sql`SYSDATETIME()`,
      })
      .output()
      .where(eq(portfolios.id, id));
    return rows[0];
  }

  async delete(id: number): Promise<boolean> {
    const db = await getDb();
    const rows = await db.delete(portfolios).output().where(eq(portfolios.id, id));
    return rows.length > 0;
  }

  async countWithCategory(categoryId: number): Promise<number> {
    const db = await getDb();
    const rows = await db
      .select({ total: sql<number>`count(1)` })
      .from(portfolios)
      .where(and(eq(portfolios.categoryId, categoryId)));
    return Number(rows[0]?.total ?? 0);
  }
}
