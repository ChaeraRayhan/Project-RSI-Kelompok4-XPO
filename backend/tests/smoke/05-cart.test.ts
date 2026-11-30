import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { ProductRepository } from '../../src/repositories/productRepository.ts';
import { api, jsonBody, loginAs, uniqueName } from './helpers.ts';

let adminToken: string | undefined;
let categoryId: number | undefined;
let productId: number | undefined;

after(async () => {
  if (!adminToken) return;
  if (productId) {
    const result = await api('DELETE', `/api/v1/products/${productId}`, {
      token: adminToken,
    });
    assert.ok([200, 404].includes(result.status));
  }
  if (categoryId) {
    const result = await api('DELETE', `/api/v1/categories/${categoryId}`, {
      token: adminToken,
    });
    assert.ok([200, 404].includes(result.status));
  }
});

test('cart: customer and super admin ownership, quantity, totals and stock bounds', async () => {
  adminToken = await loginAs('admin@gmail.com');
  const stivenToken = await loginAs('stiven@gmail.com');
  const oliviaToken = await loginAs('olivia@gmail.com');
  const superAdminToken = await loginAs('superadmin@gmail.com');

  const category = await api('POST', '/api/v1/categories', {
    token: adminToken,
    json: { nama: uniqueName('CART-CATEGORY') },
  });
  assert.equal(category.status, 201);
  categoryId = (jsonBody(category).data as { id: number }).id;

  // Produk dibuat lewat repository agar tes ini tidak bergantung pada MinIO.
  const product = await new ProductRepository().create(
    {
      nama: uniqueName('CART-PRODUCT'),
      harga: 1250.5,
      stok: 3,
      categoryId,
    },
    null,
  );
  assert.ok(product);
  productId = product.id;

  const guest = await api('GET', '/api/v1/cart');
  assert.equal(guest.status, 401);
  const adminDenied = await api('GET', '/api/v1/cart', { token: adminToken });
  assert.equal(adminDenied.status, 403);
  const superAdminCart = await api('GET', '/api/v1/cart', { token: superAdminToken });
  assert.equal(superAdminCart.status, 200);

  const unknownProduct = await api('POST', '/api/v1/cart', {
    token: stivenToken,
    json: { productId: 999999999, qty: 1 },
  });
  assert.equal(unknownProduct.status, 404);

  const added = await api('POST', '/api/v1/cart', {
    token: stivenToken,
    json: { productId, qty: 2 },
  });
  assert.equal(added.status, 201);
  let items = (jsonBody(added).data as { items: Array<{
    id: number;
    product: { id: number; harga: number; fotoUrl: string | null };
    qty: number;
    subtotal: number;
  }> }).items;
  assert.equal(items.length, 1);
  assert.equal(items[0]?.qty, 2);
  assert.equal(items[0]?.product.harga, 1250.5);
  assert.equal(items[0]?.subtotal, 2501);
  assert.equal(items[0]?.product.fotoUrl, null);
  const itemId = items[0]!.id;

  const addedAgain = await api('POST', '/api/v1/cart', {
    token: stivenToken,
    json: { productId, qty: 1 },
  });
  assert.equal(addedAgain.status, 201);
  items = (jsonBody(addedAgain).data as { items: typeof items }).items;
  assert.equal(items.length, 1);
  assert.equal(items[0]?.id, itemId);
  assert.equal(items[0]?.qty, 3);
  assert.equal((jsonBody(addedAgain).data as { total: number }).total, 3751.5);

  const overStock = await api('POST', '/api/v1/cart', {
    token: stivenToken,
    json: { productId, qty: 1 },
  });
  // TSD #23: stok tidak cukup = 409 ERR-PSN-01.
  assert.equal(overStock.status, 409);
  assert.equal(jsonBody(overStock).error_code, 'ERR-PSN-01');

  const foreignUpdate = await api('PUT', `/api/v1/cart/${itemId}`, {
    token: oliviaToken,
    json: { qty: 1 },
  });
  assert.equal(foreignUpdate.status, 404);
  const tooMany = await api('PUT', `/api/v1/cart/${itemId}`, {
    token: stivenToken,
    json: { qty: 4 },
  });
  assert.equal(tooMany.status, 409);
  assert.equal(jsonBody(tooMany).error_code, 'ERR-PSN-01');
  const update = await api('PUT', `/api/v1/cart/${itemId}`, {
    token: stivenToken,
    json: { qty: 1 },
  });
  assert.equal(update.status, 200);
  assert.equal(((jsonBody(update).data as { items: typeof items }).items[0]?.qty), 1);

  const foreignDelete = await api('DELETE', `/api/v1/cart/${itemId}`, {
    token: oliviaToken,
  });
  assert.equal(foreignDelete.status, 404);
  const deleted = await api('DELETE', `/api/v1/cart/${itemId}`, {
    token: stivenToken,
  });
  assert.equal(deleted.status, 200);
  const deletedAgain = await api('DELETE', `/api/v1/cart/${itemId}`, {
    token: stivenToken,
  });
  assert.equal(deletedAgain.status, 404);
});
