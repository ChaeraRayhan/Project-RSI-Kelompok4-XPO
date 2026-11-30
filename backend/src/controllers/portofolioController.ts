import type { Request, Response } from 'express';
import { getUser } from '../middlewares/auth.ts';
import { getValidated } from '../middlewares/validate.ts';
import { PortfolioService } from '../services/portfolioService.ts';
import { sendSuccess } from '../utils/response.ts';
import type { PortfolioInput, PortfolioListQuery } from '../validators/portfolioValidator.ts';

// TSD endpoint #17–#21: modul portofolio.
export class PortofolioController {
  constructor(private readonly portfolioService: PortfolioService = new PortfolioService()) {}

  list = async (_req: Request, res: Response): Promise<void> => {
    const result = await this.portfolioService.list(getValidated<PortfolioListQuery>(res, 'query'));
    sendSuccess(res, 200, result.data, 'Daftar portofolio berhasil diambil', result.meta);
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: number }>(res, 'params');
    const portfolio = await this.portfolioService.getById(id);
    sendSuccess(res, 200, portfolio, 'Detail portofolio berhasil diambil');
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const portfolio = await this.portfolioService.create(
      getUser(req),
      getValidated<PortfolioInput>(res, 'body'),
      req.uploadedImage,
    );
    sendSuccess(res, 201, portfolio, 'Portofolio berhasil disimpan');
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: number }>(res, 'params');
    const portfolio = await this.portfolioService.update(
      getUser(req),
      id,
      getValidated<PortfolioInput>(res, 'body'),
      req.uploadedImage,
    );
    sendSuccess(res, 200, portfolio, 'Portofolio berhasil disimpan');
  };

  delete = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: number }>(res, 'params');
    await this.portfolioService.delete(getUser(req), id);
    sendSuccess(res, 200, null, 'Portofolio berhasil dihapus');
  };
}
