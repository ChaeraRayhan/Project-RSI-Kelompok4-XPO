import { Router } from 'express';
import { OrderController } from '../controllers/orderController.ts';
import { PaymentController } from '../controllers/paymentController.ts';
import { PrintFileController } from '../controllers/printFileController.ts';
import { env } from '../config/env.ts';
import { authenticate, authorize } from '../middlewares/auth.ts';
import {
  imageUpload,
  PAYMENT_UPLOAD_CODES,
  PRINT_UPLOAD_CODES,
  validateImageContent,
} from '../middlewares/upload.ts';
import { requireOperatingHoursForCustomer } from '../middlewares/operatingHours.ts';
import { validate } from '../middlewares/validate.ts';
import {
  cancelOrderSchema,
  createOrderSchema,
  orderIdParamsSchema,
  orderListQuerySchema,
  updateOrderStatusSchema,
} from '../validators/orderValidator.ts';
import { uploadPrintFileSchema } from '../validators/printFileValidator.ts';
import { createPaymentSchema } from '../validators/paymentValidator.ts';

const orderRouter = Router();
const orderController = new OrderController();
const paymentController = new PaymentController();
const printFileController = new PrintFileController();

orderRouter.use(authenticate);
orderRouter.post(
  '/',
  authorize('customer', 'super_admin'),
  requireOperatingHoursForCustomer,
  validate(createOrderSchema, 'body', {
    fields: { metodePengambilan: 'ERR-PSN-04' },
    messages: { 'ERR-PSN-04': 'Pilih metode pengambilan (kirim atau ambil).' },
  }),
  orderController.create,
);
orderRouter.get('/', validate(orderListQuerySchema, 'query'), orderController.list);
orderRouter.get('/:id', validate(orderIdParamsSchema, 'params'), orderController.getById);
orderRouter.get(
  '/:id/tracking',
  validate(orderIdParamsSchema, 'params'),
  orderController.tracking,
);
orderRouter.post(
  '/:id/payment',
  authorize('customer', 'super_admin'),
  validate(orderIdParamsSchema, 'params'),
  imageUpload('bukti_pembayaran', env.upload.maxPrintFileMb, PAYMENT_UPLOAD_CODES),
  validateImageContent,
  validate(createPaymentSchema, 'body', {
    invalid: 'ERR-PAY-03',
    messages: { 'ERR-PAY-03': 'Metode dan bukti pembayaran wajib diisi.' },
  }),
  paymentController.upload,
);
orderRouter.post(
  '/:id/files',
  authorize('customer', 'super_admin'),
  validate(orderIdParamsSchema, 'params'),
  imageUpload('file_foto', env.upload.maxPrintFileMb, PRINT_UPLOAD_CODES),
  validateImageContent,
  validate(uploadPrintFileSchema, 'body', {
    invalid: 'ERR-UFT-03',
    messages: { 'ERR-UFT-03': 'Lengkapi jenis layanan dan spesifikasi cetak.' },
  }),
  printFileController.upload,
);
orderRouter.patch(
  '/:id/status',
  authorize('admin', 'super_admin'),
  validate(orderIdParamsSchema, 'params'),
  validate(updateOrderStatusSchema, 'body', {
    fields: { status: 'ERR-STS-01' },
  }),
  orderController.updateStatus,
);
// TSD #30 + sp_cancel_order: Customer (milik sendiri); Admin dan Super Admin (semua pesanan).
orderRouter.patch(
  '/:id/cancel',
  authorize('customer', 'admin', 'super_admin'),
  validate(orderIdParamsSchema, 'params'),
  validate(cancelOrderSchema, 'body', {
    invalid: 'ERR-BTL-04',
    messages: { 'ERR-BTL-04': 'Alasan pembatalan wajib diisi.' },
  }),
  orderController.cancel,
);

export { orderRouter };