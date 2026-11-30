import type { users } from '../db/schema.ts';

export type UserRole = typeof users.$inferSelect.role;