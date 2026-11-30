import assert from 'node:assert/strict';
import { test } from 'node:test';
import { registerSchema, loginSchema } from '../../src/validators/authValidator.ts';
import { paginated, phoneSchema, strongPasswordSchema } from '../../src/validators/common.ts';
import { sanitizeText } from '../../src/utils/sanitize.ts';
import { buildMeta } from '../../src/utils/response.ts';
import {
  isCancellableStatus,
  isValidOrderTransition,
} from '../../src/services/orderStatusRules.ts';
import { fitNotificationText } from '../../src/utils/notificationText.ts';
import { resolveValidationCode } from '../../src/validators/validationCodes.ts';
import { verifyPaymentSchema } from '../../src/validators/paymentValidator.ts';

const validRegister = {
  nama: 'Budi Santoso',
  email: 'budi@example.test',
  noHp: '081234567890',
  alamat: 'Jl. Merdeka No. 1',
  password: 'Password123',
};

test('password wajib minimal 8 karakter dengan huruf dan angka (TSD)', () => {
  assert.equal(strongPasswordSchema.safeParse('abcdefgh').success, false);
  assert.equal(strongPasswordSchema.safeParse('12345678').success, false);
  assert.equal(strongPasswordSchema.safeParse('abcdefg1').success, true);
});

test('nomor HP harus diawali 08 atau +62 dengan 10–13 digit', () => {
  assert.equal(phoneSchema.safeParse('081234567890').success, true);
  assert.equal(phoneSchema.safeParse('+6281234567890').success, true);
  assert.equal(phoneSchema.safeParse('6281234567890').success, false);
  assert.equal(phoneSchema.safeParse('0812345').success, false);
});

test('register menolak role dan alamat kosong, menerima input lengkap', () => {
  assert.equal(registerSchema.safeParse(validRegister).success, true);
  assert.equal(registerSchema.safeParse({ ...validRegister, role: 'super_admin' }).success, false);
  assert.equal(registerSchema.safeParse({ ...validRegister, alamat: undefined }).success, false);
  assert.equal(registerSchema.safeParse({ ...validRegister, nama: 'Budi 123' }).success, false);
});

test('login minimal 8 karakter password', () => {
  assert.equal(loginSchema.safeParse({ email: 'a@b.co', password: 'short' }).success, false);
  assert.equal(loginSchema.safeParse({ email: 'a@b.co', password: 'longenough' }).success, true);
});

test('pagination default 15, per_page dibatasi 100, dipetakan ke limit', () => {
  const schema = paginated({});
  const defaults = schema.parse({});
  assert.equal(defaults.page, 1);
  assert.equal(defaults.limit, 15);
  assert.equal(schema.parse({ per_page: '500' }).limit, 100);
  assert.equal(schema.parse({ page: '3', per_page: '20' }).page, 3);
  assert.equal(schema.parse({ per_page: '20' }).limit, 20);
  assert.equal(schema.safeParse({ tidak_dikenal: 1 }).success, false);
});

test('meta pagination TSD: last_page minimal 1', () => {
  assert.deepEqual(buildMeta(1, 15, 0), { current_page: 1, per_page: 15, total: 0, last_page: 1 });
  assert.deepEqual(buildMeta(2, 15, 31), { current_page: 2, per_page: 15, total: 31, last_page: 3 });
});

test('teks bebas dibersihkan dari tag HTML', () => {
  assert.equal(sanitizeText('<script>alert(1)</script>Kaos <b>merah</b>'), 'alert(1)Kaos merah');
});

test('transisi status pesanan mengikuti metode pengambilan', () => {
  assert.equal(isValidOrderTransition('diterima', 'dikemas', 'kirim'), true);
  assert.equal(isValidOrderTransition('dikemas', 'dikirim', 'kirim'), true);
  assert.equal(isValidOrderTransition('dikemas', 'dikirim', 'ambil'), false);
  assert.equal(isValidOrderTransition('dikemas', 'siap_diambil', 'ambil'), true);
  assert.equal(isValidOrderTransition('dikirim', 'selesai', 'kirim'), true);
  assert.equal(isValidOrderTransition('menunggu_pembayaran', 'dikemas', 'kirim'), false);
  // TSD sp_update_order_status: menunggu_pembayaran → diterima (cek lunas di repository).
  assert.equal(isValidOrderTransition('menunggu_pembayaran', 'diterima', 'ambil'), true);
  assert.equal(isValidOrderTransition('selesai', 'dikemas', 'kirim'), false);
});

test('customer hanya bisa membatalkan saat menunggu pembayaran atau diterima', () => {
  assert.equal(isCancellableStatus('menunggu_pembayaran', 'customer'), true);
  assert.equal(isCancellableStatus('diterima', 'customer'), true);
  assert.equal(isCancellableStatus('dikemas', 'customer'), false);
  assert.equal(isCancellableStatus('dikirim', 'customer'), false);
});

test('admin dan super admin bisa membatalkan sampai status dikemas (TSD sp_cancel_order)', () => {
  for (const role of ['admin', 'super_admin'] as const) {
    assert.equal(isCancellableStatus('dikemas', role), true);
    assert.equal(isCancellableStatus('dikirim', role), false);
    assert.equal(isCancellableStatus('siap_diambil', role), false);
    assert.equal(isCancellableStatus('selesai', role), false);
  }
});

test('pesan notifikasi dipotong agar muat di NVARCHAR(255)', () => {
  const panjang = `Pembayaran ditolak: ${'x'.repeat(255)}. Silakan unggah ulang bukti pembayaran.`;
  const hasil = fitNotificationText(panjang);
  assert.equal(hasil.length, 255);
  assert.ok(hasil.endsWith('...'));
  assert.equal(fitNotificationText('Pesanan dikemas.'), 'Pesanan dikemas.');
});

test('kode error validasi mengikuti TSD per endpoint', () => {
  const kodeRegister = { missing: 'ERR-REG-01', invalid: 'ERR-REG-02' };
  const kosong = registerSchema.safeParse({});
  assert.equal(kosong.success, false);
  if (!kosong.success) {
    assert.equal(resolveValidationCode(kosong.error.issues, kodeRegister), 'ERR-REG-01');
  }
  const formatSalah = registerSchema.safeParse({ ...validRegister, email: 'bukan-email' });
  assert.equal(formatSalah.success, false);
  if (!formatSalah.success) {
    assert.equal(resolveValidationCode(formatSalah.error.issues, kodeRegister), 'ERR-REG-02');
  }

  const tolakTanpaAlasan = verifyPaymentSchema.safeParse({ status: 'ditolak' });
  assert.equal(tolakTanpaAlasan.success, false);
  if (!tolakTanpaAlasan.success) {
    assert.equal(
      resolveValidationCode(tolakTanpaAlasan.error.issues, { fields: { catatan: 'ERR-VER-04' } }),
      'ERR-VER-04',
    );
  }
  assert.equal(resolveValidationCode([], undefined), 'ERR-VAL-01');
});
