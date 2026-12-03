import { and, asc, count, eq, isNull, sql } from 'drizzle-orm';
import { getDb } from '../db/index.ts';
import { orders, payments, pegawai, pelanggan, products, users } from '../db/schema.ts';
import { personFields, personNama } from './personProfile.ts';
import type { AdminUserListQuery } from '../validators/adminValidator.ts';

export interface CreateUserInput {
  nama: string;
  email: string;
  noHp: string;
  alamat?: string | null;
  passwordHash: string;
}

export interface UpdateUserProfileInput {
  nama?: string;
  noHp?: string;
  alamat?: string | null;
}

type Tx = Parameters<Parameters<Awaited<ReturnType<typeof getDb>>['transaction']>[0]>[0];

/** Kolom akun yang aman dikirim keluar (tanpa password_hash) + data orangnya. */
function accountWithPerson() {
  return {
    id: users.id,
    ...personFields(),
    email: users.email,
    role: users.role,
    status: users.status,
    createdAt: users.createdAt,
  };
}

export class AdminUserNotFoundError extends Error {
  constructor() {
    super('Pengguna tidak ditemukan');
    this.name = 'AdminUserNotFoundError';
  }
}

export class AdminCustomerProfileError extends Error {
  constructor() {
    super('Profil customer hanya bisa diubah oleh pemiliknya');
    this.name = 'AdminCustomerProfileError';
  }
}

export class AdminUserConflictError extends Error {
  constructor(
    message: string,
    public readonly errorCode: string = 'ERR-CNF-01',
  ) {
    super(message);
    this.name = 'AdminUserConflictError';
  }
}

/** No. HP sudah dipakai data orang milik akun aktif lain. */
export class PhoneTakenError extends Error {
  constructor() {
    super('Nomor HP sudah terdaftar');
    this.name = 'PhoneTakenError';
  }
}

/** Cek no. HP di dalam transaksi (serializable) agar dua pendaftaran bersamaan tidak lolos. */
async function assertPhoneFree(tx: Tx, noHp: string, exceptUserId?: number): Promise<void> {
  const rows = await tx
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        isNull(users.deletedAt),
        exceptUserId === undefined ? undefined : sql`${users.id} <> ${exceptUserId}`,
        sql`(EXISTS (SELECT 1 FROM dbo.PELANGGAN p WHERE p.user_id = ${users.id} AND p.no_hp = ${noHp})
          OR EXISTS (SELECT 1 FROM dbo.PEGAWAI g WHERE g.user_id = ${users.id} AND g.no_hp = ${noHp}))`,
      ),
    )
    .orderBy(asc(users.id))
    .offset(0)
    .fetch(1);
  if (rows[0]) throw new PhoneTakenError();
}

