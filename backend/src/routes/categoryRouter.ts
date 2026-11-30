import { Router } from 'express';
import { CategoryController } from '../controllers/categoryController.ts';
import { authenticate, authorize } from '../middlewares/auth.ts';
import { validate } from '../middlewares/validate.ts';
import {
  categoryIdParamsSchema,
  categoryInputSchema,
} from '../validators/categoryValidator.ts';

const categoryRouter = Router();
const categoryController = new CategoryController();

categoryRouter.get('/', categoryController.list);
categoryRouter.post(
  '/',
  authenticate,
  authorize('admin', 'super_admin'),
  validate(categoryInputSchema, 'body'),
  categoryController.create,
);
categoryRouter.put(
  '/:id',
  authenticate,
  authorize('admin', 'super_admin'),
  validate(categoryIdParamsSchema, 'params'),
  validate(categoryInputSchema, 'body'),
  categoryController.update,
);
categoryRouter.delete(
  '/:id',
  authenticate,
  authorize('admin', 'super_admin'),
  validate(categoryIdParamsSchema, 'params'),
  categoryController.delete,
);

export { categoryRouter };