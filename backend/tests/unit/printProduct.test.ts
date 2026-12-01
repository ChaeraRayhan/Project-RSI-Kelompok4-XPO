import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as frontend from '../../../frontend/src/lib/printing.ts';
import {
  assertPrintSpec,
  PrintFileCopiesConflictError,
  PrintFileSizeConflictError,
} from '../../src/repositories/printFileRepository.ts';
import { isSizeAllowedForProduct, printServiceForProduct, sizeTokenOf } from '../../src/utils/printProduct.ts';
import { productUpdateSchema } from '../../src/validators/productValidator.ts';

const PRODUK: Array<[nama: string, kategori: string]> = [
  ['Cetak Foto 4R', 'Cetak Foto'],
  ['Cetak Foto 10R', 'Cetak Foto'],
  ['Pas Foto 3x4 (6 lembar)', 'Pas Foto'],
  ['Stiker Vinyl A4', 'Stiker'],
  ['Pigura Kayu 10R', 'Pigura'],
  ['Album Wisuda', 'Cetak Foto'],
  ['Cetak Banner', 'Cetak Foto'],
];

test('ukuran cetak harus sama dengan ukuran di nama produk', () => {
  assert.equal(isSizeAllowedForProduct('Cetak Foto 4R', '4R (10,2 × 15,2 cm)'), true);
  assert.equal(isSizeAllowedForProduct('Cetak Foto 4R', 'A3'), false);
  assert.equal(isSizeAllowedForProduct('Cetak Foto 10R', '10R (25,4 × 30,5 cm)'), true);
  assert.equal(isSizeAllowedForProduct('Pas Foto 3x4 (6 lembar)', '3 × 4 cm'), true);
  assert.equal(isSizeAllowedForProduct('Pas Foto 3x4 (6 lembar)', '4 × 6 cm'), false);
  assert.equal(isSizeAllowedForProduct('Stiker Vinyl A3', 'A3+'), false);
  assert.equal(isSizeAllowedForProduct('Cetak Banner', 'Sesuai produk'), true);
});

test('hanya produk cetak yang wajib punya foto', () => {
  assert.deepEqual(
    PRODUK.map(([nama, kategori]) => printServiceForProduct(nama, kategori)),
    ['cetak_foto_besar', 'cetak_foto_besar', 'pas_foto', 'stiker', null, null, 'cetak_foto_besar'],
  );
});

test('aturan produk cetak di frontend sama dengan backend', () => {
  for (const [nama, kategori] of PRODUK) {
    const service = printServiceForProduct(nama, kategori);
    assert.equal(frontend.printServiceForProduct(nama, kategori), service);
    assert.equal(frontend.sizeTokenOf(nama), sizeTokenOf(nama));
    // Setiap ukuran yang ditawarkan frontend harus diterima backend.
    for (const size of frontend.sizesForProduct(service ?? 'cetak_foto_besar', nama)) {
      assert.equal(isSizeAllowedForProduct(nama, size), true, `${nama} → ${size}`);
    }
  }
});

test('total lembar cetak tidak boleh melebihi yang dibayar', () => {
  const item = { namaProduk: 'Cetak Foto 4R', qty: 5 };
  assert.doesNotThrow(() => assertPrintSpec(item, 2, { ukuranCetak: '4R', jumlahCetak: 3 }));
  assert.throws(() => assertPrintSpec(item, 2, { ukuranCetak: '4R', jumlahCetak: 4 }), PrintFileCopiesConflictError);
  assert.throws(() => assertPrintSpec(item, 0, { ukuranCetak: '4R', jumlahCetak: 9999 }), PrintFileCopiesConflictError);
  assert.throws(() => assertPrintSpec(item, 0, { ukuranCetak: 'A3', jumlahCetak: 1 }), PrintFileSizeConflictError);
});

test('stokAwal opsional saat mengubah produk', () => {
  const base = { nama: 'X', harga: '1000', stok: '20', categoryId: '1' };
  assert.equal(productUpdateSchema.parse(base).stokAwal, undefined);
  assert.equal(productUpdateSchema.parse({ ...base, stokAwal: '20' }).stokAwal, 20);
});
