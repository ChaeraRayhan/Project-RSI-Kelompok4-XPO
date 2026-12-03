/**
 * Spesifikasi OpenAPI 3.0 untuk Xpress Photo API.
 * Dibuka di http://localhost:3001/docs setelah server berjalan.
 * Semua respons mengikuti envelope TSD: { status, data, message, errors } (+ error_code, meta).
 */

type Schema = Record<string, unknown>;

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const responseRef = (name: string) => ({ $ref: `#/components/responses/${name}` });

const obj = (properties: Record<string, Schema>, required: string[] = []): Schema => ({
  type: 'object',
  properties,
  ...(required.length ? { required } : {}),
});

const str = (extra: Schema = {}): Schema => ({ type: 'string', ...extra });
const int = (extra: Schema = {}): Schema => ({ type: 'integer', ...extra });
const num = (extra: Schema = {}): Schema => ({ type: 'number', ...extra });
const bool = (extra: Schema = {}): Schema => ({ type: 'boolean', ...extra });
const file = (description: string): Schema => ({ type: 'string', format: 'binary', description });

const PASSWORD_PATTERN = '^(?=.*[A-Za-z])(?=.*\\d).{8,72}$';
const PHONE_PATTERN = '^(08\\d{8,11}|\\+628\\d{8,11})$';
const NAME_PATTERN = "^[\\p{L} .'\\u2019]+$";
const JENIS_LAYANAN = { type: 'string', enum: ['pas_foto', 'cetak_foto_besar', 'stiker'] };

// Envelope sukses dengan data tertentu (dan meta bila berupa daftar).
const success = (description: string, data: Schema, withMeta = false) => ({
  description,
  content: {
    'application/json': {
      schema: {
        type: 'object',
        properties: {
          status: str({ example: 'success' }),
          data,
          message: str({ example: description }),
          errors: { nullable: true, example: null },
          ...(withMeta ? { meta: ref('Meta') } : {}),
        },
        required: ['status', 'data', 'message', 'errors'],
      },
    },
  },
});

const empty = (description: string) => success(description, { nullable: true, example: null });

interface OpSpec {
  summary: string;
  tag: string;
  auth?: boolean;
  params?: string[];
  query?: Schema[];
  body?: Schema;
  multipart?: boolean;
  responses: Record<string, unknown>;
  description?: string;
}

function op(spec: OpSpec) {
  const parameters: Schema[] = [
    ...(spec.params ?? []).map((name) => ({
      name,
      in: 'path',
      required: true,
      schema: { type: 'integer', minimum: 1 },
    })),
    ...(spec.query ?? []),
  ];
  return {
    summary: spec.summary,
    description: spec.description,
    tags: [spec.tag],
    ...(spec.auth ? { security: [{ bearerAuth: [] }] } : {}),
    ...(parameters.length ? { parameters } : {}),
    ...(spec.body
      ? {
          requestBody: {
            required: true,
            content: {
              [spec.multipart ? 'multipart/form-data' : 'application/json']: { schema: spec.body },
            },
          },
        }
      : {}),
    responses: spec.responses,
  };
}

const q = (name: string, schema: Schema, description?: string): Schema => ({
  name,
  in: 'query',
  required: false,
  description,
  schema,
});

const PAGE = q('page', int({ minimum: 1, default: 1 }), 'Nomor halaman');
const PER_PAGE = q('per_page', int({ minimum: 1, maximum: 100, default: 15 }), 'Jumlah data per halaman (maks 100)');

const COMMON_ERRORS = {
  401: responseRef('Unauthorized'),
  403: responseRef('Forbidden'),
  404: responseRef('NotFound'),
  409: responseRef('Conflict'),
  422: responseRef('ValidationError'),
  429: responseRef('RateLimited'),
  500: responseRef('ServerError'),
};

const authed = (responses: Record<string, unknown>) => ({ ...COMMON_ERRORS, ...responses });

