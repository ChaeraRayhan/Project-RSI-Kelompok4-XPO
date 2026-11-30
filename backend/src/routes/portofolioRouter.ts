import { Router } from 'express';
import { PortofolioController } from '../controllers/portofolioController.ts';
import { env } from '../config/env.ts';
import { authenticate, authorize } from '../middlewares/auth.ts';
import { CATALOG_UPLOAD_CODES, imageUpload, validateImageContent } from '../middlewares/upload.ts';
import { validate } from '../middlewares/validate.ts';
import {
  portfolioIdParamsSchema,
  portfolioInputSchema,
  portfolioListQuerySchema,
} from '../validators/portfolioValidator.ts';

const portofolioRouter = Router();
const portofolioController = new PortofolioController();

// TSD #17–#18: publik.
portofolioRouter.get(
  '/',
  validate(portfolioListQuerySchema, 'query'),
  portofolioController.list,
);
portofolioRouter.get(
  '/:id',
  validate(portfolioIdParamsSchema, 'params'),
  portofolioController.getById,
);

// TSD #19–#21: Admin dan Super Admin. Gambar memakai field `gambar`.
portofolioRouter.post(
  '/',
  authenticate,
  authorize('admin', 'super_admin'),
  imageUpload('gambar', env.upload.maxPortfolioMb, CATALOG_UPLOAD_CODES),
  validateImageContent,
  validate(portfolioInputSchema, 'body', { invalid: 'ERR-UGP-04' }),
  portofolioController.create,
);
portofolioRouter.put(
  '/:id',
  authenticate,
  authorize('admin', 'super_admin'),
  validate(portfolioIdParamsSchema, 'params'),
  imageUpload('gambar', env.upload.maxPortfolioMb, CATALOG_UPLOAD_CODES),
  validateImageContent,
  validate(portfolioInputSchema, 'body', { invalid: 'ERR-UGP-04' }),
  portofolioController.update,
);
portofolioRouter.delete(
  '/:id',
  authenticate,
  authorize('admin', 'super_admin'),
  validate(portfolioIdParamsSchema, 'params'),
  portofolioController.delete,
);

export { portofolioRouter };
