import { sql } from 'drizzle-orm';
import {
  mssqlTable,
  int,
  bit,
  nvarchar,
  decimal,
  datetime2,
  date,
} from 'drizzle-orm/mssql-core';

// ---------------------------------------------------------------- USERS
// Akun login saja. Data orang (nama, no. HP, alamat) ada di PELANGGAN
// untuk customer dan di PEGAWAI untuk admin/super admin (db/02-schema.sql bagian F).
export const users = mssqlTable('USERS', {
  id: int('id').primaryKey().identity(),
  email: nvarchar('email', { length: 100 }).notNull(),
  passwordHash: nvarchar('password_hash', { length: 255 }).notNull(),
  role: nvarchar('role', { length: 20, enum: ['customer', 'admin', 'super_admin'] })
    .notNull()
    .default('customer'),
  status: nvarchar('status', { length: 10, enum: ['aktif', 'blokir'] })
    .notNull()
    .default('aktif'),
  createdAt: datetime2('created_at').notNull().default(sql`SYSDATETIME()`),
  updatedAt: datetime2('updated_at').notNull().default(sql`SYSDATETIME()`),
  deletedAt: datetime2('deleted_at'),
});

// ------------------------------------------------------------ PELANGGAN
// Data orang untuk akun customer (1:1 wajib dengan USERS).
export const pelanggan = mssqlTable('PELANGGAN', {
  id: int('id').primaryKey().identity(),
  userId: int('user_id').notNull(),
  tanggalBergabung: date('tanggal_bergabung', { mode: 'string' })
    .notNull()
    .default(sql`CONVERT(DATE, GETDATE())`),
  catatan: nvarchar('catatan', { length: 255 }),
  nama: nvarchar('nama', { length: 100 }).notNull(),
  noHp: nvarchar('no_hp', { length: 20 }).notNull(),
  alamat: nvarchar('alamat', { length: 255 }),
});

// -------------------------------------------------------------- PEGAWAI
// Data orang untuk pegawai. user_id boleh kosong: tidak semua pegawai punya akun.
export const pegawai = mssqlTable('PEGAWAI', {
  id: int('id').primaryKey().identity(),
  nama: nvarchar('nama', { length: 100 }).notNull(),
  tanggalLahir: date('tanggal_lahir', { mode: 'string' }),
  noHp: nvarchar('no_hp', { length: 20 }),
  alamat: nvarchar('alamat', { length: 255 }),
  tanggalMasuk: date('tanggal_masuk', { mode: 'string' }).notNull(),
  status: nvarchar('status', { length: 15, enum: ['aktif', 'nonaktif'] })
    .notNull()
    .default('aktif'),
  levelPegawai: nvarchar('level_pegawai', { length: 30 }),
  spesialisasi: nvarchar('spesialisasi', { length: 100 }),
  foto: nvarchar('foto', { length: 255 }),
  userId: int('user_id'),
  perusahaanId: int('perusahaan_id'),
});

// ----------------------------------------------------------- CATEGORIES
export const categories = mssqlTable('CATEGORIES', {
  id: int('id').primaryKey().identity(),
  nama: nvarchar('nama', { length: 100 }).notNull(),
  deskripsi: nvarchar('deskripsi', { length: 255 }),
  // Object key Garage. Tidak wajib karena endpoint kategori di TSD hanya JSON.
  foto: nvarchar('foto', { length: 255 }),
});

// ------------------------------------------------------------- PRODUCTS
export const products = mssqlTable('PRODUCTS', {
  id: int('id').primaryKey().identity(),
  categoryId: int('category_id').notNull().references(() => categories.id),
  // Subkategori (mis. "Album Magnetik", "Frame Foto Linen"); null untuk kategori tanpa subkategori.
  // Kolom tambahan 3 Des 2026 (db/07-subkategori-produk.sql). Daftar pilihan ada di frontend lib/subcategories.ts.
  subkategori: nvarchar('subkategori', { length: 50 }),
  nama: nvarchar('nama', { length: 100 }).notNull(),
  deskripsi: nvarchar('deskripsi', { length: 500 }),
  spesifikasi: nvarchar('spesifikasi', { length: 1000 }),
  harga: decimal('harga', { precision: 12, scale: 2 }).notNull(),
  stok: int('stok').notNull().default(0),
  foto: nvarchar('foto', { length: 255 }),
  // Kolom miniworld/SMBD: belum diekspos di 49 endpoint, dipakai laporan & katalog internal.
  sku: nvarchar('sku', { length: 50 }),
  status: nvarchar('status', {
    length: 15,
    enum: ['aktif', 'nonaktif', 'arsip'],
  })
    .notNull()
    .default('aktif'),
  createdAt: datetime2('created_at').notNull().default(sql`SYSDATETIME()`),
  updatedAt: datetime2('updated_at').notNull().default(sql`SYSDATETIME()`),
});