export class UserRepository {
  async findProfileById(id: number) {
    const db = await getDb();
    const rows = await db
      .select({
        id: users.id,
        ...personFields(),
        email: users.email,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(and(eq(users.id, id), isNull(users.deletedAt)));
    return rows[0];
  }

async findPasswordHashById(id: number): Promise<string | undefined> {
  const db = await getDb();

  const rows = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(and(eq(users.id, id), isNull(users.deletedAt)))
    .orderBy(asc(users.id))
    .offset(0)
    .fetch(1);

  return rows[0]?.passwordHash;
}


  async updatePasswordHash(
  id: number,
  passwordHash: string
): Promise<void> {
  const db = await getDb();

  await db
    .update(users)
    .set({
      passwordHash,
      updatedAt: sql`SYSDATETIME()`,
    })
    .where(eq(users.id, id));
}

  /** Data akun untuk GET /auth/me: diambil dari database, bukan dari isi token (TSD #5). */
  async findMeById(id: number) {
    const db = await getDb();
    const rows = await db
      .select({
        id: users.id,
        ...personFields(),
        email: users.email,
        role: users.role,
        status: users.status,
      })
      .from(users)
      .where(and(eq(users.id, id), isNull(users.deletedAt)));
    return rows[0];
  }

  async findAdminUserById(id: number) {
    const db = await getDb();
    const rows = await db
      .select(accountWithPerson())
      .from(users)
      .where(and(eq(users.id, id), isNull(users.deletedAt)));
    return rows[0];
  }

  /** Akun untuk login/reset password. Akun yang sudah di-soft-delete tidak ikut dicari. */
  async findByEmail(email: string) {
    const db = await getDb();
    const rows = await db
      .select({
        id: users.id,
        nama: personNama(),
        email: users.email,
        passwordHash: users.passwordHash,
        role: users.role,
        status: users.status,
      })
      .from(users)
      .where(and(eq(users.email, email), isNull(users.deletedAt)));
    return rows[0];
  }

  /**
   * Akun aktif yang data orangnya memakai nomor HP ini (PELANGGAN atau PEGAWAI).
   * Data orang dari akun yang sudah dihapus tidak dihitung, jadi orang yang sama
   * boleh mendaftar lagi dengan nomor yang sama.
   */
  async findByPhone(noHp: string) {
    const db = await getDb();
    const rows = await db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          isNull(users.deletedAt),
          sql`(EXISTS (SELECT 1 FROM dbo.PELANGGAN p WHERE p.user_id = ${users.id} AND p.no_hp = ${noHp})
            OR EXISTS (SELECT 1 FROM dbo.PEGAWAI g WHERE g.user_id = ${users.id} AND g.no_hp = ${noHp}))`,
        ),
      )
      .orderBy(asc(users.id))
      .offset(0)
      .fetch(1);
    return rows[0];
  }

  async findById(id: number) {
    const db = await getDb();
    const rows = await db
      .select({
        id: users.id,
        nama: personNama(),
        email: users.email,
        passwordHash: users.passwordHash,
        role: users.role,
        status: users.status,
      })
      .from(users)
      .where(and(eq(users.id, id), isNull(users.deletedAt)));
    return rows[0];
  }

  /**
   * Registrasi customer: akun (USERS) dan data orang (PELANGGAN) dibuat dalam
   * satu transaksi, sehingga tidak ada akun customer tanpa data orang.
   * role dan status diisi default oleh database ('customer', 'aktif').
   */


  async create(input: CreateUserInput) {
    const db = await getDb();

    return db.transaction(
      async (tx) => {
        // STEP 1: Periksa nomor HP
        await assertPhoneFree(tx, input.noHp);

        // STEP 2: Buat akun USERS
        const userRows = await tx
          .insert(users)
          .output({
            id: users.id,
            email: users.email,
            role: users.role,
            status: users.status,
          })
          .values({
            email: input.email,
            passwordHash: input.passwordHash,
          });

        const user = userRows[0];
        if (!user) return undefined;

        // STEP 3: Buat profil PELANGGAN
        await tx.insert(pelanggan).values({
          userId: user.id,
          nama: input.nama,
          noHp: input.noHp,
          alamat: input.alamat ?? null,
        });

        return {
          ...user,
          nama: input.nama,
          noHp: input.noHp,
          alamat: input.alamat ?? null,
        };
      },
      { isolationLevel: 'serializable' },
    );
  }


