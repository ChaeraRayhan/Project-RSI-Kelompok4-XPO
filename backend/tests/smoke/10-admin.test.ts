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

const createdUserIds: number[] = [];
const verifySA = { emailVerifikasi: 'superadmin@gmail.com', passwordVerifikasi: 'Password123!' };
let superAdminToken: string | undefined;

after(async () => {
  for (const id of createdUserIds) await cleanupAccount(id);
});

test('admin: users CRUD, block/unblock token enforcement, logs and dashboard', async () => {
  superAdminToken = await loginAs('superadmin@gmail.com');
  const adminToken = await loginAs('admin@gmail.com');
  const superAdminMe = await api('GET', '/api/v1/auth/me', { token: superAdminToken });
  const superAdminId = (dataOf<{ id: number }>(superAdminMe)).id;

  const protectedRoutes: Array<[string, string, unknown?]> = [
    ['GET', '/api/v1/admin/users'],
    ['POST', '/api/v1/admin/users', {
      nama: uniqueName('DENIED-ADMIN'),
      email: uniqueEmail('denied-admin'),
      noHp: uniquePhone(),
      password: 'Password123!',
    }],
    ['PUT', '/api/v1/admin/users/1', { nama: uniqueName('DENIED-UPDATE') }],
    ['PATCH', '/api/v1/admin/users/1/status', { status: 'blokir' }],
    ['DELETE', '/api/v1/admin/users/1'],
    ['GET', '/api/v1/admin/logs'],
    ['GET', '/api/v1/admin/dashboard'],
  ];
  for (const [method, path, json] of protectedRoutes) {
    const unauthenticated = await api(method, path, json === undefined ? {} : { json });
    assert.equal(unauthenticated.status, 401, `${method} ${path} without token`);
    const denied = await api(method, path, {
      token: adminToken,
      ...(json === undefined ? {} : { json }),
    });
    assert.equal(denied.status, 403, `${method} ${path} as admin`);
  }

  const list = await api('GET', '/api/v1/admin/users?per_page=50', {
    token: superAdminToken,
  });
  assert.equal(list.status, 200);
  const listBody = jsonBody(list);
  const listedUsers = listBody.data as Array<Record<string, unknown>>;
  assert.ok(listedUsers.every((user) => !('passwordHash' in user)));
  assert.deepEqual(
    listedUsers.map((user) => user.nama),
    [...listedUsers.map((user) => user.nama)].sort((a, b) =>
      String(a).localeCompare(String(b)),
    ),
  );
  assert.equal((listBody.meta as { per_page: number }).per_page, 50);

  const adminEmail = uniqueEmail('test-admin');
  const adminName = uniqueName('ADMIN');
  const create = await api('POST', '/api/v1/admin/users', {
    token: superAdminToken,
    json: {
      nama: adminName,
      email: adminEmail,
      noHp: uniquePhone(),
      alamat: null,
      password: 'Password123!',
    },
  });
  assert.equal(create.status, 201);
  const createdAdmin = dataOf<{ id: number; role: string; email: string }>(create);
  createdUserIds.push(createdAdmin.id);
  assert.equal(createdAdmin.role, 'admin');
  assert.equal(createdAdmin.email, adminEmail);
  assert.equal('passwordHash' in createdAdmin, false);

  const duplicate = await api('POST', '/api/v1/admin/users', {
    token: superAdminToken,
    json: {
      nama: uniqueName('DUPLICATE'),
      email: adminEmail,
      noHp: uniquePhone(),
      password: 'Password123!',
    },
  });
  assert.equal(duplicate.status, 409);

  const badCreateRole = await api('POST', '/api/v1/admin/users', {
    token: superAdminToken,
    json: {
      nama: uniqueName('ROLE'),
      email: uniqueEmail('role-admin'),
      noHp: uniquePhone(),
      password: 'Password123!',
      role: 'super_admin',
    },
  });
  assert.equal(badCreateRole.status, 422);

  const seededCustomer = listedUsers.find((user) => user.email === 'stiven@gmail.com');
  assert.ok(seededCustomer);
  const customerUpdate = await api('PUT', `/api/v1/admin/users/${seededCustomer.id}`, {
    token: superAdminToken,
    json: { nama: uniqueName('CUSTOMER UPDATE'), ...verifySA },
  });
  assert.equal(customerUpdate.status, 403);
  const missingUpdate = await api('PUT', '/api/v1/admin/users/999999999', {
    token: superAdminToken,
    json: { nama: uniqueName('MISSING UPDATE'), ...verifySA },
  });
  assert.equal(missingUpdate.status, 404);

  const resetRaw = randomBytes(32).toString('hex');
  const resetHash = createHash('sha256').update(resetRaw).digest('hex');
  const resetTokens = new ResetTokenRepository();
  await resetTokens.create(
    createdAdmin.id,
    resetHash,
    new Date(Date.now() + 10 * 60 * 1000),
  );
  const updatedName = uniqueName('ADMIN-UPDATED');
  const update = await api('PUT', `/api/v1/admin/users/${createdAdmin.id}`, {
    token: superAdminToken,
    json: { nama: updatedName, password: 'AdminNewPassword123!', ...verifySA },
  });
  assert.equal(update.status, 200);
  assert.equal((dataOf<{ nama: string }>(update)).nama, updatedName);
  assert.equal('passwordHash' in dataOf<Record<string, unknown>>(update), false);
  assert.equal((await resetTokens.findByHash(resetHash))?.used, true);

  const updatedAdminLogin = await api('POST', '/api/v1/auth/login', {
    json: { email: adminEmail, password: 'AdminNewPassword123!' },
  });
  assert.equal(updatedAdminLogin.status, 200);

  const customerEmail = uniqueEmail('test-blocked-customer');
  const customerName = uniqueName('BLOCKED-CUSTOMER');
  const customerCreate = await api('POST', '/api/v1/auth/register', {
    json: {
      nama: customerName,
      email: customerEmail,
      noHp: uniquePhone(),
      alamat: 'Jl. Blokir No. 3',
      password: 'Password123!',
    },
  });
  assert.equal(customerCreate.status, 201);
  const customerId = (dataOf<{ id: number }>(customerCreate)).id;
  createdUserIds.push(customerId);
  const customerLogin = await api('POST', '/api/v1/auth/login', {
    json: { email: customerEmail, password: 'Password123!' },
  });
  assert.equal(customerLogin.status, 200);
  const oldToken = (dataOf<{ token: string }>(customerLogin)).token;

  const selfBlock = await api('PATCH', `/api/v1/admin/users/${superAdminId}/status`, {
    token: superAdminToken,
    json: { status: 'blokir', alasanStatus: 'Uji blokir' },
  });
  assert.equal(selfBlock.status, 409);
  const selfDelete = await api('DELETE', `/api/v1/admin/users/${superAdminId}`, {
    token: superAdminToken,
    json: { alasanStatus: 'Uji hapus diri sendiri' },
  });
  assert.equal(selfDelete.status, 409);

  const block = await api('PATCH', `/api/v1/admin/users/${customerId}/status`, {
    token: superAdminToken,
    json: { status: 'blokir', alasanStatus: 'Uji blokir' },
  });
  assert.equal(block.status, 200);
  const blockedMe = await api('GET', '/api/v1/auth/me', { token: oldToken });
  assert.equal(blockedMe.status, 403);
  const unblock = await api('PATCH', `/api/v1/admin/users/${customerId}/status`, {
    token: superAdminToken,
    json: { status: 'aktif', alasanStatus: 'Uji aktifkan' },
  });
  assert.equal(unblock.status, 200);
  const activeMe = await api('GET', '/api/v1/auth/me', { token: oldToken });
  assert.equal(activeMe.status, 200);

  const deletedAdmin = await api('DELETE', `/api/v1/admin/users/${createdAdmin.id}`, {
    token: superAdminToken,
    json: { alasanStatus: 'Uji hapus akun' },
  });
  assert.equal(deletedAdmin.status, 200);
  const deletedLogin = await api('POST', '/api/v1/auth/login', {
    json: { email: adminEmail, password: 'AdminNewPassword123!' },
  });
  assert.equal(deletedLogin.status, 401);

  const reusedEmail = await api('POST', '/api/v1/auth/register', {
    json: {
      nama: uniqueName('REUSED-EMAIL'),
      email: adminEmail,
      noHp: uniquePhone(),
      alamat: 'Jl. Pakai Ulang No. 5',
      password: 'Password123!',
    },
  });
  assert.equal(reusedEmail.status, 201);
  createdUserIds.push((dataOf<{ id: number }>(reusedEmail)).id);

  const filteredLogs = await api(
    'GET',
    `/api/v1/admin/logs?aktivitas=USER_STATUS_CHANGED&id_user=${superAdminId}&per_page=10`,
    { token: superAdminToken },
  );
  assert.equal(filteredLogs.status, 200);
  assert.ok(Array.isArray(jsonBody(filteredLogs).data));
  const date = new Date().toISOString().slice(0, 10);
  const datedLogs = await api(
    'GET',
    `/api/v1/admin/logs?tanggal_mulai=${date}&tanggal_akhir=${date}&per_page=5`,
    { token: superAdminToken },
  );
  assert.equal(datedLogs.status, 200);

  const dashboard = await api('GET', '/api/v1/admin/dashboard', {
    token: superAdminToken,
  });
  assert.equal(dashboard.status, 200);
  const dashboardData = dataOf<{
    orders: { perStatus: Record<string, number> };
    pengguna: Record<string, number>;
    pendapatan: { total: number; bulanIni: number };
    stokMenipis: unknown[];
    pesananTerbaru: Array<{ totalHarga: number }>;
  }>(dashboard);
  for (const status of [
    'menunggu_pembayaran',
    'diterima',
    'dikemas',
    'dikirim',
    'siap_diambil',
    'selesai',
    'dibatalkan',
  ]) {
    assert.equal(typeof dashboardData.orders.perStatus[status], 'number');
  }
  assert.ok(dashboardData.stokMenipis.length <= 10);
  assert.ok(dashboardData.pesananTerbaru.length <= 10);
  assert.ok(dashboardData.pesananTerbaru.every((order) => typeof order.totalHarga === 'number'));
  assert.ok(typeof dashboardData.pendapatan.total === 'number');
  assert.ok(typeof dashboardData.pendapatan.bulanIni === 'number');
  assert.ok(typeof dashboardData.pengguna.customer === 'number');
});
