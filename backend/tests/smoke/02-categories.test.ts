import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { ProductRepository } from '../../src/repositories/productRepository.ts';
import { api, jsonBody, loginAs, uniqueName } from './helpers.ts';

let adminToken: string | undefined;
let categoryIds: number[] = [];
let productId: number | undefined;

after(async () => {
  if (!adminToken) return;
  if (productId) {
    const productDelete = await api('DELETE', `/api/v1/products/${productId}`, {
      token: adminToken,
    });
    assert.ok([200, 404].includes(productDelete.status));
  }
  for (const id of categoryIds) {
    const deleted = await api('DELETE', `/api/v1/categories/${id}`, {
      token: adminToken,
    });
    assert.ok([200, 404].includes(deleted.status));
  }
});

test('categories: public list, role access, uniqueness, update and in-use delete protection', async () => {
  adminToken = await loginAs('admin@gmail.com');
  const customerToken = await loginAs('stiven@gmail.com');

  const list = await api('GET', '/api/v1/categories');
  assert.equal(list.status, 200);
  const rows = (jsonBody(list).data as Array<{ nama: string }>).map((item) => item.nama);
  assert.deepEqual(rows, [...rows].sort((a, b) => a.localeCompare(b)));

  const noToken = await api('POST', '/api/v1/categories', { json: { nama: uniqueName('CAT') } });
  assert.equal(noToken.status, 401);
  const denied = await api('POST', '/api/v1/categories', {
    token: customerToken,
    json: { nama: uniqueName('CAT') },
  });
  assert.equal(denied.status, 403);

  const firstName = uniqueName('CATEGORY');
  const secondName = uniqueName('CATEGORY');
  const first = await api('POST', '/api/v1/categories', {
    token: adminToken,
    json: { nama: `  ${firstName}  ` },
  });
  assert.equal(first.status, 201);
  const firstCategory = (jsonBody(first).data as { id: number; nama: string });
  categoryIds.push(firstCategory.id);
  assert.equal(firstCategory.nama, firstName);

  const second = await api('POST', '/api/v1/categories', {
    token: adminToken,
    json: { nama: secondName },
  });
  assert.equal(second.status, 201);
  const secondCategory = jsonBody(second).data as { id: number; nama: string };
  categoryIds.push(secondCategory.id);

  const duplicate = await api('POST', '/api/v1/categories', {
    token: adminToken,
    json: { nama: secondName },
  });
  assert.equal(duplicate.status, 409);

  const duplicateUpdate = await api('PUT', `/api/v1/categories/${firstCategory.id}`, {
    token: adminToken,
    json: { nama: secondName },
  });
  assert.equal(duplicateUpdate.status, 409);
  const missing = await api('PUT', '/api/v1/categories/999999999', {
    token: adminToken,
    json: { nama: uniqueName('MISSING') },
  });
  assert.equal(missing.status, 404);

  const updatedName = uniqueName('UPDATED-CATEGORY');
  const update = await api('PUT', `/api/v1/categories/${firstCategory.id}`, {
    token: adminToken,
    json: { nama: updatedName },
  });
  assert.equal(update.status, 200);
  assert.equal((jsonBody(update).data as { nama: string }).nama, updatedName);

  // Produk dibuat lewat repository agar tes ini tidak bergantung pada MinIO.
  // Endpoint POST /products tetap membutuhkan gambar dan diuji manual/terpisah.
  const product = await new ProductRepository().create(
    {
      nama: uniqueName('PRODUCT'),
      deskripsi: 'Smoke test category dependency',
      harga: 1250,
      stok: 2,
      categoryId: firstCategory.id,
    },
    null,
  );
  assert.ok(product);
  productId = product.id;

  const inUse = await api('DELETE', `/api/v1/categories/${firstCategory.id}`, {
    token: adminToken,
  });
  assert.equal(inUse.status, 409);

  const deleteProduct = await api('DELETE', `/api/v1/products/${productId}`, {
    token: adminToken,
  });
  assert.equal(deleteProduct.status, 200);
  productId = undefined;

  const deleteFirst = await api('DELETE', `/api/v1/categories/${firstCategory.id}`, {
    token: adminToken,
  });
  assert.equal(deleteFirst.status, 200);
  categoryIds = categoryIds.filter((id) => id !== firstCategory.id);
});
