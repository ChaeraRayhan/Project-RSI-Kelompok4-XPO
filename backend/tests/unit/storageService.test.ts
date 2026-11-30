import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  garageObjectKey,
  isPublicStorageImageKey,
} from '../../src/services/storageService.ts';

test('Garage memisahkan key public dan private dalam bucket yang sama', () => {
  const key = 'products/01234567-89ab-cdef-0123-456789abcdef.jpg';
  assert.equal(garageObjectKey('public', key), `public/${key}`);
  assert.equal(garageObjectKey('private', key), `private/${key}`);
  assert.equal(garageObjectKey('public', `public/${key}`), `public/${key}`);
});

test('URL foto publik hanya menerima key produk atau portofolio yang dihasilkan sistem', () => {
  assert.equal(
    isPublicStorageImageKey('public/products/01234567-89ab-cdef-0123-456789abcdef.jpg'),
    true,
  );
  assert.equal(
    isPublicStorageImageKey('public/portfolios/01234567-89ab-cdef-0123-456789abcdef.png'),
    true,
  );
  assert.equal(
    isPublicStorageImageKey('private/payments/order-1/01234567-89ab-cdef-0123-456789abcdef.jpg'),
    false,
  );
  assert.equal(isPublicStorageImageKey('../private/photo.jpg'), false);
});
