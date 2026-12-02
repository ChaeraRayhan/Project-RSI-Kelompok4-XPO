import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { PasswordField } from '../components/PasswordField'
import { TextField } from '../components/TextField'
import { useAuth } from '../context/AuthContext'
import { toApiError } from '../lib/errors'
import { ROUTES, getSafeRedirect, homeFor, pageLabelOf } from '../lib/navigation'
import { whatsappUrl } from '../lib/site'
import {
  EMPTY_LOGIN_FORM,
  LOGIN_FIELD_ORDER,
  PASSWORD_MAX,
  firstErrorField,
  toLoginPayload,
  validateLoginForm,
} from '../lib/validation'
import type { LoginErrors, LoginField, LoginFormValues } from '../lib/validation'

/*
 * Login (publik, semua role). TERSAMBUNG KE BACKEND.
 *
 *   POST /api/v1/auth/login  body: toLoginPayload(values) → { email, password }
 *   200 → backend memasang cookie HttpOnly (xpo_session); data = { expires_in, user }
 *         AuthContext menyimpan user, lalu halaman ini pindah ke:
 *         ?redirect=... (mis. /katalog) bila ada, selain itu homeFor(role) (sementara Beranda).
 *   401 ERR-LGN-03 → pesan umum backend (email/sandi salah) + tautan "Lupa kata sandi?".
 *   403 ERR-LGN-04 → backend hanya mengirim kode ini bila email & sandi BENAR tetapi akun diblokir,
 *         jadi frontend menampilkan "Akun Anda telah diblokir, silakan hubungi admin" + tombol WhatsApp
 *         (permintaan Naila 26 Nov; pesan backend tetap generik).
 *   ?alasan=diblokir → datang dari keluar paksa karena akun diblokir saat sedang masuk (AuthContext).
 *   422 → errors[{ field, message }] ditempel ke field email / password.
 *   429 ERR-RATE-01 → terlalu banyak percobaan (backend: RATE_LIMIT_LOGIN_MAX per 15 menit, default 10).
 *         Tombol Masuk dikunci sebentar + tautan atur ulang kata sandi.
 *   Gagal login → tautan "Lupa kata sandi?" ikut tampil di kotak error.
 *   Jaringan putus / backend mati → pesan "Tidak dapat terhubung ke server".
 */

/** Tombol Masuk dikunci sebentar setelah 429 supaya tidak terus menambah percobaan. */
const LOGIN_LOCK_SECONDS = 60