export const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Xpress Photo API',
    version: '1.0.0',
    description:
      'Backend XPO (Xpress Photo Salatiga). Login lewat /auth/login: token disimpan di cookie HttpOnly dan otomatis terkirim pada request berikutnya. ' +
      'Tombol Authorize (Bearer) tetap bisa dipakai sebagai cadangan. ' +
      'Setiap respons memakai envelope { status, data, message, errors }; error menambahkan error_code (mis. ERR-LGN-03).',
  },
  servers: [{ url: 'http://localhost:3001', description: 'Development lokal' }],
  tags: [
    { name: 'Sistem', description: 'Pemeriksaan kesehatan server' },
    { name: 'Autentikasi', description: 'Registrasi, login, data akun, dan reset password' },
    { name: 'Profil', description: 'Ubah profil dan password pengguna yang login' },
    { name: 'Kategori', description: 'Kategori produk dan portofolio' },
    { name: 'Produk', description: 'Katalog produk (harga hanya tampil saat login)' },
    { name: 'Portofolio', description: 'Galeri hasil karya' },
    { name: 'Keranjang', description: 'Keranjang belanja customer' },
    { name: 'Pesanan', description: 'Pesanan, upload foto cetak, pembayaran, dan status' },
    { name: 'Pembayaran', description: 'Verifikasi pembayaran dan bukti pembayaran' },
    { name: 'Notifikasi', description: 'Notifikasi pengguna' },
    { name: 'Admin', description: 'Manajemen akun, log audit, dan dashboard (Super Admin)' },
  ],
  paths: {
    '/api/v1/health': {
      get: op({
        summary: 'Memeriksa status server dan database',
        tag: 'Sistem',
        responses: {
          200: success('Server aktif', obj({ status: str({ example: 'ok' }), database: str({ example: 'connected' }), timestamp: str({ format: 'date-time' }) })),
          503: responseRef('ServiceUnavailable'),
        },
      }),
    },

    // ---------------------------------------------------------------- AUTENTIKASI
    '/api/v1/auth/register': {
      post: op({
        summary: 'Registrasi customer baru',
        description: 'Role dan status ditentukan server (customer, aktif). Email atau nomor HP tidak boleh sama dengan akun lain.',
        tag: 'Autentikasi',
        body: obj(
          {
            nama: str({ minLength: 3, maxLength: 100, pattern: NAME_PATTERN, example: 'Budi Santoso' }),
            email: str({ format: 'email', maxLength: 100, example: 'budi@example.com' }),
            noHp: str({ pattern: PHONE_PATTERN, example: '081234567890' }),
            alamat: str({ minLength: 1, maxLength: 255, example: 'Jl. Merdeka No. 1, Salatiga' }),
            password: str({ minLength: 8, maxLength: 72, pattern: PASSWORD_PATTERN, example: 'Password123' }),
          },
          ['nama', 'email', 'noHp', 'alamat', 'password'],
        ),
        responses: {
          201: success('Registrasi berhasil', obj({ id: int(), nama: str(), email: str(), role: str({ example: 'customer' }), status: str({ example: 'aktif' }) })),
          ...COMMON_ERRORS,
        },
      }),
    },
    '/api/v1/auth/login': {
      post: op({
        summary: 'Login (token JWT dipasang di cookie HttpOnly)',
        description: 'Pesan gagal dibuat generik untuk email salah, password salah, dan akun diblokir (ERR-LGN-03 / ERR-LGN-04).',
        tag: 'Autentikasi',
        body: obj(
          { email: str({ format: 'email', example: 'stiven@gmail.com' }), password: str({ minLength: 8, example: 'Password123!' }) },
          ['email', 'password'],
        ),
        responses: {
          200: success(
            'Login berhasil',
            obj({
              expires_in: int({ example: 86400 }),
              user: obj({ id: int(), nama: str(), email: str(), role: str() }),
            }),
          ),
          ...COMMON_ERRORS,
        },
      }),
    },
    '/api/v1/auth/me': {
      get: op({
        summary: 'Data akun yang sedang login',
        description: 'Data diambil dari database dan status akun diperiksa setiap kali.',
        tag: 'Autentikasi',
        auth: true,
        responses: authed({
          200: success('Data akun berhasil diambil', obj({ id: int(), nama: str(), email: str(), noHp: str(), alamat: str({ nullable: true }), role: str(), status: str() })),
        }),
      }),
    },
    '/api/v1/auth/logout': {
      post: op({
        summary: 'Logout (dicatat di audit log)',
        description: 'Menghapus cookie login. Dicatat di audit log bila sesi masih valid.',
        tag: 'Autentikasi',
        responses: { 200: empty('Logout berhasil') },
      }),
    },
    '/api/v1/auth/forgot-password': {
      post: op({
        summary: 'Meminta tautan reset password',
        description: 'Balasan selalu sama, baik email terdaftar maupun tidak.',
        tag: 'Autentikasi',
        body: obj({ email: str({ format: 'email' }) }, ['email']),
        responses: {
          200: empty('Jika email terdaftar, tautan reset telah dikirim'),
          ...COMMON_ERRORS,
        },
      }),
    },
    '/api/v1/auth/reset-password': {
      post: op({
        summary: 'Mengganti password memakai token dari email',
        tag: 'Autentikasi',
        body: obj(
          {
            token: str({ pattern: '^[a-f0-9]{64}$' }),
            password: str({ minLength: 8, maxLength: 72, pattern: PASSWORD_PATTERN }),
            confirmPassword: str(),
          },
          ['token', 'password', 'confirmPassword'],
        ),
        responses: {
          200: empty('Password berhasil diubah'),
          ...COMMON_ERRORS,
        },
      }),
    },

    // ---------------------------------------------------------------- PROFIL
    '/api/v1/profile': {
      get: op({
        summary: 'Profil pengguna',
        tag: 'Profil',
        auth: true,
        responses: authed({ 200: success('Profil berhasil diambil', obj({ id: int(), nama: str(), email: str(), noHp: str(), alamat: str({ nullable: true }), role: str() })) }),
      }),
      put: op({
        summary: 'Ubah profil (nama, no. HP, alamat wajib)',
        tag: 'Profil',
        auth: true,
        body: obj(
          { nama: str({ pattern: NAME_PATTERN }), noHp: str({ pattern: PHONE_PATTERN }), alamat: str({ maxLength: 255 }) },
          ['nama', 'noHp', 'alamat'],
        ),
        responses: authed({ 200: success('Profil berhasil diperbarui', obj({ id: int(), nama: str(), email: str(), noHp: str(), alamat: str({ nullable: true }), role: str() })) }),
      }),
    },
    '/api/v1/profile/password': {
      put: op({
        summary: 'Ubah password',
        tag: 'Profil',
        auth: true,
        body: obj(
          {
            passwordLama: str({ minLength: 1 }),
            passwordBaru: str({ minLength: 8, maxLength: 72, pattern: PASSWORD_PATTERN }),
            konfirmasiPassword: str(),
          },
          ['passwordLama', 'passwordBaru', 'konfirmasiPassword'],
        ),
        responses: authed({ 200: empty('Password berhasil diubah') }),
      }),
    },

    // ---------------------------------------------------------------- KATEGORI
    '/api/v1/categories': {
      get: op({
        summary: 'Daftar kategori',
        tag: 'Kategori',
        responses: { 200: success('Daftar kategori berhasil diambil', { type: 'array', items: ref('Category') }) },
      }),
      post: op({
        summary: 'Tambah kategori (Admin / Super Admin)',
        tag: 'Kategori',
        auth: true,
        body: obj({ nama: str({ maxLength: 100 }), deskripsi: str({ maxLength: 255, nullable: true }) }, ['nama']),
        responses: authed({ 201: success('Kategori berhasil disimpan', ref('Category')) }),
      }),
    },
    '/api/v1/categories/{id}': {
      put: op({
        summary: 'Ubah kategori (Admin / Super Admin)',
        tag: 'Kategori',
        auth: true,
        params: ['id'],
        body: obj({ nama: str({ maxLength: 100 }), deskripsi: str({ maxLength: 255, nullable: true }) }, ['nama']),
        responses: authed({ 200: success('Kategori berhasil diperbarui', ref('Category')) }),
      }),
      delete: op({
        summary: 'Hapus kategori (ditolak bila masih dipakai produk)',
        tag: 'Kategori',
        auth: true,
        params: ['id'],
        responses: authed({ 200: empty('Kategori berhasil dihapus') }),
      }),
    },

    // ---------------------------------------------------------------- PRODUK
    '/api/v1/products': {
      get: op({
        summary: 'Daftar produk',
        description: 'Harga hanya terisi jika request membawa token; selain itu null.',
        tag: 'Produk',
        query: [
          q('search', str(), 'Cari berdasarkan nama'),
          q('category', int({ minimum: 1 }), 'Filter kategori (categoryId juga diterima)'),
          q('subkategori', str({ maxLength: 50 }), 'Filter subkategori, nama persis (mis. Album Magnetik)'),
          PAGE,
          PER_PAGE,
        ],
        responses: { 200: success('Daftar produk berhasil diambil', { type: 'array', items: ref('Product') }, true), ...COMMON_ERRORS },
      }),
      post: op({
        summary: 'Tambah produk (gambar wajib, maks 2 MB)',
        tag: 'Produk',
        auth: true,
        multipart: true,
        body: obj(
          {
            nama: str({ maxLength: 100 }),
            deskripsi: str({ maxLength: 500 }),
            spesifikasi: str({ maxLength: 1000 }),
            harga: num({ minimum: 0, exclusiveMinimum: true, example: 15000 }),
            stok: int({ minimum: 0, maximum: 9999 }),
            categoryId: int({ minimum: 1 }),
            subkategori: str({ maxLength: 50 }),
            gambar: file('JPG/PNG maks 2 MB'),
          },
          ['nama', 'harga', 'stok', 'categoryId', 'gambar'],
        ),
        responses: authed({ 201: success('Produk berhasil disimpan', ref('Product')) }),
      }),
    },
    '/api/v1/products/{id}': {
      get: op({
        summary: 'Detail produk',
        tag: 'Produk',
        params: ['id'],
        responses: { 200: success('Detail produk berhasil diambil', ref('Product')), ...COMMON_ERRORS },
      }),
      put: op({
        summary: 'Ubah produk (gambar opsional; stokAwal opsional, 409 ERR-STK-01 bila stok sudah berubah)',
        tag: 'Produk',
        auth: true,
        params: ['id'],
        multipart: true,
        body: obj({
          nama: str({ maxLength: 100 }),
          deskripsi: str({ maxLength: 500 }),
          spesifikasi: str({ maxLength: 1000 }),
          harga: num({ minimum: 0, exclusiveMinimum: true }),
          stok: int({ minimum: 0, maximum: 9999 }),
          categoryId: int({ minimum: 1 }),
          subkategori: str({ maxLength: 50 }),
          gambar: file('JPG/PNG maks 2 MB'),
        }),
        responses: authed({ 200: success('Produk berhasil disimpan', ref('Product')) }),
      }),
      delete: op({
        summary: 'Hapus produk',
        description: 'Produk yang belum pernah dipesan dihapus permanen. Produk yang sudah pernah dipesan diarsipkan (status arsip) dan hilang dari katalog, riwayat pesanan tetap utuh.',
        tag: 'Produk',
        auth: true,
        params: ['id'],
        responses: authed({ 200: empty('Produk berhasil dihapus') }),
      }),
    },

    // ---------------------------------------------------------------- PORTOFOLIO
    '/api/v1/portfolios': {
      get: op({
        summary: 'Daftar portofolio',
        tag: 'Portofolio',
        query: [q('category', int({ minimum: 1 })), PAGE, PER_PAGE],
        responses: { 200: success('Daftar portofolio berhasil diambil', { type: 'array', items: ref('Portfolio') }, true), ...COMMON_ERRORS },
      }),
      post: op({
        summary: 'Tambah portofolio (gambar wajib, maks 10 MB)',
        tag: 'Portofolio',
        auth: true,
        multipart: true,
        body: obj(
          { judul: str({ maxLength: 100 }), categoryId: int({ minimum: 1 }), deskripsi: str({ maxLength: 500 }), gambar: file('JPG/PNG maks 10 MB') },
          ['judul', 'categoryId', 'gambar'],
        ),
        responses: authed({ 201: success('Portofolio berhasil disimpan', ref('Portfolio')) }),
      }),
    },
    '/api/v1/portfolios/{id}': {
      get: op({
        summary: 'Detail portofolio',
        tag: 'Portofolio',
        params: ['id'],
        responses: { 200: success('Detail portofolio berhasil diambil', ref('Portfolio')), ...COMMON_ERRORS },
      }),
      put: op({
        summary: 'Ubah portofolio (gambar opsional)',
        tag: 'Portofolio',
        auth: true,
        params: ['id'],
        multipart: true,
        body: obj({ judul: str({ maxLength: 100 }), categoryId: int({ minimum: 1 }), deskripsi: str({ maxLength: 500 }), gambar: file('JPG/PNG maks 10 MB') }, ['judul', 'categoryId']),
        responses: authed({ 200: success('Portofolio berhasil disimpan', ref('Portfolio')) }),
      }),
      delete: op({
        summary: 'Hapus portofolio',
        tag: 'Portofolio',
        auth: true,
        params: ['id'],
        responses: authed({ 200: empty('Portofolio berhasil dihapus') }),
      }),
    },

    // ---------------------------------------------------------------- KERANJANG
    '/api/v1/cart': {
      get: op({
        summary: 'Isi keranjang',
        tag: 'Keranjang',
        auth: true,
        responses: authed({ 200: success('Keranjang berhasil diambil', obj({ items: { type: 'array', items: ref('CartItem') }, total: num() })) }),
      }),
      post: op({
        summary: 'Tambah produk ke keranjang',
        tag: 'Keranjang',
        auth: true,
        body: obj({ productId: int({ minimum: 1 }), qty: int({ minimum: 1 }) }, ['productId', 'qty']),
        responses: authed({ 201: success('Produk ditambahkan ke keranjang', obj({ items: { type: 'array', items: ref('CartItem') }, total: num() })) }),
      }),
    },
    '/api/v1/cart/{itemId}': {
      put: op({
        summary: 'Ubah jumlah item',
        tag: 'Keranjang',
        auth: true,
        params: ['itemId'],
        body: obj({ qty: int({ minimum: 1 }) }, ['qty']),
        responses: authed({ 200: success('Jumlah diperbarui', obj({ items: { type: 'array', items: ref('CartItem') }, total: num() })) }),
      }),
      delete: op({
        summary: 'Hapus item dari keranjang',
        tag: 'Keranjang',
        auth: true,
        params: ['itemId'],
        responses: authed({ 200: empty('Item dihapus dari keranjang') }),
      }),
    },

    // ---------------------------------------------------------------- PESANAN
    '/api/v1/orders': {
      get: op({
        summary: 'Daftar pesanan (customer: milik sendiri; admin: semua)',
        tag: 'Pesanan',
        auth: true,
        query: [q('status', str({ enum: ['menunggu_pembayaran', 'diterima', 'dikemas', 'dikirim', 'siap_diambil', 'selesai', 'dibatalkan'] })), PAGE, PER_PAGE],
        responses: authed({ 200: success('Daftar pesanan berhasil diambil', { type: 'array', items: ref('Order') }, true) }),
      }),
      post: op({
        summary: 'Buat pesanan dari keranjang (customer)',
        tag: 'Pesanan',
        auth: true,
        body: obj(
          {
            metodePengambilan: str({ enum: ['kirim', 'ambil'] }),
            alamatKirim: str({ maxLength: 255, description: 'Wajib jika metodePengambilan = kirim' }),
            catatan: str({ maxLength: 255 }),
          },
          ['metodePengambilan'],
        ),
        responses: authed({ 201: success('Pesanan berhasil dibuat', ref('Order')) }),
      }),
    },
    '/api/v1/orders/{id}': {
      get: op({
        summary: 'Detail pesanan',
        tag: 'Pesanan',
        auth: true,
        params: ['id'],
        responses: authed({ 200: success('Detail pesanan berhasil diambil', ref('Order')) }),
      }),
    },
    '/api/v1/orders/{id}/tracking': {
      get: op({
        summary: 'Riwayat status pesanan',
        tag: 'Pesanan',
        auth: true,
        params: ['id'],
        responses: authed({ 200: success('Riwayat status berhasil diambil', { type: 'array', items: obj({ status: str(), catatan: str({ nullable: true }), waktu: str({ format: 'date-time' }) }) }) }),
      }),
    },
    '/api/v1/orders/{id}/files': {
      post: op({
        summary: 'Upload foto cetak untuk pesanan (customer)',
        description: 'orderItemId opsional. Bila kosong, dipakai item pertama pada pesanan.',
        tag: 'Pesanan',
        auth: true,
        params: ['id'],
        multipart: true,
        body: obj(
          {
            file_foto: file('JPG/PNG maks 20 MB'),
            jenisLayanan: JENIS_LAYANAN,
            ukuranCetak: str({ maxLength: 50, example: '4R' }),
            jenisKertas: str({ maxLength: 50, example: 'Glossy' }),
            jumlahCetak: int({ minimum: 1, maximum: 9999 }),
            orderItemId: int({ minimum: 1 }),
          },
          ['file_foto', 'jenisLayanan', 'ukuranCetak', 'jenisKertas', 'jumlahCetak'],
        ),
        responses: authed({ 201: success('Foto berhasil diunggah', ref('PrintFile')) }),
      }),
    },
    '/api/v1/orders/{id}/payment': {
      post: op({
        summary: 'Upload bukti pembayaran (customer)',
        description: 'Pesanan harus menunggu_pembayaran (ERR-PAY-05). Jika masih ada bukti yang menunggu verifikasi, bukti lama diganti. Error: ERR-PAY-01 (format, 415), ERR-PAY-02 (ukuran, 413), ERR-PAY-03 (422).',
        tag: 'Pesanan',
        auth: true,
        params: ['id'],
        multipart: true,
        body: obj(
          {
            bukti_pembayaran: file('JPG/PNG maks 20 MB'),
            metode: str({ enum: ['QRIS', 'transfer'] }),
            jumlahBayar: num({ minimum: 0, exclusiveMinimum: true, description: 'Opsional, harus sama dengan total pesanan' }),
          },
          ['bukti_pembayaran', 'metode'],
        ),
        responses: authed({ 201: success('Bukti pembayaran terkirim, menunggu verifikasi.', ref('Payment')) }),
      }),
    },
    '/api/v1/orders/{id}/status': {
      patch: op({
        summary: 'Ubah status pesanan (Admin / Super Admin)',
        description: 'Alur: menunggu_pembayaran → diterima (wajib ada pembayaran terverifikasi, ERR-STS-03) → dikemas → dikirim (kirim) atau siap_diambil (ambil) → selesai. Transisi lain: ERR-STS-01.',
        tag: 'Pesanan',
        auth: true,
        params: ['id'],
        body: obj({ status: str({ enum: ['diterima', 'dikemas', 'dikirim', 'siap_diambil', 'selesai'] }), catatan: str({ maxLength: 255 }) }, ['status']),
        responses: authed({ 200: success('Status pesanan diperbarui', ref('Order')) }),
      }),
    },
    '/api/v1/orders/{id}/cancel': {
      patch: op({
        summary: 'Batalkan pesanan (Customer, Admin, Super Admin)',
        description: 'Customer: pesanan sendiri saat menunggu_pembayaran atau diterima. Admin dan Super Admin: pesanan mana pun sampai dikemas. Stok dikembalikan; bukti bayar yang menunggu ditolak otomatis; perluRefund = true bila pesanan sudah lunas (refund manual). Error: ERR-BTL-01 (409), ERR-BTL-02 (404), ERR-BTL-04 (422).',
        tag: 'Pesanan',
        auth: true,
        params: ['id'],
        body: obj({ alasan: str({ minLength: 3, maxLength: 255 }) }, ['alasan']),
        responses: authed({ 200: success('Pesanan berhasil dibatalkan', ref('Order')) }),
      }),
    },
    '/api/v1/order-files/{id}': {
      get: op({
        summary: 'URL unduh foto cetak (bertanda tangan, 300 detik)',
        description: 'Mengembalikan URL, bukan isi file. Akses staf dicatat sebagai DATA_EXPORTED.',
        tag: 'Pesanan',
        auth: true,
        params: ['id'],
        responses: authed({ 200: success('URL file berhasil dibuat', obj({ url: str({ format: 'uri' }), expires_in: int({ example: 300 }) })) }),
      }),
    },

    // ---------------------------------------------------------------- PEMBAYARAN
    '/api/v1/payments': {
      get: op({
        summary: 'Daftar pembayaran (Admin / Super Admin)',
        tag: 'Pembayaran',
        auth: true,
        query: [q('status', str({ enum: ['menunggu', 'terverifikasi', 'ditolak', 'semua'], default: 'menunggu' })), PAGE, PER_PAGE],
        responses: authed({ 200: success('Daftar pembayaran berhasil diambil', { type: 'array', items: ref('Payment') }, true) }),
      }),
    },
    '/api/v1/payments/{id}/verify': {
      patch: op({
        summary: 'Verifikasi atau tolak pembayaran (Admin / Super Admin)',
        description: 'Status terverifikasi mengubah pesanan menjadi diterima. Status ditolak wajib disertai catatan.',
        tag: 'Pembayaran',
        auth: true,
        params: ['id'],
        body: {
          oneOf: [
            obj({ status: str({ enum: ['terverifikasi'] }), catatan: str({ maxLength: 255 }) }, ['status']),
            obj({ status: str({ enum: ['ditolak'] }), catatan: str({ minLength: 3, maxLength: 255 }) }, ['status', 'catatan']),
          ],
        },
        responses: authed({ 200: success('Verifikasi pembayaran berhasil', ref('Payment')) }),
      }),
    },
    '/api/v1/payments/{id}/proof': {
      get: op({
        summary: 'URL bukti pembayaran (bertanda tangan, 300 detik)',
        description: 'Customer hanya dapat membuka bukti miliknya sendiri.',
        tag: 'Pembayaran',
        auth: true,
        params: ['id'],
        responses: authed({ 200: success('URL bukti pembayaran berhasil dibuat', obj({ url: str({ format: 'uri' }), expires_in: int({ example: 300 }) })) }),
      }),
    },

    // ---------------------------------------------------------------- NOTIFIKASI
    '/api/v1/notifications': {
      get: op({
        summary: 'Daftar notifikasi',
        tag: 'Notifikasi',
        auth: true,
        query: [q('unread', str({ enum: ['true', 'false'] }), 'Hanya yang belum dibaca'), PAGE, PER_PAGE],
        responses: authed({ 200: success('Daftar notifikasi berhasil diambil', { type: 'array', items: ref('Notification') }, true) }),
      }),
    },
    '/api/v1/notifications/{id}/read': {
      patch: op({
        summary: 'Tandai notifikasi sudah dibaca',
        tag: 'Notifikasi',
        auth: true,
        params: ['id'],
        responses: authed({ 200: success('Notifikasi ditandai sudah dibaca', ref('Notification')) }),
      }),
    },

    // ---------------------------------------------------------------- ADMIN
    '/api/v1/admin/users': {
      get: op({
        summary: 'Daftar pengguna (Super Admin)',
        tag: 'Admin',
        auth: true,
        query: [
          q('role', str({ enum: ['customer', 'admin', 'super_admin'] })),
          q('status_akun', str({ enum: ['aktif', 'blokir'] })),
          q('search', str({ maxLength: 100 }), 'Cari nama atau email'),
          PAGE,
          PER_PAGE,
        ],
        responses: authed({ 200: success('Daftar pengguna berhasil diambil', { type: 'array', items: ref('AdminUser') }, true) }),
      }),
      post: op({
        summary: 'Buat akun Admin (role admin, status aktif)',
        tag: 'Admin',
        auth: true,
        body: obj(
          {
            nama: str({ minLength: 3, maxLength: 100, pattern: NAME_PATTERN }),
            email: str({ format: 'email' }),
            noHp: str({ pattern: PHONE_PATTERN }),
            alamat: str({ maxLength: 255, nullable: true }),
            password: str({ minLength: 8, maxLength: 72, pattern: PASSWORD_PATTERN }),
          },
          ['nama', 'email', 'noHp', 'password'],
        ),
        responses: authed({ 201: success('Akun Admin berhasil dibuat', ref('AdminUser')) }),
      }),
    },
    '/api/v1/admin/users/{id}': {
      put: op({
        summary: 'Ubah profil Admin / Super Admin (wajib verifikasi Super Admin)',
        description: 'emailVerifikasi dan passwordVerifikasi adalah email dan password Super Admin yang sedang login. Salah isi → 403 ERR-ADM-01. Customer tidak dapat diubah lewat endpoint ini.',
        tag: 'Admin',
        auth: true,
        params: ['id'],
        body: obj(
          {
            nama: str({ minLength: 3, maxLength: 100, pattern: NAME_PATTERN }),
            noHp: str({ pattern: PHONE_PATTERN }),
            alamat: str({ maxLength: 255, nullable: true }),
            password: str({ minLength: 8, maxLength: 72, pattern: PASSWORD_PATTERN }),
            role: str({ enum: ['admin', 'super_admin'], description: 'Perubahan role dicatat ROLE_CHANGED' }),
            emailVerifikasi: str({ format: 'email' }),
            passwordVerifikasi: str({ minLength: 1 }),
          },
          ['emailVerifikasi', 'passwordVerifikasi'],
        ),
        responses: authed({ 200: success('Akun berhasil diperbarui', ref('AdminUser')) }),
      }),
      delete: op({
        summary: 'Hapus akun (soft delete, wajib alasan)',
        tag: 'Admin',
        auth: true,
        params: ['id'],
        body: obj({ alasanStatus: str({ minLength: 3, maxLength: 255 }) }, ['alasanStatus']),
        responses: authed({ 200: success('Akun berhasil dihapus (soft delete)', obj({ id: int(), status: str({ example: 'dihapus' }) })) }),
      }),
    },
    '/api/v1/admin/users/{id}/status': {
      patch: op({
        summary: 'Blokir atau aktifkan akun (wajib alasan)',
        description: 'Hanya akun Customer dan Admin yang bisa diblokir/dihapus. Akun sendiri dan akun Super Admin ditolak (ERR-ACC-04, 409).',
        tag: 'Admin',
        auth: true,
        params: ['id'],
        body: obj({ status: str({ enum: ['aktif', 'blokir'] }), alasanStatus: str({ minLength: 3, maxLength: 255 }) }, ['status', 'alasanStatus']),
        responses: authed({ 200: success('Status akun berhasil diperbarui', obj({ id: int(), status: str() })) }),
      }),
    },
    '/api/v1/admin/logs': {
      get: op({
        summary: 'Log audit aktivitas',
        tag: 'Admin',
        auth: true,
        query: [
          q('tanggal_mulai', str({ format: 'date' })),
          q('tanggal_akhir', str({ format: 'date' })),
          q('id_user', int({ minimum: 1 })),
          q('aktivitas', str({ maxLength: 50, example: 'LOGIN_SUCCESS' })),
          q('targetTable', str({ maxLength: 50 })),
          PAGE,
          PER_PAGE,
        ],
        responses: authed({ 200: success('Log aktivitas berhasil diambil', { type: 'array', items: ref('AuditLog') }, true) }),
      }),
    },
    '/api/v1/admin/dashboard': {
      get: op({
        summary: 'Ringkasan dashboard dan status sistem (Super Admin)',
        description: 'Mencatat ADMIN_PANEL_ACCESS pada audit log.',
        tag: 'Admin',
        auth: true,
        responses: authed({
          200: success(
            'Data dashboard sistem berhasil diambil',
            obj({
              sistem: obj({ system_status: str(), server_status: str(), database_status: str(), api_status: str(), server_uptime_detik: int(), last_checked: str({ format: 'date-time' }) }),
              orders: obj({ total: int(), perStatus: obj({}), hariIni: int() }),
              pembayaranMenunggu: int(),
              pendapatan: obj({ total: num(), bulanIni: num() }),
              pengguna: obj({ customer: int(), admin: int(), super_admin: int(), diblokir: int() }),
              stokMenipis: { type: 'array', items: obj({ id: int(), nama: str(), stok: int() }) },
              pesananTerbaru: { type: 'array', items: obj({}) },
            }),
          ),
        }),
      }),
    },
  },

  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      Meta: obj({
        current_page: int({ example: 1 }),
        per_page: int({ example: 15 }),
        total: int({ example: 42 }),
        last_page: int({ example: 3 }),
      }),
      Error: obj(
        {
          status: str({ example: 'error' }),
          data: { nullable: true, example: null },
          message: str({ example: 'Input tidak valid' }),
          errors: { nullable: true, description: 'Daftar { field, message } untuk validasi' },
          error_code: str({ example: 'ERR-VAL-01' }),
        },
        ['status', 'message', 'error_code'],
      ),
      Category: obj({ id: int(), nama: str(), deskripsi: str({ nullable: true }) }),
      Product: obj({
        id: int(),
        nama: str(),
        deskripsi: str({ nullable: true }),
        spesifikasi: str({ nullable: true }),
        harga: num({ nullable: true, description: 'null bila request tanpa login' }),
        stok: int(),
        categoryId: int(),
        subkategori: str({ nullable: true }),
        namaKategori: str(),
        fotoUrl: str({ nullable: true, format: 'uri' }),
      }),
      Portfolio: obj({
        id: int(),
        judul: str(),
        categoryId: int(),
        namaKategori: str(),
        deskripsi: str({ nullable: true }),
        fotoUrl: str({ nullable: true, format: 'uri' }),
      }),
      CartItem: obj({
        id: int(),
        product: obj({ id: int(), nama: str(), harga: num(), fotoUrl: str({ nullable: true }) }),
        qty: int(),
        subtotal: num(),
      }),
      Order: obj({
        id: int(),
        nomorPesanan: str(),
        status: str(),
        metodePengambilan: str({ enum: ['kirim', 'ambil'] }),
        alamatKirim: str({ nullable: true }),
        totalHarga: num(),
        createdAt: str({ format: 'date-time' }),
        namaCustomer: str({ description: 'Hanya di daftar pesanan untuk admin dan super admin.' }),
        pelanggan: obj({ nama: str(), noHp: str({ nullable: true }), alamat: str({ nullable: true }), email: str() }, []),
      }),
      PrintFile: obj({
        id: int(),
        orderItemId: int(),
        jenisLayanan: JENIS_LAYANAN,
        ukuranCetak: str(),
        jenisKertas: str(),
        jumlahCetak: int(),
        namaAsli: str(),
        ukuranByte: int(),
        createdAt: str({ format: 'date-time' }),
      }),
      Payment: obj({
        id: int(),
        orderId: int(),
        metode: str({ enum: ['QRIS', 'transfer'] }),
        status: str({ enum: ['menunggu', 'terverifikasi', 'ditolak'] }),
        jumlah: num(),
        catatan: str({ nullable: true }),
        createdAt: str({ format: 'date-time' }),
      }),
      Notification: obj({
        id: int(),
        idPesanan: int({ nullable: true }),
        pesan: str(),
        dibaca: bool(),
        waktu: str({ format: 'date-time' }),
      }),
      AdminUser: obj({
        id: int(),
        nama: str(),
        email: str(),
        noHp: str(),
        alamat: str({ nullable: true }),
        role: str({ enum: ['customer', 'admin', 'super_admin'] }),
        status: str({ enum: ['aktif', 'blokir'] }),
        createdAt: str({ format: 'date-time' }),
      }),
      AuditLog: obj({
        id: int(),
        userId: int({ nullable: true }),
        action: str({ example: 'LOGIN_SUCCESS' }),
        targetTable: str({ nullable: true }),
        targetId: int({ nullable: true }),
        metadata: { nullable: true },
        createdAt: str({ format: 'date-time' }),
      }),
    },
    responses: {
      Unauthorized: { description: 'Belum login atau token tidak valid (ERR-AUTH-01).', content: { 'application/json': { schema: ref('Error') } } },
      Forbidden: { description: 'Tidak memiliki izin, atau akun diblokir (ERR-AUTH-02 / ERR-LGN-04).', content: { 'application/json': { schema: ref('Error') } } },
      NotFound: { description: 'Data tidak ditemukan (ERR-NTF-01).', content: { 'application/json': { schema: ref('Error') } } },
      Conflict: { description: 'Data bentrok atau aturan bisnis dilanggar (ERR-CNF-01, ERR-STS-01, dll.).', content: { 'application/json': { schema: ref('Error') } } },
      ValidationError: { description: 'Input tidak valid (ERR-VAL-01). Daftar kesalahan ada di `errors`.', content: { 'application/json': { schema: ref('Error') } } },
      RateLimited: { description: 'Terlalu banyak percobaan (ERR-RATE-01).', content: { 'application/json': { schema: ref('Error') } } },
      ServerError: { description: 'Kesalahan server (ERR-SYS-01).', content: { 'application/json': { schema: ref('Error') } } },
      ServiceUnavailable: { description: 'Database tidak terjangkau (ERR-SYS-01).', content: { 'application/json': { schema: ref('Error') } } },
    },
  },
};
