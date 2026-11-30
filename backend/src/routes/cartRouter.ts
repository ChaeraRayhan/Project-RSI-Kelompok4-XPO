import { Router } from 'express';
import { CartController } from '../controllers/cartController.ts';
import { authenticate, authorize } from '../middlewares/auth.ts';
import { validate } from '../middlewares/validate.ts';
import {
  addCartItemSchema,
  cartItemIdParamsSchema,
  updateCartItemSchema,
} from '../validators/cartValidator.ts';

const cartRouter = Router();
const cartController = new CartController();

cartRouter.use(authenticate, authorize('customer', 'super_admin'));
cartRouter.get('/', cartController.getCart);
cartRouter.post('/', validate(addCartItemSchema, 'body'), cartController.addItem);
cartRouter.put(
  '/:itemId',
  validate(cartItemIdParamsSchema, 'params'),
  validate(updateCartItemSchema, 'body'),
  cartController.updateItem,
);
cartRouter.delete(
  '/:itemId',
  validate(cartItemIdParamsSchema, 'params'),
  cartController.deleteItem,
);

export { cartRouter };
