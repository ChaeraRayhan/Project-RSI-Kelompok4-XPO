import { Router } from 'express';
import { PaymentController } from '../controllers/paymentController.ts';
import { authenticate, authorize } from '../middlewares/auth.ts';
import { validate } from '../middlewares/validate.ts';
import {
  paymentIdParamsSchema,
  paymentListQuerySchema,
  verifyPaymentSchema,
} from '../validators/paymentValidator.ts';

const paymentRouter = Router();
const paymentController = new PaymentController();

paymentRouter.use(authenticate);
paymentRouter.get(
  '/',
  authorize('admin', 'super_admin'),
  validate(paymentListQuerySchema, 'query'),
  paymentController.list,
);
paymentRouter.patch(
  '/:id/verify',
  authorize('admin', 'super_admin'),
  validate(paymentIdParamsSchema, 'params'),
  validate(verifyPaymentSchema, 'body', {
    fields: { catatan: 'ERR-VER-04' },
    messages: { 'ERR-VER-04': 'Alasan penolakan wajib diisi.' },
  }),
  paymentController.verify,
);
paymentRouter.get(
  '/:id/proof',
  authorize('admin', 'super_admin', 'customer'),
  validate(paymentIdParamsSchema, 'params'),
  paymentController.proof,
);

export { paymentRouter };