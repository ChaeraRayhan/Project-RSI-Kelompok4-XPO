import { AppError } from '../errors/AppError.ts';
import { NotFoundError } from '../errors/NotFoundError.ts';
import { AuditLogRepository } from '../repositories/auditlogRepository.ts';
import {
  CartEmptyError,
  OrderNotFoundError,
  OrderNotPaidError,
  OrderPrintFileMissingError,
  OrderProductUnavailableError,
  OrderRepository,
  OrderStatusConflictError,
  OrderStateConflictError,
  OrderStockConflictError,
} from '../repositories/orderRepository.ts';
import type { AuthUser } from '../utils/jwt.ts';
import { buildMeta } from '../utils/response.ts';
import {
  cancellableStatusesFor,
  isStaffRole,
  isValidOrderTransition,
  type OrderStatusValue,
} from './orderStatusRules.ts';
import type {
  CancelOrderInput,
  CreateOrderInput,
  OrderListQuery,
  UpdateOrderStatusInput,
} from '../validators/orderValidator.ts';

type OrderWithTotal = { totalHarga: string | number };

export class OrderService {
  constructor(
    private readonly orderRepository: OrderRepository = new OrderRepository(),
    private readonly auditLogRepository: AuditLogRepository = new AuditLogRepository(),
  ) {}

  private toOrderDto<T extends OrderWithTotal>(order: T) {
    return { ...order, totalHarga: Number(order.totalHarga) };
  }

  /**
   * Admin dan Super Admin melihat seluruh pesanan; customer hanya miliknya.
   * Super Admin juga bisa bertransaksi sebagai customer, sehingga pesanannya
   * sendiri tetap tampil di daftar yang sama.
   */
  private canViewAllOrders(user: AuthUser): boolean {
    return user.role === 'admin' || user.role === 'super_admin';
  }

  private toOrderDetailDto<
    T extends OrderWithTotal & {
      items: Array<{ hargaSatuan: string | number; qty: number }>;
      pembayaran?: {
        id: number;
        metode: string;
        status: string;
        catatan: string | null;
        createdAt: Date | null;
      } | null;
    },
  >(order: T) {
    return {
      ...this.toOrderDto(order),
      pembayaran: order.pembayaran ?? null,
      items: order.items.map((item) => {
        const hargaSatuan = Number(item.hargaSatuan);
        const subtotalCents = Math.round(hargaSatuan * 100) * item.qty;
        return {
          ...item,
          hargaSatuan,
          subtotal: subtotalCents / 100,
        };
      }),
    };
  }

  async create(user: AuthUser, input: CreateOrderInput) {
    try {
      const order = await this.orderRepository.createFromCart(
        user.id,
        input.metodePengambilan,
        input.metodePengambilan === 'kirim' ? input.alamatKirim ?? null : null,
        (transaction, createdOrder) =>
          this.auditLogRepository.log(
            {
              userId: user.id,
              action: 'ORDER_CREATE',
              targetTable: 'ORDERS',
              targetId: createdOrder.id,
              metadata: {
                nomorPesanan: createdOrder.nomorPesanan,
                totalHarga: Number(createdOrder.totalHarga),
              },
            },
            transaction,
          ),
        input.catatan ?? null,
      );
      return this.toOrderDetailDto(order);
    } catch (error) {
      if (error instanceof CartEmptyError) {
        throw new AppError(422, 'Alamat pengiriman atau keranjang kosong', null, 'ERR-VAL-01');
      }
      if (error instanceof OrderStockConflictError) {
        throw new AppError(409, 'Maaf, stok produk tidak mencukupi.', null, 'ERR-PSN-01');
      }
      if (error instanceof OrderProductUnavailableError) {
        throw new AppError(409, error.message, null, 'ERR-PSN-01');
      }
      throw error;
    }
  }

  async list(user: AuthUser, query: OrderListQuery) {
    const userId = this.canViewAllOrders(user) ? undefined : user.id;
    const result = await this.orderRepository.findMany(userId, query);
    // Nama pemesan hanya untuk staf.
    const isStaff = this.canViewAllOrders(user);
    return {
      data: result.rows.map(({ namaCustomer, ...order }) => ({
        ...this.toOrderDto(order),
        ...(isStaff ? { namaCustomer } : {}),
      })),
      meta: buildMeta(query.page, query.limit, Number(result.total)),
    };
  }

