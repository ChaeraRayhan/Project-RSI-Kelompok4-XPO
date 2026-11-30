import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AUTH_SECONDARY_CLASS, AUTH_SUBMIT_CLASS, AuthShell } from '../components/AuthShell'
import { BusyLabel, FormFeedback } from '../components/FormFeedback'
import { Icon } from '../components/Icon'
import { PasswordField } from '../components/PasswordField'
import { authApi } from '../lib/api'
import { toApiError } from '../lib/errors'
import { ROUTES } from '../lib/navigation'
import {
  EMPTY_RESET_PASSWORD_FORM,
  PASSWORD_MAX,
  RESET_PASSWORD_FIELD_ORDER,
  firstErrorField,
  isResetTokenFormat,
  passwordChecks,
  toResetPasswordPayload,
  validateResetPasswordForm,
} from '../lib/validation'
import type { ResetPasswordErrors, ResetPasswordField, ResetPasswordFormValues } from '../lib/validation'

/*
 * Atur Ulang Kata Sandi (FR-021, publik). Dibuka dari tautan email: /reset-password?token=<64 hex>.
 * TERSAMBUNG KE BACKEND.
 *   POST /auth/reset-password { token, password, confirmPassword }
 *   200 "Password berhasil diubah" → tampilan sukses + tombol Masuk.
 *   422 ERR-RST-02 token salah / sudah dipakai / kedaluwarsa / akun diblokir → tampilan "Tautan Tidak Berlaku".
 *   422 ERR-RST-03 / errors[{ field }] → pesan di kolom kata sandi.
 * Token diambil sekali dari URL lalu dihapus dari bilah alamat supaya tidak tersimpan di riwayat browser.
 */

type Stage = 'form' | 'invalid' | 'done'

