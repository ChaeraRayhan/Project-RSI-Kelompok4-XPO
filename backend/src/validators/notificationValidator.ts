import { z } from 'zod';
import { paginated } from './common.ts';

export const notificationIdParamsSchema = z
  .object({ id: z.coerce.number().int().positive() })
  .strict();

// Query TSD endpoint 38: ?page=1&per_page=15
export const notificationListQuerySchema = paginated({
  unread: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
});

export type NotificationListQuery = z.infer<typeof notificationListQuerySchema>;
