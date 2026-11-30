import { z } from 'zod';

export const addCartItemSchema = z
  .object({
    productId: z.number().int().positive(),
    qty: z.number().int().positive(),
  })
  .strict();

export const updateCartItemSchema = z
  .object({ qty: z.number().int().positive() })
  .strict();

export const cartItemIdParamsSchema = z
  .object({ itemId: z.coerce.number().int().positive() })
  .strict();

export type AddCartItemInput = z.infer<typeof addCartItemSchema>;
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;
