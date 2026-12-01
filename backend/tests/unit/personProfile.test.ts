import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-mssql';
import { orders, users } from '../../src/db/schema.ts';
import { personFields, personNama } from '../../src/repositories/personProfile.ts';

const db = drizzle.mock();

// Di dalam subquery, [id] tanpa nama tabel terbaca sebagai PELANGGAN.id / PEGAWAI.id,
// sehingga profil kosong atau menampilkan data orang lain.
function assertTerikatKeUsers(query: string, jumlahKolom: number): void {
  assert.equal(query.match(/p\.user_id = \[USERS\]\.\[id\]/g)?.length, jumlahKolom);
  assert.equal(query.match(/g\.user_id = \[USERS\]\.\[id\]/g)?.length, jumlahKolom);
  assert.equal(query.match(/CASE WHEN \[USERS\]\.\[role\]/g)?.length, jumlahKolom);
}

test('nama, no. HP, dan alamat dicari dengan id akun (SELECT satu tabel)', () => {
  const query = db
    .select({ id: users.id, ...personFields(), email: users.email })
    .from(users)
    .where(eq(users.id, 1))
    .toSQL().sql;
  assertTerikatKeUsers(query, 3);
});

test('nama pelanggan dicari dengan id akun (SELECT dengan JOIN)', () => {
  const query = db
    .select({ id: orders.id, nama: personNama() })
    .from(orders)
    .innerJoin(users, eq(orders.userId, users.id))
    .toSQL().sql;
  assertTerikatKeUsers(query, 1);
});
