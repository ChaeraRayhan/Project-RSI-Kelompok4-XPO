import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildResetPasswordEmail } from '../../src/utils/resetPasswordEmail.ts';

const link = `http://localhost:5173/reset-password?token=${'a'.repeat(64)}`;

test('email reset memuat tautan dan masa berlaku di HTML maupun teks biasa', () => {
  const email = buildResetPasswordEmail({ nama: 'Budi Santoso', link, ttlMinutes: 15 });
  for (const isi of [email.html, email.text]) {
    assert.ok(isi.includes(link));
    assert.ok(isi.includes('15 menit'));
    assert.ok(isi.includes('Budi Santoso'));
  }
  assert.equal(email.html.split(`href="${link}"`).length - 1, 2);
});

test('nama pengguna di email tidak bisa menyisipkan HTML', () => {
  const email = buildResetPasswordEmail({ nama: '<img src=x onerror="a">', link, ttlMinutes: 15 });
  assert.equal(email.html.includes('<img'), false);
  assert.ok(email.html.includes('&lt;img'));
});
