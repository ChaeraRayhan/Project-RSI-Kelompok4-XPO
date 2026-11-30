import 'dotenv/config';

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Variabel environment ${name} belum diisi di .env`);
  }
  return value;
}

function numberValue(name: string, fallback: number, minimum: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;

  const value = Number(raw);
  if (!Number.isFinite(value) || value < minimum) {
    throw new Error(`Variabel environment ${name} harus berupa angka minimal ${minimum}`);
  }
  return value;
}

/** Secret JWT wajib cukup panjang (TSD 6.2: minimal 256-bit). */
function requiredSecret(name: string, minLength: number): string {
  const value = required(name);
  if (value.length < minLength) {
    throw new Error(`Variabel environment ${name} minimal ${minLength} karakter acak`);
  }
  return value;
}

function booleanValue(name: string, fallback: boolean): boolean {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  if (raw !== 'true' && raw !== 'false') {
    throw new Error(`Variabel environment ${name} harus bernilai true atau false`);
  }
  return raw === 'true';
}

function sameSiteValue(name: string, fallback: 'lax' | 'strict' | 'none'): 'lax' | 'strict' | 'none' {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  if (raw !== 'lax' && raw !== 'strict' && raw !== 'none') {
    throw new Error(`Variabel environment ${name} harus bernilai lax, strict, atau none`);
  }
  return raw;
}

export const env = {
  port: numberValue('PORT', 3001, 1),
  db: {
    server: process.env.DB_SERVER || 'localhost',
    port: numberValue('DB_PORT', 1433, 1),
    name: required('DB_NAME'),
    user: required('DB_USER'),
    password: required('DB_PASSWORD'),
    encrypt: process.env.DB_ENCRYPT === 'true',
    trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE === 'true',
  },
  jwt: {
    secret: requiredSecret('JWT_SECRET', 32),
    // TSD AC-04: masa berlaku token 24 jam (86400 detik).
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
    expiresInSeconds: 86400,
  },
  // Cookie HttpOnly untuk menyimpan token login.
  // secure wajib true di produksi (HTTPS). sameSite 'none' hanya bila frontend beda situs
  // (misalnya demo ngrok), dan 'none' mewajibkan secure=true.
  cookie: {
    name: process.env.AUTH_COOKIE_NAME || 'xpo_session',
    secure: booleanValue('COOKIE_SECURE', false),
    sameSite: sameSiteValue('COOKIE_SAME_SITE', 'lax'),
  },
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  resetTokenTtlMinutes: numberValue('RESET_TOKEN_TTL_MINUTES', 15, 1),
  mail: {
    host: process.env.MAIL_HOST || 'smtp.gmail.com',
    port: numberValue('MAIL_PORT', 587, 1),
    user: process.env.MAIL_USER ?? '',
    password: process.env.MAIL_PASS ?? '',
    from: process.env.MAIL_FROM ?? '',
  },
  garage: {
    host: process.env.GARAGE_HOST || 'localhost',
    port: numberValue('GARAGE_PORT', 9000, 1),
    useSsl: booleanValue('GARAGE_USE_SSL', false),
    region: 'garage',
    accessKey: process.env.GARAGE_ACCESS_KEY ?? process.env.MINIO_ACCESS_KEY ?? '',
    secretKey: process.env.GARAGE_SECRET_KEY ?? process.env.MINIO_SECRET_KEY ?? '',
    bucket: process.env.GARAGE_BUCKET || 'xpo-files',
    publicUrl: process.env.STORAGE_PUBLIC_URL || 'http://localhost:3001/media/public',
  },
  upload: {
    // TSD endpoint 14: gambar produk maksimal 2 MB.
    maxImageMb: numberValue('UPLOAD_MAX_IMAGE_MB', 2, 1),
    // TSD endpoint 27/32: foto cetak dan bukti bayar maksimal 20 MB.
    maxPrintFileMb: numberValue('UPLOAD_MAX_PRINT_FILE_MB', 20, 1),
    // TSD endpoint 19: gambar portofolio maksimal 10 MB.
    maxPortfolioMb: numberValue('UPLOAD_MAX_PORTFOLIO_MB', 10, 1),
  },
  // Jumlah reverse proxy di depan Express (TSD 1.1: Nginx). 0 = akses langsung (dev).
  // Diperlukan agar req.ip berisi IP klien asli untuk rate limit dan audit log.
  trustProxy: numberValue('TRUST_PROXY', 0, 0),
  rateLimit: {
    loginMax: numberValue('RATE_LIMIT_LOGIN_MAX', 10, 1),
    forgotPasswordMax: numberValue('RATE_LIMIT_FORGOT_PASSWORD_MAX', 5, 1),
    registerMax: numberValue('RATE_LIMIT_REGISTER_MAX', 10, 1),
  },
  // TSD AC-05: bcryptjs cost minimal 12.
  bcryptSaltRounds: 12,
};
