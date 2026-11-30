import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AUTH_SECONDARY_CLASS, AUTH_SUBMIT_CLASS, AuthShell, AuthSteps } from '../components/AuthShell'
import { BusyLabel, FormFeedback } from '../components/FormFeedback'
import { Icon } from '../components/Icon'
import { TextField } from '../components/TextField'
import { authApi } from '../lib/api'
import { toApiError } from '../lib/errors'
import { ROUTES } from '../lib/navigation'
import { SITE, whatsappUrl } from '../lib/site'
import { validateForgotEmail } from '../lib/validation'

/*
 * Lupa Kata Sandi (FR-021, publik). TERSAMBUNG KE BACKEND.
 *   POST /auth/forgot-password { email }
 *   200 → pesan SAMA untuk email terdaftar maupun tidak ("Jika email terdaftar, tautan reset telah dikirim"),
 *         jadi halaman ini juga tidak pernah memberi tahu apakah email terdaftar.
 *   Backend mengirim email berisi tautan FRONTEND_URL/reset-password?token=... (berlaku RESET_TOKEN_TTL_MINUTES).
 *   422 ERR-RST-01 format email, 429 ERR-RATE-01 (maks 5 permintaan / 15 menit).
 * Catatan: bila MAIL_USER/MAIL_PASS di .env backend kosong, email TIDAK dikirim; tautan dicetak di terminal backend.
 */

/** Samakan dengan RESET_TOKEN_TTL_MINUTES di .env backend (default 15). */
const RESET_LINK_TTL_MINUTES = 15
/** Jeda sebelum boleh minta tautan lagi (backend juga membatasi 5 kali / 15 menit). */
const RESEND_COOLDOWN_SECONDS = 60

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState<string | undefined>(undefined)
  const [formError, setFormError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  async function send(target: string) {
    setIsSubmitting(true)
    setFormError(null)
    try {
      await authApi.forgotPassword(target)
      setSentTo(target)
      setCooldown(RESEND_COOLDOWN_SECONDS)
    } catch (error) {
      const apiError = toApiError(error)
      const fieldMessage = apiError.details.find((detail) => detail.field === 'email')?.message
      if (fieldMessage || apiError.code === 'ERR-RST-01') {
        setSentTo(null)
        setEmailError(fieldMessage ?? apiError.message)
        document.getElementById('email')?.focus()
      } else {
        setFormError(apiError.message)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) return
    const error = validateForgotEmail(email)
    setEmailError(error)
    if (error) {
      document.getElementById('email')?.focus()
      return
    }
    void send(email.trim().toLowerCase())
  }

  return (
    <AuthShell
      badge="Pemulihan Akun"
      heading={
        <>
          Lupa Kata Sandi
          <br />
          Akun Anda?
        </>
      }
      intro="Tenang, kami bantu. Masukkan email yang terdaftar dan kami kirimkan tautan untuk membuat kata sandi baru."
      aside={
        <AuthSteps
          steps={[
            { title: 'Masukkan email terdaftar', body: 'Email yang Anda pakai saat registrasi.' },
            { title: 'Buka tautan di email', body: `Tautan hanya berlaku ${RESET_LINK_TTL_MINUTES} menit dan hanya bisa dipakai sekali.` },
            { title: 'Buat kata sandi baru', body: 'Lalu masuk kembali dengan kata sandi baru.' },
          ]}
        />
      }
      cardIcon={sentTo ? 'mark_email_read' : 'lock_reset'}
      cardTitle={sentTo ? 'Periksa Email Anda' : 'Lupa Kata Sandi'}
      cardSubtitle={sentTo ? 'Tautan atur ulang kata sandi sedang dikirim' : 'Kami kirim tautan atur ulang ke email Anda'}
    >
      {sentTo ? (
        <div className="flex flex-col gap-4" role="status" aria-live="polite">
          <div className="flex items-start gap-3 rounded-xl bg-secondary-container/30 p-4 text-body-sm text-on-surface">
            <Icon name="task_alt" className="mt-0.5 shrink-0 text-[20px] text-secondary" />
            <p>
              Jika <strong className="break-all">{sentTo}</strong> terdaftar di {SITE.name}, tautan untuk membuat kata sandi baru
              sudah dikirim ke email tersebut. Tautan berlaku {RESET_LINK_TTL_MINUTES} menit.
            </p>
          </div>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-body-sm text-on-surface-variant">
            <li>Belum masuk? Periksa folder Spam atau Promosi.</li>
            <li>Pastikan email yang diketik sudah benar.</li>
            <li>Hanya tautan terbaru yang berlaku; tautan lama otomatis tidak bisa dipakai.</li>
          </ul>
          <FormFeedback error={formError} />
          <button type="button" onClick={() => send(sentTo)} disabled={isSubmitting || cooldown > 0} className={AUTH_SECONDARY_CLASS}>
            {isSubmitting ? (
              <BusyLabel busy idle="" busyText="Mengirim…" />
            ) : (
              <>
                <Icon name="refresh" className="text-[18px]" />
                {cooldown > 0 ? `Kirim Ulang dalam ${cooldown} Detik` : 'Kirim Ulang Tautan'}
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setSentTo(null)
              setFormError(null)
            }}
            className="text-label-md text-primary-container hover:underline"
          >
            Gunakan Email Lain
          </button>
        </div>
      ) : (
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
          <FormFeedback error={formError} />
          <TextField
            id="email"
            label="Email Terdaftar"
            icon="mail"
            type="email"
            inputMode="email"
            value={email}
            onChange={(value) => {
              setEmail(value)
              setEmailError(undefined)
              setFormError(null)
            }}
            placeholder="Contoh: stivenarya@gmail.com"
            autoComplete="email"
            maxLength={100}
            required
            error={emailError}
          />
          <button type="submit" disabled={isSubmitting} aria-busy={isSubmitting} className={AUTH_SUBMIT_CLASS}>
            {isSubmitting ? (
              <BusyLabel busy idle="" busyText="Mengirim…" />
            ) : (
              <>
                <span>Kirim Tautan Atur Ulang</span>
                <Icon name="send" className="text-[18px]" />
              </>
            )}
          </button>
        </form>
      )}

      <div className="mt-6 rounded-xl border border-surface-container-high/40 bg-surface-container-low/70 p-3.5 text-center">
        <p className="text-body-md text-on-surface">
          Sudah ingat kata sandi?{' '}
          <Link to={ROUTES.login} className="ml-1 text-headline-sm text-primary-container hover:underline">
            Masuk
          </Link>
        </p>
      </div>
      <p className="mt-4 text-center text-label-sm text-on-surface-variant">
        Tidak punya akses ke email?{' '}
        <a
          href={whatsappUrl('Halo Xpress Photo Salatiga, saya tidak bisa masuk ke akun saya dan butuh bantuan.')}
          target="_blank"
          rel="noreferrer"
          className="text-primary-container hover:underline"
        >
          Hubungi kami via WhatsApp
        </a>
      </p>
    </AuthShell>
  )
}
