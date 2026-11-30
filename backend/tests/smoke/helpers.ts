import { randomBytes } from 'node:crypto';

export const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3001';

type ApiOptions = {
  token?: string;
  json?: unknown;
  form?: FormData;
};

type ApiResult = {
  status: number;
  body: unknown;
  headers: Headers;
};

export async function api(
  method: string,
  path: string,
  options: ApiOptions = {},
): Promise<ApiResult> {
  const headers = new Headers();
  if (options.token) headers.set('Authorization', `Bearer ${options.token}`);
  let body: BodyInit | undefined;
  if (options.json !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(options.json);
  } else if (options.form) {
    body = options.form;
  }

  const response = await fetch(new URL(path, BASE_URL), { method, headers, body });
  const contentType = response.headers.get('content-type') ?? '';
  let responseBody: unknown;
  if (contentType.includes('application/json')) {
    responseBody = await response.json();
  } else {
    const bytes = Buffer.from(await response.arrayBuffer());
    responseBody = bytes.length > 0 ? bytes : null;
  }
  return { status: response.status, body: responseBody, headers: response.headers };
}

const tokens = new Map<string, string>();

/**
 * Token tidak lagi dikirim di body login; ambil dari cookie HttpOnly di header Set-Cookie.
 * Test lalu mengirimnya sebagai Bearer (backend tetap menerima Bearer sebagai cadangan).
 */
export function tokenFromLogin(result: ApiResult): string | null {
  const cookieName = process.env.AUTH_COOKIE_NAME ?? 'xpo_session';
  const setCookie = result.headers
    .getSetCookie()
    .find((cookie) => cookie.startsWith(`${cookieName}=`));
  if (!setCookie) return null;
  const value = setCookie.slice(cookieName.length + 1).split(';')[0] ?? '';
  return value ? decodeURIComponent(value) : null;
}

export async function loginAs(email: string, password = 'Password123!'): Promise<string> {
  const cached = tokens.get(email);
  if (cached) return cached;
  const result = await api('POST', '/api/v1/auth/login', {
    json: { email, password },
  });
  if (result.status !== 200) {
    throw new Error(`Login ${email} gagal dengan HTTP ${result.status}`);
  }
  const token = tokenFromLogin(result);
  if (!token) throw new Error(`Login ${email} tidak memasang cookie login`);
  tokens.set(email, token);
  return token;
}

let nameCounter = 0;

// Nama wajib huruf, spasi, titik, atau apostrof (TSD endpoint #2): hindari angka dan tanda hubung.
function toLetters(value: number): string {
  let n = value;
  let out = '';
  do {
    out = String.fromCharCode(97 + (n % 26)) + out;
    n = Math.floor(n / 26);
  } while (n > 0);
  return out;
}

export function uniqueName(prefix: string): string {
  nameCounter += 1;
  const label = prefix.replace(/[^A-Za-z]+/g, ' ').trim();
  return `Uji ${label} ${toLetters(Date.now())}${toLetters(nameCounter)}`;
}

/** Nomor HP unik format 08xxxxxxxxx (10–13 digit). */
export function uniquePhone(): string {
  nameCounter += 1;
  return `08${String(Date.now()).slice(-7)}${String(nameCounter % 100).padStart(2, '0')}`;
}

export function uniqueEmail(prefix: string): string {
  return `${prefix.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}-${randomBytes(3).toString('hex')}@example.test`;
}

export function pngBytes(): Buffer {
  return Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l3sAAAAASUVORK5CYII=',
    'base64',
  );
}

export function fakeJpg(): Buffer {
  return Buffer.from('not an image');
}

export function bigBuffer(mb: number): Buffer {
  return Buffer.alloc(Math.ceil(mb * 1024 * 1024), 0x61);
}

export function jsonBody(result: ApiResult): Record<string, unknown> {
  return result.body as Record<string, unknown>;
}

export function dataOf<T>(result: ApiResult): T {
  return (jsonBody(result).data as T);
}

export async function cleanupAccount(userId: number | undefined): Promise<void> {
  if (userId === undefined) return;
  const superAdminToken = await loginAs('superadmin@gmail.com');
  const deleted = await api('DELETE', `/api/v1/admin/users/${userId}`, {
    token: superAdminToken,
    json: { alasanStatus: 'Cleanup otomatis smoke test' },
  });
  if (deleted.status !== 200 && deleted.status !== 404) {
    throw new Error(`Cleanup akun TEST-${userId} gagal: HTTP ${deleted.status}`);
  }
}
