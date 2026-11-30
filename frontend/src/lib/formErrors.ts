import type { ApiError } from './errors'

/**
 * Tempel errors[{ field, message }] dari backend (422) ke field form yang dikenal.
 * Mengembalikan objek error per field (kosong bila tidak ada yang cocok).
 */
export function fieldErrorsFrom<T extends string>(apiError: ApiError, fields: readonly T[]): Partial<Record<T, string>> {
  const result: Partial<Record<T, string>> = {}
  for (const detail of apiError.details) {
    if ((fields as readonly string[]).includes(detail.field)) result[detail.field as T] = detail.message
  }
  return result
}
