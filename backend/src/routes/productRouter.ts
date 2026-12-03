import { Router } from 'express';
import { ProductController } from '../controllers/productController.ts';
import { env } from '../config/env.ts';
import { authenticate, authorize, optionalAuthenticate } from '../middlewares/auth.ts';
import { CATALOG_UPLOAD_CODES, imageUpload, validateImageContent } from '../middlewares/upload.ts';
import { validate } from '../middlewares/validate.ts';
import {
  productIdParamsSchema,
  productInputSchema,
  productListQuerySchema,
  productUpdateSchema,
} from '../validators/productValidator.ts';

const productRouter = Router();
const productController = new ProductController();

productRouter.get(
  '/',
  optionalAuthenticate,
  validate(productListQuerySchema, 'query'),
  productController.list,
);
productRouter.get(
  '/:id',
  optionalAuthenticate,
  validate(productIdParamsSchema, 'params'),
  productController.getById,
);
productRouter.post(
  '/',
  authenticate,
  authorize('admin', 'super_admin'),
  imageUpload('gambar', env.upload.maxImageMb, CATALOG_UPLOAD_CODES),
  validateImageContent,
  validate(productInputSchema, 'body', { invalid: 'ERR-UGP-04' }),
  productController.create,
);
productRouter.put(
  '/:id',
  authenticate,
  authorize('admin', 'super_admin'),
  imageUpload('gambar', env.upload.maxImageMb, CATALOG_UPLOAD_CODES),
  validateImageContent,
  validate(productUpdateSchema, 'body', { invalid: 'ERR-UGP-04' }),
  validate(productIdParamsSchema, 'params'),
  productController.update,
);
productRouter.delete(
  '/:id',
  authenticate,
  authorize('admin', 'super_admin'),
  validate(productIdParamsSchema, 'params'),
  productController.delete,
);

export { productRouter };
