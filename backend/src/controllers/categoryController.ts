import type { Request, Response } from 'express';
import { getUser } from '../middlewares/auth.ts';
import { getValidated } from '../middlewares/validate.ts';
import { CategoryService } from '../services/categoryService.ts';
import { sendSuccess } from '../utils/response.ts';
import type { CategoryInput } from '../validators/categoryValidator.ts';

export class CategoryController {
  constructor(private readonly categoryService: CategoryService = new CategoryService()) {}

  list = async (_req: Request, res: Response): Promise<void> => {
    const categories = await this.categoryService.list();
    sendSuccess(res, 200, categories, 'Daftar kategori berhasil diambil');
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const category = await this.categoryService.create(
      getUser(req),
      getValidated<CategoryInput>(res, 'body'),
    );
    sendSuccess(res, 201, category, 'Kategori berhasil disimpan');
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: number }>(res, 'params');
    const category = await this.categoryService.update(
      getUser(req),
      id,
      getValidated<CategoryInput>(res, 'body'),
    );
    sendSuccess(res, 200, category, 'Kategori berhasil diperbarui');
  };

  delete = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: number }>(res, 'params');
    await this.categoryService.delete(getUser(req), id);
    sendSuccess(res, 200, null, 'Kategori berhasil dihapus');
  };
}
