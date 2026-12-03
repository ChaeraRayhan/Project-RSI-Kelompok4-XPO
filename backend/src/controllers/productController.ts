import type { Request, Response } from 'express';
import { getUser } from '../middlewares/auth.ts';
import { getValidated } from '../middlewares/validate.ts';
import { ProductService } from '../services/productService.ts';
import type { ProductInput, ProductUpdateInput, ProductListQuery } from '../validators/productValidator.ts';
import { sendSuccess } from '../utils/response.ts';

export class ProductController {
  constructor(private readonly productService: ProductService = new ProductService()) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const result = await this.productService.list(
      getValidated<ProductListQuery>(res, 'query'),
      req.user,
    );
    sendSuccess(res, 200, result.data, 'Daftar produk berhasil diambil', result.meta);
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: number }>(res, 'params');
    const product = await this.productService.getById(id, req.user);
    sendSuccess(res, 200, product, 'Detail produk berhasil diambil');
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const product = await this.productService.create(
      getUser(req),
      getValidated<ProductInput>(res, 'body'),
      req.uploadedImage,
    );
    sendSuccess(res, 201, product, 'Produk berhasil disimpan');
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: number }>(res, 'params');
    const product = await this.productService.update(
      getUser(req),
      id,
      getValidated<ProductUpdateInput>(res, 'body'),
      req.uploadedImage,
    );
    sendSuccess(res, 200, product, 'Produk berhasil disimpan');
  };

  delete = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: number }>(res, 'params');
    await this.productService.delete(getUser(req), id);
    sendSuccess(res, 200, null, 'Produk berhasil dihapus');
  };
}
