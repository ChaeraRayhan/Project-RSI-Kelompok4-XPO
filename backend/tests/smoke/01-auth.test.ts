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
  tokenFromLogin,
  uniqueEmail,
  uniqueName,
  uniquePhone,
} from './helpers.ts';

let createdUserId: number | undefined;
let createdUserEmail: string | undefined;
let createdUserPassword = 'Password123!';

after(async () => {
  await cleanupAccount(createdUserId);
});

test('auth: health, register, login, me, logout, forgot and single-use reset token', async () => {
  const health = await api('GET', '/api/v1/health');
  assert.equal(health.status, 200);
  assert.equal(jsonBody(health).message, 'Server aktif');

  const name = uniqueName('AUTH');
  createdUserEmail = uniqueEmail(name);
  const register = await api('POST', '/api/v1/auth/register', {
    json: {
      nama: name,
      email: createdUserEmail,
      noHp: uniquePhone(),
      alamat: 'Jl. Uji No. 1',
      password: createdUserPassword,
    },
  });
  assert.equal(register.status, 201);
  const user = dataOf<{ id: number; nama: string; email: string; role: string }>(register);
  createdUserId = user.id;
  assert.equal(user.role, 'customer');
  assert.equal(user.email, createdUserEmail);
  assert.equal('passwordHash' in user, false);

  const duplicate = await api('POST', '/api/v1/auth/register', {
    json: {
      nama: name,
      email: createdUserEmail,
      noHp: uniquePhone(),
      alamat: 'Jl. Uji No. 1',
      password: createdUserPassword,
    },
  });
  assert.equal(duplicate.status, 409);

  const validLogin = await api('POST', '/api/v1/auth/login', {
    json: { email: createdUserEmail, password: createdUserPassword },
  });
  assert.equal(validLogin.status, 200);
  // Token ada di cookie HttpOnly, bukan di body.
  assert.equal('token' in dataOf<Record<string, unknown>>(validLogin), false);
  const token = tokenFromLogin(validLogin) ?? undefined;
  assert.ok(token);

  const unknownLogin = await api('POST', '/api/v1/auth/login', {
    json: { email: uniqueEmail('unknown'), password: createdUserPassword },
  });
  const wrongPassword = await api('POST', '/api/v1/auth/login', {
    json: { email: createdUserEmail, password: 'WrongPassword123!' },
  });
  assert.equal(unknownLogin.status, 401);
  assert.equal(wrongPassword.status, 401);
  assert.equal(jsonBody(unknownLogin).message, jsonBody(wrongPassword).message);

  const meWithoutToken = await api('GET', '/api/v1/auth/me');
  assert.equal(meWithoutToken.status, 401);
  const me = await api('GET', '/api/v1/auth/me', { token });
  assert.equal(me.status, 200);
  assert.equal(dataOf<{ email: string }>(me).email, createdUserEmail);
  assert.equal('passwordHash' in dataOf<Record<string, unknown>>(me), false);

  const logout = await api('POST', '/api/v1/auth/logout', { token });
  assert.equal(logout.status, 200);

  const forgotKnown = await api('POST', '/api/v1/auth/forgot-password', {
    json: { email: createdUserEmail },
  });
  const forgotUnknown = await api('POST', '/api/v1/auth/forgot-password', {
    json: { email: uniqueEmail('forgot-unknown') },
  });
  assert.equal(forgotKnown.status, 200);
  assert.deepEqual(jsonBody(forgotKnown), jsonBody(forgotUnknown));

  const rawToken = randomBytes(32).toString('hex');
  const tokenHash = createHash('sha256').update(rawToken).digest('hex');
  await new ResetTokenRepository().create(
    user.id,
    tokenHash,
    new Date(Date.now() + 10 * 60 * 1000),
  );
  const newPassword = 'NewPassword123!';
  const reset = await api('POST', '/api/v1/auth/reset-password', {
    json: { token: rawToken, password: newPassword, confirmPassword: newPassword },
  });
  assert.equal(reset.status, 200);
  const reused = await api('POST', '/api/v1/auth/reset-password', {
    json: { token: rawToken, password: newPassword, confirmPassword: newPassword },
  });
  assert.equal(reused.status, 422);
  const newLogin = await api('POST', '/api/v1/auth/login', {
    json: { email: createdUserEmail, password: newPassword },
  });
  assert.equal(newLogin.status, 200);
  createdUserPassword = newPassword;
});

test('auth rejects invalid bodies and requires authentication for logout', async () => {
  const register = await api('POST', '/api/v1/auth/register', {
    json: {
      nama: 'AB',
      email: 'not-an-email',
      noHp: '123',
      alamat: '',
      password: 'short',
      role: 'super_admin',
    },
  });
  assert.equal(register.status, 422);

  const logout = await api('POST', '/api/v1/auth/logout');
  assert.equal(logout.status, 401);
});
