import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { after, test } from 'node:test';
import { ResetTokenRepository } from '../../src/repositories/resetTokenRepository.ts';
import {
  api,
  cleanupAccount,
  dataOf,
  jsonBody,
  loginAs,
  uniqueEmail,
  uniqueName,
  uniquePhone,
} from './helpers.ts';

let userId: number | undefined;
let email: string | undefined;
let token: string | undefined;

after(async () => {
  await cleanupAccount(userId);
});

test('profile: safe DTO, strict update, password verification and reset-token invalidation', async () => {
  email = uniqueEmail('profile');
  const initialPassword = 'Password123!';
  const register = await api('POST', '/api/v1/auth/register', {
    json: {
      nama: uniqueName('PROFILE'),
      email,
      noHp: uniquePhone(),
      alamat: 'Jl. Profil No. 9',
      password: initialPassword,
    },
  });
  assert.equal(register.status, 201);
  userId = (dataOf<{ id: number }>(register)).id;
  const login = await api('POST', '/api/v1/auth/login', {
    json: { email, password: initialPassword },
  });
  assert.equal(login.status, 200);
  token = (dataOf<{ token: string }>(login)).token;

  const noToken = await api('GET', '/api/v1/profile');
  assert.equal(noToken.status, 401);
  const adminToken = await loginAs('admin@gmail.com');
  const denied = await api('GET', '/api/v1/profile', { token: adminToken });
  assert.equal(denied.status, 403);

  const getProfile = await api('GET', '/api/v1/profile', { token });
  assert.equal(getProfile.status, 200);
  const profile = dataOf<Record<string, unknown>>(getProfile);
  assert.equal(profile.id, userId);
  assert.equal(profile.email, email);
  assert.equal('passwordHash' in profile, false);

  const empty = await api('PUT', '/api/v1/profile', { token, json: {} });
  assert.equal(empty.status, 422);
  const forbiddenFields = await api('PUT', '/api/v1/profile', {
    token,
    json: { email: 'changed@example.test', role: 'super_admin' },
  });
  assert.equal(forbiddenFields.status, 422);
  const invalidPhone = await api('PUT', '/api/v1/profile', {
    token,
    json: { noHp: '123' },
  });
  assert.equal(invalidPhone.status, 422);

  const updatedName = uniqueName('PROFILE-UPDATED');
  const update = await api('PUT', '/api/v1/profile', {
    token,
    json: { nama: updatedName, noHp: profile.noHp as string, alamat: 'Jl. Uji No. 2' },
  });
  assert.equal(update.status, 200);
  assert.equal((dataOf<{ nama: string }>(update)).nama, updatedName);
  assert.equal((dataOf<{ alamat: string | null }>(update)).alamat, 'Jl. Uji No. 2');

  const wrongOld = await api('PUT', '/api/v1/profile/password', {
    token,
    json: {
      passwordLama: 'WrongPassword123!',
      passwordBaru: 'NewPassword123!',
      konfirmasiPassword: 'NewPassword123!',
    },
  });
  assert.equal(wrongOld.status, 422);
  assert.equal(jsonBody(wrongOld).message, 'Password lama salah atau password baru tidak valid.');

  const samePassword = await api('PUT', '/api/v1/profile/password', {
    token,
    json: {
      passwordLama: initialPassword,
      passwordBaru: initialPassword,
      konfirmasiPassword: initialPassword,
    },
  });
  assert.equal(samePassword.status, 422);
  const mismatch = await api('PUT', '/api/v1/profile/password', {
    token,
    json: {
      passwordLama: initialPassword,
      passwordBaru: 'NewPassword123!',
      konfirmasiPassword: 'OtherPassword123!',
    },
  });
  assert.equal(mismatch.status, 422);

  const rawResetToken = randomBytes(32).toString('hex');
  const resetHash = createHash('sha256').update(rawResetToken).digest('hex');
  const resetRepository = new ResetTokenRepository();
  await resetRepository.create(
    userId!,
    resetHash,
    new Date(Date.now() + 10 * 60 * 1000),
  );
  const newPassword = 'NewPassword123!';
  const passwordUpdate = await api('PUT', '/api/v1/profile/password', {
    token,
    json: {
      passwordLama: initialPassword,
      passwordBaru: newPassword,
      konfirmasiPassword: newPassword,
    },
  });
  assert.equal(passwordUpdate.status, 200);
  assert.equal(jsonBody(passwordUpdate).message, 'Password berhasil diubah');
  const storedToken = await resetRepository.findByHash(resetHash);
  assert.equal(storedToken?.used, true);

  const oldLogin = await api('POST', '/api/v1/auth/login', {
    json: { email, password: initialPassword },
  });
  assert.equal(oldLogin.status, 401);
  const newLogin = await api('POST', '/api/v1/auth/login', {
    json: { email, password: newPassword },
  });
  assert.equal(newLogin.status, 200);
});
