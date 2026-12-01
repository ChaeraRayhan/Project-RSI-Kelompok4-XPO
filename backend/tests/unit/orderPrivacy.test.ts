import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { OrderRepository } from '../../src/repositories/orderRepository.ts';
import { OrderService } from '../../src/services/orderService.ts';
import type { AuthUser } from '../../src/utils/jwt.ts';

const userOf = (role: AuthUser['role']): AuthUser => ({ id: 7, nama: 'Uji', email: 'uji@example.test', role });

function serviceWithSpy() {
  const calls: Array<number | undefined> = [];
  const repository = {
    findMany: async (userId: number | undefined) => {
      calls.push(userId);
      return { rows: [{ id: 1, totalHarga: '3000.00', namaCustomer: 'Budi' }], total: 1 };
    },
    findById: async (_orderId: number, userId?: number) => {
      calls.push(userId);
      return { id: 1, totalHarga: '3000.00', items: [] };
    },
  } as unknown as OrderRepository;
  return { service: new OrderService(repository), calls };
}

const query = { page: 1, limit: 10 };

test('nama pemesan di daftar pesanan hanya dikirim ke staf', async () => {
  for (const role of ['admin', 'super_admin'] as const) {
    const { service } = serviceWithSpy();
    const result = await service.list(userOf(role), query);
    assert.equal((result.data[0] as { namaCustomer?: string }).namaCustomer, 'Budi');
  }
  const { service } = serviceWithSpy();
  const result = await service.list(userOf('customer'), query);
  assert.equal('namaCustomer' in result.data[0]!, false);
});

test('customer selalu dibatasi ke pesanannya sendiri, sehingga kontak pemesan tidak ikut', async () => {
  const { service, calls } = serviceWithSpy();
  await service.list(userOf('customer'), query);
  await service.getById(userOf('customer'), 1);
  assert.deepEqual(calls, [7, 7]);
});
