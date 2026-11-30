import type { Request, Response } from 'express';
import { getUser } from '../middlewares/auth.ts';
import { getValidated } from '../middlewares/validate.ts';
import { OrderService } from '../services/orderService.ts';
import { sendSuccess } from '../utils/response.ts';
import type {
  CancelOrderInput,
  CreateOrderInput,
  OrderListQuery,
  UpdateOrderStatusInput,
} from '../validators/orderValidator.ts';

export class OrderController {
  constructor(private readonly orderService: OrderService = new OrderService()) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const order = await this.orderService.create(
      getUser(req),
      getValidated<CreateOrderInput>(res, 'body'),
    );
    sendSuccess(res, 201, order, 'Pesanan berhasil dibuat');
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const result = await this.orderService.list(
      getUser(req),
      getValidated<OrderListQuery>(res, 'query'),
    );
    sendSuccess(res, 200, result.data, 'Daftar pesanan berhasil diambil', result.meta);
  };

  getById = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: number }>(res, 'params');
    const order = await this.orderService.getById(getUser(req), id);
    sendSuccess(res, 200, order, 'Detail pesanan berhasil diambil');
  };

  tracking = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: number }>(res, 'params');
    const tracking = await this.orderService.tracking(getUser(req), id);
    sendSuccess(res, 200, tracking, 'Riwayat status berhasil diambil');
  };

  updateStatus = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: number }>(res, 'params');
    const input = getValidated<UpdateOrderStatusInput>(res, 'body');
    const order = await this.orderService.updateStatus(getUser(req), id, input);
    sendSuccess(res, 200, order, 'Status pesanan diperbarui');
  };

  cancel = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: number }>(res, 'params');
    const body = getValidated<CancelOrderInput>(res, 'body');
    const order = await this.orderService.cancel(getUser(req), id, body);
    sendSuccess(res, 200, order, 'Pesanan berhasil dibatalkan');
  };
}
