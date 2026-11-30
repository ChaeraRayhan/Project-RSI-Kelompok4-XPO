import type { Request, Response } from 'express';
import { getUser } from '../middlewares/auth.ts';
import { getValidated } from '../middlewares/validate.ts';
import { NotificationService } from '../services/notificationService.ts';
import { sendSuccess } from '../utils/response.ts';
import type { NotificationListQuery } from '../validators/notificationValidator.ts';

export class NotificationController {
  constructor(
    private readonly notificationService: NotificationService = new NotificationService(),
  ) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const result = await this.notificationService.list(
      getUser(req).id,
      getValidated<NotificationListQuery>(res, 'query'),
    );
    sendSuccess(res, 200, result.data, 'Daftar notifikasi berhasil diambil', result.meta);
  };

  markRead = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: number }>(res, 'params');
    const notification = await this.notificationService.markRead(getUser(req).id, id);
    sendSuccess(res, 200, notification, 'Notifikasi ditandai sudah dibaca');
  };
}