export function ResetPasswordPage() {
  const location = useLocation()
  const navigate = useNavigate()
  // Token dibaca sekali saat halaman dibuka (URL dibersihkan sesudahnya).
  const [token] = useState(() => new URLSearchParams(location.search).get('token'))
  const [stage, setStage] = useState<Stage>(() => (isResetTokenFormat(token) ? 'form' : 'invalid'))
  const [values, setValues] = useState<ResetPasswordFormValues>(EMPTY_RESET_PASSWORD_FORM)
  const [errors, setErrors] = useState<ResetPasswordErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const checks = useMemo(() => passwordChecks(values.password), [values.password])

  useEffect(() => {
    if (location.search) navigate(ROUTES.resetPassword, { replace: true })
    // Hanya sekali saat halaman dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function updateField(field: ResetPasswordField, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setFormError(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting || !isResetTokenFormat(token)) return
    const nextErrors = validateResetPasswordForm(values)
    setErrors(nextErrors)
    const first = firstErrorField(RESET_PASSWORD_FIELD_ORDER, nextErrors)
    if (first) {
      document.getElementById(first)?.focus()
      return
    }

    setIsSubmitting(true)
    setFormError(null)
    try {
      await authApi.resetPassword(toResetPasswordPayload(token, values))
      setValues(EMPTY_RESET_PASSWORD_FORM)
      setStage('done')
    } catch (error) {
      const apiError = toApiError(error)
      const fieldErrors: ResetPasswordErrors = {}
      for (const detail of apiError.details) {
        if (detail.field === 'password' || detail.field === 'confirmPassword') fieldErrors[detail.field] = detail.message
      }
      if (apiError.code === 'ERR-RST-02' || apiError.details.some((detail) => detail.field === 'token')) {
        setStage('invalid')
      } else if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors)
      } else if (apiError.code === 'ERR-RST-03') {
        setErrors({ password: apiError.message })
      } else {
        setFormError(apiError.message)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const card =
    stage === 'done'
      ? { icon: 'verified_user', title: 'Kata Sandi Diperbarui', subtitle: 'Silakan masuk dengan kata sandi baru' }
      : stage === 'invalid'
        ? { icon: 'link_off', title: 'Tautan Tidak Berlaku', subtitle: 'Minta tautan atur ulang yang baru' }
        : { icon: 'lock_reset', title: 'Buat Kata Sandi Baru', subtitle: 'Minimal 8 karakter, berisi huruf dan angka' }

  return (
    <AuthShell
      badge="Pemulihan Akun"
      heading={
        <>
          Atur Ulang
          <br />
          Kata Sandi
        </>
      }
      intro="Buat kata sandi baru untuk akun Xpress Photo Salatiga Anda. Setelah berhasil, tautan ini tidak bisa dipakai lagi."
      cardIcon={card.icon}
      cardTitle={card.title}
      cardSubtitle={card.subtitle}
    >
      {stage === 'done' && (
        <div className="flex flex-col gap-4" role="status" aria-live="polite">
          <div className="flex items-start gap-3 rounded-xl bg-secondary-container/30 p-4 text-body-sm text-on-surface">
            <Icon name="task_alt" className="mt-0.5 shrink-0 text-[20px] text-secondary" />
            <p>Kata sandi berhasil diubah. Masuk kembali memakai email Anda dan kata sandi yang baru.</p>
          </div>
          <Link to={ROUTES.login} className={AUTH_SUBMIT_CLASS}>
            <span>Masuk ke Akun</span>
            <Icon name="arrow_forward" className="text-[18px]" />
          </Link>
        </div>
      )}

      {stage === 'invalid' && (
        <div className="flex flex-col gap-4" role="alert">
          <div className="flex items-start gap-3 rounded-xl bg-error-container/40 p-4 text-body-sm text-error">
            <Icon name="error" className="mt-0.5 shrink-0 text-[20px]" />
            <p>
              Tautan atur ulang tidak valid, sudah pernah dipakai, atau sudah kedaluwarsa. Minta tautan baru lalu buka tautan
              terbaru dari email Anda.
            </p>
          </div>
          <Link to={ROUTES.forgotPassword} className={AUTH_SUBMIT_CLASS}>
            <Icon name="send" className="text-[18px]" />
            <span>Minta Tautan Baru</span>
          </Link>
          <Link to={ROUTES.login} className={AUTH_SECONDARY_CLASS}>
            Kembali ke Login
          </Link>
        </div>
      )}

      {stage === 'form' && (
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
          <FormFeedback error={formError} />
          <PasswordField
            id="password"
            label="Kata Sandi Baru"
            icon="key"
            required
            value={values.password}
            onChange={(value) => updateField('password', value)}
            placeholder="Min. 8 karakter, huruf & angka"
            autoComplete="new-password"
            maxLength={PASSWORD_MAX}
            error={errors.password}
          />
          <ul className="-mt-2 flex flex-wrap gap-x-3 gap-y-1" aria-label="Syarat kata sandi">
            {checks.map((check) => (
              <li
                key={check.label}
                className={`flex items-center gap-1 text-body-sm ${check.valid ? 'text-primary-container' : 'text-outline'}`}
              >
                <Icon name={check.valid ? 'check_circle' : 'radio_button_unchecked'} className="text-[14px]" />
                <span>{check.label}</span>
                <span className="sr-only">{check.valid ? '(terpenuhi)' : '(belum)'}</span>
              </li>
            ))}
          </ul>
          <PasswordField
            id="confirmPassword"
            label="Konfirmasi Kata Sandi Baru"
            icon="lock_reset"
            required
            value={values.confirmPassword}
            onChange={(value) => updateField('confirmPassword', value)}
            placeholder="Ulangi kata sandi baru"
            autoComplete="new-password"
            maxLength={PASSWORD_MAX}
            error={errors.confirmPassword}
          />
          <button type="submit" disabled={isSubmitting} aria-busy={isSubmitting} className={AUTH_SUBMIT_CLASS}>
            {isSubmitting ? <BusyLabel busy idle="" busyText="Menyimpan…" /> : <span>Simpan Kata Sandi Baru</span>}
          </button>
          <Link to={ROUTES.login} className="text-center text-label-md text-on-surface-variant hover:text-primary">
            Batal, Kembali ke Login
          </Link>
        </form>
      )}
    </AuthShell>
  )
}