// ----------------------------------------------------------- PORTFOLIOS
export const portfolios = mssqlTable('PORTFOLIOS', {
  id: int('id').primaryKey().identity(),
  categoryId: int('category_id').notNull().references(() => categories.id),
  judul: nvarchar('judul', { length: 100 }).notNull(),
  deskripsi: nvarchar('deskripsi', { length: 500 }),
  // Nullable agar selaras dengan skema SMBD; backend tetap mewajibkan gambar saat create.
  foto: nvarchar('foto', { length: 255 }),
  createdAt: datetime2('created_at').notNull().default(sql`SYSDATETIME()`),
  updatedAt: datetime2('updated_at').notNull().default(sql`SYSDATETIME()`),
});

// ----------------------------------------------------------- CART_ITEMS
export const cartItems = mssqlTable('CART_ITEMS', {
  id: int('id').primaryKey().identity(),
  userId: int('user_id').notNull().references(() => users.id),
  productId: int('product_id').notNull().references(() => products.id),
  qty: int('qty').notNull().default(1),
  createdAt: datetime2('created_at').notNull().default(sql`SYSDATETIME()`),
});

// --------------------------------------------------------------- ORDERS
export const orders = mssqlTable('ORDERS', {
  id: int('id').primaryKey().identity(),
  nomorPesanan: nvarchar('nomor_pesanan', { length: 30 }).notNull(),
  userId: int('user_id').notNull().references(() => users.id),
  totalHarga: decimal('total_harga', { precision: 12, scale: 2 }).notNull(),
  status: nvarchar('status', {
    length: 25,
    enum: [
      'menunggu_pembayaran',
      'diterima',
      'dikemas',
      'dikirim',
      'siap_diambil',
      'selesai',
      'dibatalkan',
    ],
  })
    .notNull()
    .default('menunggu_pembayaran'),
  metodePengambilan: nvarchar('metode_pengambilan', {
    length: 10,
    enum: ['kirim', 'ambil'],
  }).notNull(),
  alamatKirim: nvarchar('alamat_kirim', { length: 255 }),
  alasanBatal: nvarchar('alasan_batal', { length: 255 }),
  createdAt: datetime2('created_at').notNull().default(sql`SYSDATETIME()`),
  updatedAt: datetime2('updated_at').notNull().default(sql`SYSDATETIME()`),
});

// ---------------------------------------------------------- ORDER_ITEMS
export const orderItems = mssqlTable('ORDER_ITEMS', {
  id: int('id').primaryKey().identity(),
  orderId: int('order_id').notNull().references(() => orders.id),
  productId: int('product_id').notNull().references(() => products.id),
  qty: int('qty').notNull(),
  hargaSatuan: decimal('harga_satuan', { precision: 12, scale: 2 }).notNull(),
});

// ---------------------------------------------------------- PRINT_FILES
export const printFiles = mssqlTable('PRINT_FILES', {
  id: int('id').primaryKey().identity(),
  orderItemId: int('order_item_id').notNull().references(() => orderItems.id),
  jenisLayanan: nvarchar('jenis_layanan', {
    length: 20,
    enum: ['pas_foto', 'cetak_foto_besar', 'stiker'],
  }).notNull(),
  namaAsli: nvarchar('nama_asli', { length: 255 }).notNull(),
  pathFile: nvarchar('path_file', { length: 255 }).notNull(),
  ukuranByte: int('ukuran_byte').notNull(),
  mimeType: nvarchar('mime_type', { length: 100 }),
  ukuranCetak: nvarchar('ukuran_cetak', { length: 50 }),
  jenisKertas: nvarchar('jenis_kertas', { length: 50 }),
  jumlahCetak: int('jumlah_cetak'),
  createdAt: datetime2('created_at').notNull().default(sql`SYSDATETIME()`),
});

