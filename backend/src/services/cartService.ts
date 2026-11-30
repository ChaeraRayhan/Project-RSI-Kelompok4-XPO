import { AppError } from '../errors/AppError.ts';
import { NotFoundError } from '../errors/NotFoundError.ts';
import { CartRepository } from '../repositories/cartRepository.ts';
import { StorageService } from './storageService.ts';
import type { AddCartItemInput, UpdateCartItemInput } from '../validators/cartValidator.ts';

function getSqlErrorNumber(error: unknown): number | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 5; depth += 1) {
    if (typeof current !== 'object' || current === null) return undefined;
    const number = (current as { number?: unknown }).number;
    if (typeof number === 'number') return number;
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}

export class CartService {
  constructor(
    private readonly cartRepository: CartRepository = new CartRepository(),
    private readonly storageService: StorageService = new StorageService(),
  ) {}

  async getCart(userId: number) {
    const items = await this.cartRepository.findUserItems(userId);
    let totalCents = 0;
    const data = items.map((item) => {
      const harga = Number(item.harga);
      const subtotalCents = Math.round(harga * 100) * item.qty;
      totalCents += subtotalCents;
      return {
        id: item.itemId,
        product: {
          id: item.productId,
          nama: item.nama,
          harga,
          fotoUrl: this.storageService.publicUrl(item.foto),
          stok: item.stok,
          tersedia: item.status === 'aktif',
        },
        qty: item.qty,
        subtotal: subtotalCents / 100,
      };
    });

    return { items: data, total: totalCents / 100 };
  }

  async addItem(userId: number, input: AddCartItemInput) {
    const product = await this.cartRepository.findProduct(input.productId);
    // Produk yang diarsipkan/nonaktif tidak bisa dibeli lagi (TSD #16: hapus = ubah status).
    if (!product || product.status !== 'aktif') throw new NotFoundError('Produk tidak ditemukan');

    let result: 'added' | 'stock_exceeded' | 'failed';
    try {
      result = await this.cartRepository.addItem(
        userId,
        input.productId,
        input.qty,
        product.stok,
      );
    } catch (error) {
      if (getSqlErrorNumber(error) !== 2627 && getSqlErrorNumber(error) !== 2601) {
        throw error;
      }
      result = await this.cartRepository.addItem(
        userId,
        input.productId,
        input.qty,
        product.stok,
      );
    }
    if (result === 'stock_exceeded') {
      throw new AppError(409, 'Maaf, stok produk tidak mencukupi.', null, 'ERR-PSN-01');
    }
    if (result === 'failed') throw new AppError(500, 'Produk gagal ditambahkan ke keranjang');

    return this.getCart(userId);
  }

  async updateItem(userId: number, itemId: number, input: UpdateCartItemInput) {
    const item = await this.cartRepository.findItemById(userId, itemId);
    if (!item) throw new NotFoundError('Item keranjang tidak ditemukan');
    if (item.status !== 'aktif') throw new NotFoundError('Produk tidak ditemukan');
    if (input.qty > item.stok) {
      throw new AppError(409, 'Maaf, stok produk tidak mencukupi.', null, 'ERR-PSN-01');
    }

    const updated = await this.cartRepository.updateItemQty(
      userId,
      itemId,
      input.qty,
      item.stok,
    );
    if (!updated) throw new NotFoundError('Item keranjang tidak ditemukan');

    return this.getCart(userId);
  }

  async deleteItem(userId: number, itemId: number): Promise<void> {
    const deleted = await this.cartRepository.deleteItem(userId, itemId);
    if (!deleted) throw new NotFoundError('Item keranjang tidak ditemukan');
  }
}
