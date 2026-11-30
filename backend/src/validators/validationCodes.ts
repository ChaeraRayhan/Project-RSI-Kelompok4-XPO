import type { ZodIssue } from 'zod';

/**
 * Kode error TSD per endpoint.
 * - missing: field wajib tidak dikirim (mis. ERR-REG-01, ERR-LGN-01).
 * - invalid: format/nilai tidak valid (mis. ERR-REG-02, ERR-LGN-02).
 * - fields: kode khusus untuk field tertentu (mis. metodePengambilan → ERR-PSN-04).
 * Bila hanya satu kode yang diisi, kode itu dipakai untuk semua kasus.
 */
export interface ValidationCodes {
  missing?: string;
  invalid?: string;
  fields?: Record<string, string>;
  /** Pesan TSD per kode error, mis. { 'ERR-REG-01': 'Field wajib belum lengkap' }. */
  messages?: Record<string, string>;
}

function isMissing(issue: ZodIssue): boolean {
  return issue.code === 'invalid_type' && issue.received === 'undefined';
}

export function resolveValidationCode(
  issues: ZodIssue[],
  codes: ValidationCodes | undefined,
): string {
  if (!codes) return 'ERR-VAL-01';

  if (codes.fields) {
    for (const issue of issues) {
      const field = String(issue.path[0] ?? '');
      const code = codes.fields[field];
      if (code) return code;
    }
  }

  const missingCode = codes.missing ?? codes.invalid ?? 'ERR-VAL-01';
  const invalidCode = codes.invalid ?? codes.missing ?? 'ERR-VAL-01';
  return issues.some(isMissing) ? missingCode : invalidCode;
}

