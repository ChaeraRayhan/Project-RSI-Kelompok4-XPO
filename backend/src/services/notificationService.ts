import { NotFoundError } from '../errors/NotFoundError.ts';
import {
  NotificationNotFoundError,
  NotificationRepository,
} from '../repositories/notificationRepository.ts';
import type { NotificationListQuery } from '../validators/notificationValidator.ts';
import { buildMeta } from '../utils/response.ts';

export class NotificationService {
  constructor(
    private readonly notificationRepository: NotificationRepository =
      new NotificationRepository(),
  ) {}

  async list(userId: number, query: NotificationListQuery) {
    const result = await this.notificationRepository.findMany(userId, query);
    return {
      data: result.rows.map((notification) => ({
        id: notification.id,
        orderId: notification.orderId,
        pesan: notification.pesan,
        dibaca: Boolean(notification.sudahDibaca),
        waktu: notification.createdAt,
      })),
      meta: buildMeta(query.page, query.limit, result.total),
      unreadCount: result.unreadCount,
    };
  }

  async markRead(userId: number, notificationId: number) {
    try {
      await this.notificationRepository.markRead(userId, notificationId);
      return { id: notificationId, sudahDibaca: true as const };
    } catch (error) {
      if (error instanceof NotificationNotFoundError) {
        throw new NotFoundError('Notifikasi tidak ditemukan');
      }
      throw error;
    }
  }
}