  /**
   * Menulis data orang ke tabel yang sesuai dengan role akun:
   * customer -> PELANGGAN, admin/super_admin -> PEGAWAI.
   * Bila baris data orang belum ada (data lama), dibuat sekarang.
   */
  private async writePerson(
    tx: Tx,
    userId: number,
    role: 'customer' | 'admin' | 'super_admin',
    input: UpdateUserProfileInput,
  ): Promise<void> {
    const changes: UpdateUserProfileInput = {};
    if (input.nama !== undefined) changes.nama = input.nama;
    if (input.noHp !== undefined) changes.noHp = input.noHp;
    if (input.alamat !== undefined) changes.alamat = input.alamat;

    if (role === 'customer') {
      const existing = await tx
        .select({ id: pelanggan.id })
        .from(pelanggan)
        .where(eq(pelanggan.userId, userId));
      if (existing[0]) {
        if (Object.keys(changes).length > 0) {
          await tx.update(pelanggan).set(changes).where(eq(pelanggan.userId, userId));
        }
        return;
      }
      if (changes.nama === undefined || changes.noHp === undefined) {
        throw new Error('Data pelanggan belum ada; nama dan no. HP wajib diisi');
      }
      await tx.insert(pelanggan).values({
        userId,
        nama: changes.nama,
        noHp: changes.noHp,
        alamat: changes.alamat ?? null,
      });
      return;
    }

    const existing = await tx
      .select({ id: pegawai.id })
      .from(pegawai)
      .where(eq(pegawai.userId, userId));
    if (existing[0]) {
      if (Object.keys(changes).length > 0) {
        await tx.update(pegawai).set(changes).where(eq(pegawai.userId, userId));
      }
      return;
    }
    if (changes.nama === undefined) {
      throw new Error('Data pegawai belum ada; nama wajib diisi');
    }
    await tx.insert(pegawai).values({
      userId,
      nama: changes.nama,
      noHp: changes.noHp ?? null,
      alamat: changes.alamat ?? null,
      tanggalMasuk: sql`CAST(SYSDATETIME() AS DATE)`,
      status: 'aktif',
    });
  }

  async updateProfile(id: number, input: UpdateUserProfileInput) {
    const db = await getDb();
    await db.transaction(async (tx) => {
      const rows = await tx
        .select({ role: users.role })
        .from(users)
        .where(and(eq(users.id, id), isNull(users.deletedAt)));
      const account = rows[0];
      if (!account) return;
      await this.writePerson(tx, id, account.role, input);
      await tx
        .update(users)
        .set({ updatedAt: sql`SYSDATETIME()` })
        .where(eq(users.id, id));
    });
    return this.findProfileById(id);
  }

  async findAdminUsers(query: AdminUserListQuery) {
    const db = await getDb();
    const conditions = [isNull(users.deletedAt)];
    if (query.role) conditions.push(eq(users.role, query.role));
    if (query.status_akun) conditions.push(eq(users.status, query.status_akun));
    if (query.search) {
      conditions.push(
        sql`(${personNama()} LIKE ${`%${query.search}%`} OR ${users.email} LIKE ${`%${query.search}%`})`,
      );
    }
    const where = and(...conditions);
    const [rows, countRows] = await Promise.all([
      db
        .select(accountWithPerson())
        .from(users)
        .where(where)
        .orderBy(asc(personNama()), asc(users.id))
        .offset((query.page - 1) * query.limit)
        .fetch(query.limit),
      db.select({ total: count() }).from(users).where(where),
    ]);
    return { rows, total: Number(countRows[0]?.total ?? 0) };
  }

  /**
   * Super Admin membuat akun Admin: akun (USERS) + data orang (PEGAWAI)
   * dalam satu transaksi. tanggal_masuk diisi hari ini.
   */
  async createAdmin(input: CreateUserInput) {
    if (await this.findByEmail(input.email) || await this.findByPhone(input.noHp)) {
      throw new AdminUserConflictError('Email atau nomor HP sudah terdaftar', 'ERR-CNF-01');
    }

    const db = await getDb();
    const createdId = await db.transaction(
      async (tx) => {
        const userRows = await tx
          .insert(users)
          .output({ id: users.id })
          .values({ email: input.email, passwordHash: input.passwordHash, role: 'admin' });
        const created = userRows[0];
        if (!created) throw new Error('Database tidak mengembalikan pengguna yang dibuat');
        await assertPhoneFree(tx, input.noHp, created.id);
        await this.writePerson(tx, created.id, 'admin', {
          nama: input.nama,
          noHp: input.noHp,
          alamat: input.alamat ?? null,
        });
        return created.id;
      },
      { isolationLevel: 'serializable' },
    );

    const user = await this.findAdminUserById(createdId);
    if (!user) throw new Error('Database tidak mengembalikan pengguna yang dibuat');
    return user;
  }