// ------------------------------------------------------------- PAYMENTS
export const payments = mssqlTable('PAYMENTS', {
  id: int('id').primaryKey().identity(),
  orderId: int('order_id').notNull().references(() => orders.id),
  metode: nvarchar('metode', { length: 10, enum: ['QRIS', 'transfer'] }).notNull(),
  jumlah: decimal('jumlah', { precision: 12, scale: 2 }).notNull(),
  buktiPath: nvarchar('bukti_path', { length: 255 }).notNull(),
  status: nvarchar('status', {
    length: 15,
    enum: ['menunggu', 'terverifikasi', 'ditolak'],
  })
    .notNull()
    .default('menunggu'),
  catatan: nvarchar('catatan', { length: 255 }),
  verifiedBy: int('verified_by').references(() => users.id),
  verifiedAt: datetime2('verified_at'),
  createdAt: datetime2('created_at').notNull().default(sql`SYSDATETIME()`),
});

// ------------------------------------------------------ ORDER_STATUS_LOGS
export const orderStatusLogs = mssqlTable('ORDER_STATUS_LOGS', {
  id: int('id').primaryKey().identity(),
  orderId: int('order_id').notNull().references(() => orders.id),
  status: nvarchar('status', {
    length: 25,
    enum: [
      'menunggu_pembayaran',
      'diterima',
      'dikemas',
      'dikirim',
      'siap_diambil',
      'selesai',
      'dibatalkan',
    ],
  }).notNull(),
  catatan: nvarchar('catatan', { length: 255 }),
  updatedBy: int('updated_by').references(() => users.id), // null = otomatis oleh sistem
  createdAt: datetime2('created_at').notNull().default(sql`SYSDATETIME()`),
});

// -------------------------------------------------------- NOTIFICATIONS
export const notifications = mssqlTable('NOTIFICATIONS', {
  id: int('id').primaryKey().identity(),
  userId: int('user_id').notNull().references(() => users.id),
  orderId: int('order_id').references(() => orders.id),
  pesan: nvarchar('pesan', { length: 255 }).notNull(),
  sudahDibaca: bit('sudah_dibaca').notNull().default(false),
  createdAt: datetime2('created_at').notNull().default(sql`SYSDATETIME()`),
});

// ----------------------------------------------------------- AUDIT_LOGS
export const auditLogs = mssqlTable('AUDIT_LOGS', {
  id: int('id').primaryKey().identity(),
  userId: int('user_id').references(() => users.id),
  action: nvarchar('action', { length: 50 }).notNull(),
  targetTable: nvarchar('target_table', { length: 50 }),
  targetId: int('target_id'),
  metadata: nvarchar('metadata', { length: 'max' }),
  createdAt: datetime2('created_at').notNull().default(sql`SYSDATETIME()`),
});

// ------------------------------------------------ PASSWORD_RESET_TOKENS
export const passwordResetTokens = mssqlTable('PASSWORD_RESET_TOKENS', {
  id: int('id').primaryKey().identity(),
  userId: int('user_id').notNull().references(() => users.id),
  tokenHash: nvarchar('token_hash', { length: 64 }).notNull(),
  expiresAt: datetime2('expires_at').notNull(),
  used: bit('used').notNull().default(false),
  createdAt: datetime2('created_at').notNull().default(sql`SYSDATETIME()`),
});

// ------------------------------------------------------------------ MEDIA
// Satu baris per objek Garage. Mendukung banyak foto per entitas tanpa
// menambah kolom foto baru. Kolom foto tunggal tetap menjadi cermin
// foto utama agar kontrak 49 endpoint tidak berubah.
export const media = mssqlTable('MEDIA', {
  id: int('id').primaryKey().identity(),
  entitas: nvarchar('entitas', {
    length: 30,
    enum: [
      'kategori',
      'produk',
      'portofolio',
      'print_file',
      'pembayaran',
      'aset',
      'mitra',
      'pegawai',
      'perusahaan',
      'pengiriman',
      'jurnal',
      'lainnya',
    ],
  }).notNull(),
  entitasId: int('entitas_id').notNull(),
  bucket: nvarchar('bucket', { length: 20, enum: ['public', 'private'] })
    .notNull()
    .default('public'),
  objectKey: nvarchar('object_key', { length: 255 }).notNull(),
  namaAsli: nvarchar('nama_asli', { length: 255 }),
  mimeType: nvarchar('mime_type', { length: 100 }),
  ukuranByte: int('ukuran_byte'),
  urutan: int('urutan').notNull().default(0),
  utama: bit('utama').notNull().default(false),
  createdAt: datetime2('created_at').notNull().default(sql`SYSDATETIME()`),
  deletedAt: datetime2('deleted_at'),
});