export function LoginPage() {
  const location = useLocation()
  const { user, login } = useAuth()
  const [values, setValues] = useState<LoginFormValues>(EMPTY_LOGIN_FORM)
  const [errors, setErrors] = useState<LoginErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorCode, setErrorCode] = useState<string | null>(null)
  /** Detik tersisa sebelum tombol Masuk bisa dipakai lagi setelah 429. */
  const [lockSeconds, setLockSeconds] = useState(0)

  useEffect(() => {
    if (lockSeconds <= 0) {
      // Pembekuan selesai: pesan dihapus supaya pengguna bisa langsung mencoba lagi.
      if (errorCode === 'ERR-LGN-05') {
        setFormError(null)
        setErrorCode(null)
      }
      return
    }
    const timer = window.setTimeout(() => setLockSeconds((value) => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [lockSeconds, errorCode])

  // Datang dari halaman yang butuh login, mis. /login?redirect=%2Fpemesanan
  const redirectTo = getSafeRedirect(location.search)
  const blockedFromSession = new URLSearchParams(location.search).get('alasan') === 'diblokir'
  const isBlocked = errorCode === 'ERR-LGN-04' || (blockedFromSession && errorCode === null)
  const redirectLabel = redirectTo ? pageLabelOf(redirectTo) : undefined

  function updateField(field: LoginField, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    setFormError(null)
    setErrors((current) => {
      if (current[field] === undefined) return current
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lockSeconds > 0) return
    if (isSubmitting) return
    setFormError(null)
    const nextErrors = validateLoginForm(values)
    setErrors(nextErrors)

    const firstError = firstErrorField(LOGIN_FIELD_ORDER, nextErrors)
    if (firstError) {
      document.getElementById(firstError)?.focus()
      return
    }

    setIsSubmitting(true)
    try {
      // Berhasil → user di AuthContext terisi, lalu <Navigate> di bawah memindahkan halaman.
      await login(toLoginPayload(values))
    } catch (error) {
      const apiError = toApiError(error)
      const fieldErrors: LoginErrors = {}
      for (const detail of apiError.details) {
        if (detail.field === 'email' || detail.field === 'password') fieldErrors[detail.field] = detail.message
      }
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors)
        const firstField = firstErrorField(LOGIN_FIELD_ORDER, fieldErrors)
        if (firstField) document.getElementById(firstField)?.focus()
      } else if (apiError.code === 'ERR-LGN-05') {
        // 3x sandi salah: akun dibekukan; sisa waktu dari backend (detail "sisa_detik").
        const sisa = Number(apiError.details.find((detail) => detail.field === 'sisa_detik')?.message)
        setFormError(apiError.message)
        setLockSeconds(Number.isFinite(sisa) && sisa > 0 ? sisa : 5 * 60)
      } else if (apiError.code === 'ERR-RATE-01') {
        setFormError('Terlalu banyak percobaan masuk. Demi keamanan akun, tunggu sekitar 15 menit lalu coba lagi.')
        setLockSeconds(LOGIN_LOCK_SECONDS)
      } else {
        setFormError(apiError.message)
      }
      setErrorCode(apiError.code)
      setIsSubmitting(false)
    }
  }

  // Sudah login (baru saja berhasil, atau membuka /login padahal sesi masih aktif).
  if (user) return <Navigate to={redirectTo ?? homeFor(user.role)} replace />

  return (
    <section className="relative w-full overflow-hidden py-10 lg:py-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 -left-20 h-96 w-96 rounded-full bg-primary-container/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-0 h-80 w-80 rounded-full bg-secondary-container/30 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-margin-mobile sm:px-margin">
        <div className="grid grid-cols-1 items-center gap-space-xl lg:grid-cols-2 lg:gap-gutter">
          {/* Kolom kiri: sambutan */}
          <div className="flex flex-col items-start justify-center py-4 lg:pr-8">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-outline-variant/40 bg-surface-container-high px-3.5 py-1.5 shadow-sm">
              <Icon name="stars" className="text-[18px] text-primary" />
              <span className="text-label-sm font-bold tracking-wider text-primary uppercase">
                Selamat Datang Kembali
              </span>
            </div>
            <h1 className="mb-6 text-[34px] leading-[1.15] font-extrabold tracking-tight text-on-surface sm:text-[42px] lg:text-[46px]">
              Masuk ke Akun
              <br />
              Pelanggan
            </h1>
            <p className="max-w-xl text-[15px] leading-relaxed text-on-surface-variant sm:text-body-lg">
              Akses kembali riwayat pesanan Anda, pantau status pengerjaan cetak foto dan bingkai
              langsung dari studio Xpress Photo Salatiga, serta nikmati kemudahan pemesanan cepat
              untuk kebutuhan fotografi Anda.
            </p>
          </div>

          {/* Kolom kanan: kartu login */}
          <div className="mx-auto w-full max-w-xl lg:max-w-none">
            <div className="relative rounded-2xl border border-surface-container-high/50 bg-surface-container-lowest p-6 shadow-xl sm:p-8">
              <div className="mb-6 flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary shadow-md">
                  <Icon name="lock_person" className="text-[26px]" />
                </div>
                <div>
                  <h2 className="text-headline-lg-mobile leading-tight text-on-surface sm:text-headline-lg">
                    Login Pengguna
                  </h2>
                  <p className="text-body-sm text-on-surface-variant">
                    Masukkan email dan kata sandi akun Anda
                  </p>
                </div>
              </div>

              {redirectLabel && (
                <div className="mb-4 flex items-start gap-2 rounded-lg border border-outline-variant/40 bg-surface-container-low p-3 text-body-sm text-on-surface-variant">
                  <Icon name="info" className="mt-0.5 text-[18px] text-primary-container" />
                  <span>
                    Silakan masuk terlebih dahulu untuk membuka halaman{' '}
                    <strong className="text-on-surface">{redirectLabel}</strong>.
                  </span>
                </div>
              )}

              {/* Akun diblokir (403 ERR-LGN-04 atau keluar paksa): pesan khusus + WhatsApp admin. */}
              {isBlocked && (
                <div role="alert" className="mb-4 flex flex-col gap-3 rounded-lg border border-error/30 bg-error-container/40 p-4 text-error">
                  <div className="flex items-start gap-2">
                    <Icon name="block" className="mt-0.5 shrink-0 text-[20px]" />
                    <div className="flex flex-col gap-0.5">
                      <span className="text-label-lg font-semibold">Akun Anda telah diblokir, silakan hubungi admin.</span>
                      <span className="text-body-sm text-on-surface-variant">
                        Anda tidak dapat masuk sampai akun diaktifkan kembali oleh admin Xpress Photo Salatiga.
                      </span>
                    </div>
                  </div>
                  <a
                    href={whatsappUrl(
                      `Halo admin Xpress Photo Salatiga, akun saya${values.email.trim() ? ` (${values.email.trim()})` : ''} diblokir. Mohon bantuannya untuk mengaktifkan kembali.`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 items-center justify-center gap-2 self-start rounded-xl bg-whatsapp px-5 text-label-lg font-semibold text-white shadow-sm transition-colors hover:bg-whatsapp-dark"
                  >
                    <Icon name="chat" className="text-[20px]" />
                    Hubungi Admin via WhatsApp
                  </a>
                </div>
              )}

              {/* Pesan gagal login dari backend (401/429) atau jaringan. */}
              {formError && !isBlocked && (
                <div
                  role="alert"
                  className="mb-4 flex items-start gap-2 rounded-lg border border-error/30 bg-error-container/40 p-3 text-body-sm text-error"
                >
                  <Icon name="error" className="mt-0.5 shrink-0 text-[18px]" />
                  <span>
                    {formError}
                    {(errorCode === 'ERR-LGN-03' || errorCode === 'ERR-LGN-05' || errorCode === 'ERR-RATE-01') && (
                      <>
                        {' '}
                        <Link to={ROUTES.forgotPassword} className="font-semibold underline">
                          {errorCode === 'ERR-RATE-01' ? 'Atur ulang kata sandi' : 'Lupa kata sandi?'}
                        </Link>
                      </>
                    )}
                  </span>
                </div>
              )}

              <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
                <TextField
                  id="email"
                  label="Email"
                  icon="mail"
                  type="email"
                  inputMode="email"
                  value={values.email}
                  onChange={(value) => updateField('email', value)}
                  placeholder="Contoh: stivenarya@gmail.com"
                  autoComplete="email"
                  maxLength={100}
                  error={errors.email}
                />

                <PasswordField
                  id="password"
                  label="Kata Sandi"
                  icon="key"
                  value={values.password}
                  onChange={(value) => updateField('password', value)}
                  placeholder="Masukkan kata sandi akun"
                  autoComplete="current-password"
                  maxLength={PASSWORD_MAX}
                  error={errors.password}
                  hint={
                    <Link
                      to={ROUTES.forgotPassword}
                      className="text-label-md text-primary-container hover:underline"
                    >
                      Lupa Kata Sandi?
                    </Link>
                  }
                />

                <button
                  type="submit"
                  disabled={isSubmitting || lockSeconds > 0}
                  aria-busy={isSubmitting}
                  className="mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary-container text-label-lg font-semibold text-on-primary shadow-md transition-all hover:bg-primary active:scale-[0.99] disabled:cursor-wait disabled:opacity-70"
                >
                  {isSubmitting ? (
                    <>
                      <Icon name="progress_activity" className="animate-spin text-[18px]" />
                      <span>Memproses…</span>
                    </>
                  ) : lockSeconds > 0 ? (
                    <>
                      <Icon name="timer" className="text-[18px]" />
                      <span>
                        Coba Lagi dalam {Math.floor(lockSeconds / 60)}:{String(lockSeconds % 60).padStart(2, '0')}
                      </span>
                    </>
                  ) : (
                    <>
                      <span>Masuk ke Akun</span>
                      <Icon name="arrow_forward" className="text-[18px]" />
                    </>
                  )}
                </button>
              </form>

              <div className="mt-6 rounded-xl border border-surface-container-high/40 bg-surface-container-low/70 p-3.5 text-center">
                <p className="text-body-md text-on-surface">
                  Belum memiliki akun?{' '}
                  <Link
                    to={ROUTES.register}
                    className="ml-1 text-headline-sm text-primary-container hover:underline"
                  >
                    Daftar Sekarang
                  </Link>
                </p>
              </div>

              <div className="mt-4 flex items-center justify-center gap-2 text-center text-label-sm text-on-surface-variant">
                <Icon name="verified_user" className="text-[16px] text-primary" />
                <span>Kata sandi Anda disimpan terenkripsi dan tidak pernah ditampilkan.</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
