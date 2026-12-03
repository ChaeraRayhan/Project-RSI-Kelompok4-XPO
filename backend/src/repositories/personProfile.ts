import { sql, type SQL } from 'drizzle-orm';
import { users } from '../db/schema.ts';

/**
 * Data orang sebuah akun tidak disimpan di USERS (db/02-schema.sql bagian F).
 * - role customer           -> PELANGGAN (1:1 wajib)
 * - role admin/super_admin  -> PEGAWAI   (1:1)
 *
 * Fungsi-fungsi ini menghasilkan ekspresi SQL yang bisa dipakai di SELECT mana pun
 * yang melibatkan tabel USERS, tanpa harus menambah JOIN. PELANGGAN.user_id dan
 * PEGAWAI.user_id unik, jadi subquery selalu mengembalikan paling banyak satu baris.
 */
type PersonColumn = 'nama' | 'no_hp' | 'alamat';

// Sengaja sql.raw, bukan users.id / users.role: pada SELECT satu tabel Drizzle membuang
// nama tabel dari kolom, sehingga [id] di dalam subquery menjadi PELANGGAN.id / PEGAWAI.id.
const USER_ID = sql.raw('[USERS].[id]');
const USER_ROLE = sql.raw('[USERS].[role]');


function personColumn(column: PersonColumn): SQL<string | null> {
  const col = sql.raw(column);

  return sql<string | null>`(CASE WHEN ${USER_ROLE} = 'customer'
    THEN (SELECT p.${col} FROM dbo.PELANGGAN p WHERE p.user_id = ${USER_ID})
    ELSE (SELECT g.${col} FROM dbo.PEGAWAI g WHERE g.user_id = ${USER_ID}) END)`;
}


/** Nama orang pemilik akun. Jatuh ke email bila data orang belum ada, agar tidak pernah NULL. */
export function personNama(): SQL<string> {
  return sql<string>`COALESCE(
    ${personColumn('nama')},
    [USERS].[email]
  )`;
}

/** Untuk SELECT yang memakai LEFT JOIN ke USERS (akun bisa tidak ada, mis. log sistem). */
export function personNamaOrNull(): SQL<string | null> {
  return personNama() as SQL<string | null>;
}

export function personNoHp(): SQL<string | null> {
  return personColumn('no_hp');
}

export function personAlamat(): SQL<string | null> {
  return personColumn('alamat');
}

/** Kolom profil standar untuk SELECT dari USERS. */
export function personFields() {
  return {
    nama: personNama(),
    noHp: personNoHp(),
    alamat: personAlamat(),
  };
}