  /** Jumlah Super Admin aktif (dipakai untuk melindungi Super Admin terakhir, ERR-ADM-04). */
  async countActiveSuperAdmins(): Promise<number> {
    const db = await getDb();
    const rows = await db
      .select({ total: count() })
      .from(users)
      .where(
        and(eq(users.role, 'super_admin'), eq(users.status, 'aktif'), isNull(users.deletedAt)),
      );
    return Number(rows[0]?.total ?? 0);
  }

  async updateAdminUser(
    id: number,
    input: {
      nama?: string;
      noHp?: string;
      alamat?: string | null;
      passwordHash?: string;
      role?: 'admin' | 'super_admin';
    },
  ) {
    const db = await getDb();
    return db.transaction(async (tx) => {
      const targetRows = await tx
        .select({ id: users.id, role: users.role, status: users.status })
        .from(users)
        .where(and(eq(users.id, id), isNull(users.deletedAt)))
        .orderBy(asc(users.id))
        .offset(0)
        .fetch(1);
      const target = targetRows[0];
      if (!target) throw new AdminUserNotFoundError();
      if (target.role === 'customer') throw new AdminCustomerProfileError();

      // Akun: password dan role.
      const accountChanges: {
        passwordHash?: string;
        role?: 'admin' | 'super_admin';
        updatedAt: ReturnType<typeof sql>;
      } = { updatedAt: sql`SYSDATETIME()` };
      if (input.passwordHash !== undefined) accountChanges.passwordHash = input.passwordHash;
      if (input.role !== undefined) accountChanges.role = input.role;
      await tx
        .update(users)
        .set(accountChanges)
        .where(and(eq(users.id, id), isNull(users.deletedAt)));

      // Data orang: PEGAWAI (admin dan super admin sama-sama pegawai).
      await this.writePerson(tx, id, target.role, {
        nama: input.nama,
        noHp: input.noHp,
        alamat: input.alamat,
      });
      return target;
    });
  }

  async updateAdminUserStatus(
    id: number,
    actorId: number,
    status: 'aktif' | 'blokir',
  ) {
    const db = await getDb();
    return db.transaction(
      async (tx) => {
        const rows = await tx
          .select({
            id: users.id,
            email: users.email,
            role: users.role,
            status: users.status,
          })
          .from(users)
          .where(and(eq(users.id, id), isNull(users.deletedAt)))
          .orderBy(asc(users.id))
          .offset(0)
          .fetch(1);
        const target = rows[0];
        if (!target) throw new AdminUserNotFoundError();
        if (status === 'blokir' && id === actorId) {
          throw new AdminUserConflictError(
            'Anda tidak dapat memblokir atau menghapus akun sendiri.',
            'ERR-ACC-04',
          );
        }
        // TSD sp_manage_account_status langkah 2: hanya akun Customer dan Admin yang
        // dikelola. Super Admin tidak dapat diblokir; turunkan perannya dulu lewat PUT.
        if (status === 'blokir' && target.role === 'super_admin') {
          throw new AdminUserConflictError(
            'Akun Super Admin tidak dapat diblokir atau dihapus. Ubah perannya terlebih dahulu.',
            'ERR-ACC-04',
          );
        }

        const updatedRows = await tx
          .update(users)
          .set({ status, updatedAt: sql`SYSDATETIME()` })
          .output()
          .where(and(eq(users.id, id), isNull(users.deletedAt)));
        if (!updatedRows[0]) throw new AdminUserNotFoundError();
        return { ...target, status };
      },
      { isolationLevel: 'serializable' },
    );
  }

