import { Router } from 'express';
import { NotificationController } from '../controllers/notificationController.ts';
import { authenticate, authorize } from '../middlewares/auth.ts';
import { validate } from '../middlewares/validate.ts';
import {
  notificationIdParamsSchema,
  notificationListQuerySchema,
} from '../validators/notificationValidator.ts';

const notificationRouter = Router();
const notificationController = new NotificationController();

notificationRouter.use(authenticate, authorize('customer', 'super_admin'));
notificationRouter.get(
  '/',
  validate(notificationListQuerySchema, 'query'),
  notificationController.list,
);
notificationRouter.patch(
  '/:id/read',
  validate(notificationIdParamsSchema, 'params'),
  notificationController.markRead,
);

export { notificationRouter };