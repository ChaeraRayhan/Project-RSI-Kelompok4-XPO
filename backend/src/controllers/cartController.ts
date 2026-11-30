import type { Request, Response } from 'express';
import { getUser } from '../middlewares/auth.ts';
import { getValidated } from '../middlewares/validate.ts';
import { CartService } from '../services/cartService.ts';
import { sendSuccess } from '../utils/response.ts';
import type {
  AddCartItemInput,
  UpdateCartItemInput,
} from '../validators/cartValidator.ts';

export class CartController {
  constructor(private readonly cartService: CartService = new CartService()) {}

  getCart = async (req: Request, res: Response): Promise<void> => {
    const result = await this.cartService.getCart(getUser(req).id);
    sendSuccess(res, 200, result, 'Keranjang berhasil diambil');
  };

  addItem = async (req: Request, res: Response): Promise<void> => {
    const result = await this.cartService.addItem(
      getUser(req).id,
      getValidated<AddCartItemInput>(res, 'body'),
    );
    sendSuccess(res, 201, result, 'Produk ditambahkan ke keranjang');
  };

  updateItem = async (req: Request, res: Response): Promise<void> => {
    const { itemId } = getValidated<{ itemId: number }>(res, 'params');
    const result = await this.cartService.updateItem(
      getUser(req).id,
      itemId,
      getValidated<UpdateCartItemInput>(res, 'body'),
    );
    sendSuccess(res, 200, result, 'Jumlah diperbarui');
  };

  deleteItem = async (req: Request, res: Response): Promise<void> => {
    const { itemId } = getValidated<{ itemId: number }>(res, 'params');
    await this.cartService.deleteItem(getUser(req).id, itemId);
    sendSuccess(res, 200, null, 'Item dihapus dari keranjang');
  };
}