  async softDeleteAdminUser(id: number, actorId: number) {
    const db = await getDb();
    return db.transaction(
      async (tx) => {
        const rows = await tx
          .select({
            id: users.id,
            email: users.email,
            role: users.role,
            status: users.status,
          })
          .from(users)
          .where(and(eq(users.id, id), isNull(users.deletedAt)))
          .orderBy(asc(users.id))
          .offset(0)
          .fetch(1);
        const target = rows[0];
        if (!target) throw new AdminUserNotFoundError();
        if (id === actorId) {
          throw new AdminUserConflictError(
            'Anda tidak dapat memblokir atau menghapus akun sendiri.',
            'ERR-ACC-04',
          );
        }
        if (target.role === 'super_admin') {
          throw new AdminUserConflictError(
            'Akun Super Admin tidak dapat diblokir atau dihapus. Ubah perannya terlebih dahulu.',
            'ERR-ACC-04',
          );
        }
        const deletedRows = await tx
          .update(users)
          .set({ deletedAt: sql`SYSDATETIME()`, updatedAt: sql`SYSDATETIME()` })
          .output()
          .where(and(eq(users.id, id), isNull(users.deletedAt)));
        if (!deletedRows[0]) throw new AdminUserNotFoundError();
        return target;
      },
      { isolationLevel: 'serializable' },
    );
  }

  async getAdminDashboard() {
    const db = await getDb();
    const activeStatuses = sql`('diterima', 'dikemas', 'dikirim', 'siap_diambil', 'selesai')`;
    const [orderCounts, todayRows, pendingRows, revenueRows, monthRevenueRows, userRoles, userStatuses, lowStock, recentOrders] =
      await Promise.all([
        db.select({ status: orders.status, total: count() }).from(orders).groupBy(orders.status),
        db.select({ total: count() }).from(orders).where(sql`${orders.createdAt} >= CAST(SYSDATETIME() AS DATE)`),
        db.select({ total: count() }).from(payments).where(eq(payments.status, 'menunggu')),
        db.select({ total: sql<string | number>`COALESCE(SUM(${orders.totalHarga}), 0)` }).from(orders).where(sql`${orders.status} IN ${activeStatuses}`),
        db.select({ total: sql<string | number>`COALESCE(SUM(${orders.totalHarga}), 0)` }).from(orders).where(sql`${orders.status} IN ${activeStatuses} AND ${orders.createdAt} >= DATEFROMPARTS(YEAR(SYSDATETIME()), MONTH(SYSDATETIME()), 1)`),
        db.select({ role: users.role, total: count() }).from(users).where(isNull(users.deletedAt)).groupBy(users.role),
        db.select({ status: users.status, total: count() }).from(users).where(isNull(users.deletedAt)).groupBy(users.status),
        db.select({ id: products.id, nama: products.nama, stok: products.stok }).from(products).where(sql`${products.stok} <= 5`).orderBy(asc(products.stok), asc(products.id)).offset(0).fetch(10),
        db.select({ nomorPesanan: orders.nomorPesanan, namaCustomer: personNama(), totalHarga: orders.totalHarga, status: orders.status, createdAt: orders.createdAt }).from(orders).innerJoin(users, eq(orders.userId, users.id)).orderBy(sql`${orders.createdAt} DESC`, sql`${orders.id} DESC`).offset(0).fetch(10),
      ]);
    return {
      orderCounts,
      todayOrders: Number(todayRows[0]?.total ?? 0),
      pendingPayments: Number(pendingRows[0]?.total ?? 0),
      revenue: Number(revenueRows[0]?.total ?? 0),
      monthRevenue: Number(monthRevenueRows[0]?.total ?? 0),
      userRoles,
      userStatuses,
      lowStock,
      recentOrders,
      orderTotal: Number(orderCounts.reduce((sum, item) => sum + Number(item.total), 0)),
    };
  }
}
