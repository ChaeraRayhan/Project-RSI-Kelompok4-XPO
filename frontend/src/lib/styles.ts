/** Kelas dasar input form (dipakai TextField, PasswordField, dll.). */
export const INPUT_BASE_CLASS =
  'w-full rounded-lg border bg-surface-container-low text-body-md text-on-surface transition-all placeholder:text-outline focus:bg-surface-container-lowest focus:ring-2 focus:outline-none'

export const INPUT_OK_CLASS =
  'border-surface-container-high focus:border-primary-container focus:ring-primary-container/20'

export const INPUT_ERROR_CLASS = 'border-error focus:border-error focus:ring-error/20'

export function inputClass(hasError: boolean) {
  return `${INPUT_BASE_CLASS} ${hasError ? INPUT_ERROR_CLASS : INPUT_OK_CLASS}`
}
