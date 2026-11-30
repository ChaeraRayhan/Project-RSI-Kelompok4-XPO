import { Router } from 'express';
import { PrintFileController } from '../controllers/printFileController.ts';
import { authenticate } from '../middlewares/auth.ts';
import { validate } from '../middlewares/validate.ts';
import { printFileIdParamsSchema } from '../validators/printFileValidator.ts';

const orderFileRouter = Router();
const printFileController = new PrintFileController();

orderFileRouter.use(authenticate);
orderFileRouter.get(
  '/:id',
  validate(printFileIdParamsSchema, 'params'),
  printFileController.get,
);

export { orderFileRouter };
