import { Router } from 'express';
import { AdminController } from '../controllers/adminController.ts';
import { authenticate, authorize } from '../middlewares/auth.ts';
import { validate } from '../middlewares/validate.ts';
import {
  adminCreateUserSchema,
  adminDeleteUserSchema,
  adminLogsQuerySchema,
  adminUpdateUserSchema,
  adminUpdateUserStatusSchema,
  adminUserIdParamsSchema,
  adminUserListQuerySchema,
} from '../validators/adminValidator.ts';

const adminRouter = Router();
const adminController = new AdminController();

adminRouter.use(authenticate, authorize('super_admin'));
adminRouter.get(
  '/users',
  validate(adminUserListQuerySchema, 'query'),
  adminController.listUsers,
);
adminRouter.post(
  '/users',
  validate(adminCreateUserSchema, 'body', { invalid: 'ERR-ADM-02' }),
  adminController.createUser,
);
adminRouter.put(
  '/users/:id',
  validate(adminUserIdParamsSchema, 'params'),
  validate(adminUpdateUserSchema, 'body', { invalid: 'ERR-ADM-02' }),
  adminController.updateUser,
);
adminRouter.patch(
  '/users/:id/status',
  validate(adminUserIdParamsSchema, 'params'),
  validate(adminUpdateUserStatusSchema, 'body'),
  adminController.updateUserStatus,
);
adminRouter.delete(
  '/users/:id',
  validate(adminUserIdParamsSchema, 'params'),
  validate(adminDeleteUserSchema, 'body'),
  adminController.deleteUser,
);
adminRouter.get(
  '/logs',
  validate(adminLogsQuerySchema, 'query'),
  adminController.listLogs,
);
adminRouter.get('/dashboard', adminController.dashboard);

export { adminRouter };