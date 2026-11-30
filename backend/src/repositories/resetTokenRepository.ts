import { and, eq } from 'drizzle-orm';
import { getDb } from '../db/index.ts';
import { passwordResetTokens } from '../db/schema.ts';

export class ResetTokenRepository {
  // Mematikan semua token aktif milik user (sebelum membuat yang baru, dan setelah reset berhasil).
  async invalidateAllForUser(userId: number): Promise<void> {
    const db = await getDb();
    await db
      .update(passwordResetTokens)
      .set({ used: true })
      .where(and(eq(passwordResetTokens.userId, userId), eq(passwordResetTokens.used, false)));
  }

  // Yang disimpan adalah HASH token, bukan token aslinya.
  async create(userId: number, tokenHash: string, expiresAt: Date): Promise<void> {
    const db = await getDb();
    await db.insert(passwordResetTokens).values({ userId, tokenHash, expiresAt, used: false });
  }

  async findByHash(tokenHash: string) {
    const db = await getDb();
    const rows = await db
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.tokenHash, tokenHash));
    return rows[0];
  }
}