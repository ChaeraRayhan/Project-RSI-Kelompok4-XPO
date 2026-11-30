import { useState } from 'react'
import type { FormEvent } from 'react'
import { BusyLabel, FormFeedback } from './FormFeedback'
import { PasswordField } from './PasswordField'
import { profileApi } from '../lib/api'
import { toApiError } from '../lib/errors'
import { fieldErrorsFrom } from '../lib/formErrors'
import {
  EMPTY_PASSWORD_FORM,
  PASSWORD_FIELD_ORDER,
  PASSWORD_MAX,
  PASSWORD_MIN,
  firstErrorField,
  toPasswordPayload,
  validatePasswordForm,
} from '../lib/validation'
import type { PasswordErrors, PasswordField as PasswordFieldName, PasswordFormValues } from '../lib/validation'

const CARD = 'rounded-xl border border-outline-variant/50 bg-surface-container-lowest p-5 sm:p-[26px]'

/*
 * Ubah Kata Sandi → PUT /profile/password { passwordLama, passwordBaru, konfirmasiPassword }.
 *   200 → sukses, sesi tetap aktif (tidak perlu login ulang), form dikosongkan.
 *   422 ERR-PRF-05 → kata sandi lama salah (ditampilkan di field "Kata Sandi Saat Ini").
 */
export function ProfilePasswordPanel() {
  const [values, setValues] = useState<PasswordFormValues>(EMPTY_PASSWORD_FORM)
  const [errors, setErrors] = useState<PasswordErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  function updateField(field: PasswordFieldName, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setFormError(null)
    setSuccess(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving) return
    const nextErrors = validatePasswordForm(values)
    setErrors(nextErrors)
    const firstField = firstErrorField(PASSWORD_FIELD_ORDER, nextErrors)
    if (firstField) {
      document.getElementById(`sandi-${firstField}`)?.focus()
      return
    }
    setIsSaving(true)
    try {
      await profileApi.changePassword(toPasswordPayload(values))
      setValues(EMPTY_PASSWORD_FORM)
      setSuccess('Kata sandi berhasil diperbarui. Gunakan kata sandi baru saat masuk berikutnya.')
    } catch (error) {
      const apiError = toApiError(error)
      const fieldErrors = fieldErrorsFrom(apiError, PASSWORD_FIELD_ORDER)
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors)
      } else if (apiError.code === 'ERR-PRF-05') {
        setErrors({ passwordLama: 'Kata sandi saat ini salah.' })
        document.getElementById('sandi-passwordLama')?.focus()
      } else {
        setFormError(apiError.message)
      }
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section id="keamanan-akun" aria-labelledby="sandi-heading" className={`${CARD} scroll-mt-24`}>
      <h2 id="sandi-heading" className="mb-5 text-headline-sm text-on-surface">
        Ubah Kata Sandi
      </h2>
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid gap-4 md:grid-cols-3">
          <PasswordField
            id="sandi-passwordLama"
            label="Kata Sandi Saat Ini"
            value={values.passwordLama}
            onChange={(value) => updateField('passwordLama', value)}
            autoComplete="current-password"
            maxLength={PASSWORD_MAX}
            error={errors.passwordLama}
          />
          <PasswordField
            id="sandi-passwordBaru"
            label="Kata Sandi Baru"
            icon="key"
            value={values.passwordBaru}
            onChange={(value) => updateField('passwordBaru', value)}
            autoComplete="new-password"
            maxLength={PASSWORD_MAX}
            error={errors.passwordBaru}
          />
          <PasswordField
            id="sandi-konfirmasiPassword"
            label="Ulangi Kata Sandi Baru"
            icon="key"
            value={values.konfirmasiPassword}
            onChange={(value) => updateField('konfirmasiPassword', value)}
            autoComplete="new-password"
            maxLength={PASSWORD_MAX}
            error={errors.konfirmasiPassword}
          />
        </div>
        <FormFeedback success={success} error={formError} />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-body-sm text-on-surface-variant">
            Minimal {PASSWORD_MIN} karakter dan mengandung huruf serta angka. Anda tetap masuk setelah kata sandi
            diubah.
          </p>
          <button
            type="submit"
            disabled={isSaving}
            aria-busy={isSaving}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-surface-container-high px-6 text-label-lg text-on-surface transition-colors hover:border-primary hover:text-primary disabled:opacity-60"
          >
            <BusyLabel busy={isSaving} idle="Perbarui Kata Sandi" />
          </button>
        </div>
      </form>
    </section>
  )
}