  async getById(user: AuthUser, orderId: number) {
    const userId = this.canViewAllOrders(user) ? undefined : user.id;
    const order = await this.orderRepository.findById(orderId, userId);
    if (!order) throw new NotFoundError('Pesanan tidak ditemukan');
    return this.toOrderDetailDto(order);
  }

  async updateStatus(user: AuthUser, orderId: number, input: UpdateOrderStatusInput) {
    try {
      const order = await this.orderRepository.updateStatus(
        orderId,
        user.id,
        input,
        (transaction, from, to, targetId) =>
          this.auditLogRepository.log(
            {
              userId: user.id,
              action: 'ORDER_STATUS_UPDATE',
              targetTable: 'ORDERS',
              targetId,
              metadata: { from, to },
            },
            transaction,
          ),
        (from: OrderStatusValue, to: OrderStatusValue, metode) =>
          isValidOrderTransition(from, to, metode),
      );
      return {
        id: order.id,
        nomorPesanan: order.nomorPesanan,
        status: order.status,
      };
    } catch (error) {
      if (error instanceof OrderNotFoundError) {
        throw new NotFoundError('Pesanan tidak ditemukan', 'ERR-NTF-01');
      }
      if (error instanceof OrderPrintFileMissingError) {
        throw new AppError(
          409,
          `Foto cetak belum diunggah pelanggan untuk: ${error.produk.join(', ')}.`,
          null,
          'ERR-STS-04',
        );
      }
      if (error instanceof OrderNotPaidError) {
        throw new AppError(409, 'Pesanan belum lunas.', null, 'ERR-STS-03');
      }
      if (error instanceof OrderStatusConflictError) {
        throw new AppError(409, error.message, null, 'ERR-STS-01');
      }
      throw error;
    }
  }

  async tracking(user: AuthUser, orderId: number) {
    const userId = this.canViewAllOrders(user) ? undefined : user.id;
    const order = await this.orderRepository.findTracking(orderId, userId);
    if (!order) throw new NotFoundError('Pesanan tidak ditemukan');
    const riwayat = order.history.map((entry) => ({
      status: entry.status,
      catatan: entry.catatan,
      waktu: entry.waktu,
      ...(user.role === 'customer'
        ? {}
        : { oleh: entry.updatedBy === null ? 'Sistem' : entry.namaPetugas ?? 'Sistem' }),
    }));
    return {
      nomorPesanan: order.nomorPesanan,
      statusSaatIni: order.status,
      metodePengambilan: order.metodePengambilan,
      riwayat,
    };
  }

  /**
   * TSD #30 / sp_cancel_order: Customer membatalkan pesanannya sendiri saat
   * menunggu_pembayaran atau diterima. Admin dan Super Admin dapat membatalkan
   * pesanan mana pun sampai status dikemas.
   */
  async cancel(user: AuthUser, orderId: number, input: CancelOrderInput) {
    const allowedStatuses = cancellableStatusesFor(user.role);
    try {
      const canceled = await this.orderRepository.cancelOrder(
        orderId,
        { id: user.id, ownOnly: !isStaffRole(user.role) },
        input.alasan,
        (transaction, order) =>
          this.auditLogRepository.log(
            {
              userId: user.id,
              action: 'ORDER_CANCEL',
              targetTable: 'ORDERS',
              targetId: order.id,
              metadata: {
                nomorPesanan: order.nomorPesanan,
                alasan: input.alasan,
                statusSebelum: order.statusSebelum,
                olehRole: user.role,
                perluRefund: order.perluRefund,
              },
            },
            transaction,
          ),
        allowedStatuses,
      );
      const detail = await this.orderRepository.findById(
        canceled.id,
        this.canViewAllOrders(user) ? undefined : user.id,
      );
      if (!detail) throw new NotFoundError('Pesanan tidak ditemukan.', 'ERR-BTL-02');
      return { ...this.toOrderDetailDto(detail), perluRefund: canceled.perluRefund };
    } catch (error) {
      if (error instanceof OrderNotFoundError) {
        throw new NotFoundError('Pesanan tidak ditemukan.', 'ERR-BTL-02');
      }
      if (error instanceof OrderStateConflictError) {
        const batas = isStaffRole(user.role) ? 'dikirim/siap diambil' : 'diproses';
        throw new AppError(
          409,
          `Pesanan sudah ${batas} dan tidak dapat dibatalkan.`,
          null,
          'ERR-BTL-01',
        );
      }
      throw error;
    }
  }
}
