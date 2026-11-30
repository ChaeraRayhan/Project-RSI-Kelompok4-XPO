import { useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { PasswordField } from '../components/PasswordField'
import { TextField } from '../components/TextField'
import { authApi } from '../lib/api'
import { toApiError } from '../lib/errors'
import { fieldErrorsFrom } from '../lib/formErrors'
import { useAuth } from '../context/AuthContext'
import { ROUTES, homeFor } from '../lib/navigation'
import { SITE } from '../lib/site'
import {
  EMPTY_REGISTER_FORM,
  PASSWORD_MAX,
  REGISTER_FIELD_ORDER,
  firstErrorField,
  passwordChecks,
  passwordStrength,
  toRegisterPayload,
  validateRegisterForm,
} from '../lib/validation'
import type { RegisterErrors, RegisterField, RegisterFormValues } from '../lib/validation'

/*
 * Registrasi customer (publik). TERSAMBUNG KE BACKEND.
 *
 *   POST /api/v1/auth/register  body: toRegisterPayload(values)
 *     → { nama, email, noHp, alamat, password }  (konfirmasi password & centang persetujuan TIDAK dikirim)
 *   201 → tampilkan sukses + tombol "Masuk ke Akun". Backend tidak memasang sesi saat registrasi,
 *         jadi tombol itu memanggil POST /auth/login dengan email & sandi yang baru diisi (disimpan di memori
 *         halaman saja, tidak di storage) → pengguna langsung masuk tanpa mengetik ulang.
 *   409 ERR-REG-03 → "Email atau nomor HP sudah terdaftar"
 *   422 ERR-REG-01/02 → errors[{ field, message }] dipasang ke field yang sama
 *   429 ERR-RATE-01 → terlalu banyak percobaan
 */

type SubmitStatus = 'idle' | 'submitting' | 'success' | 'signing-in'

const STRENGTH_LEVELS = [
  { label: 'Belum terisi', textClass: 'text-outline', barClass: '' },
  { label: 'Lemah (tambahkan huruf besar & angka)', textClass: 'text-error', barClass: 'bg-error' },
  { label: 'Cukup', textClass: 'text-secondary', barClass: 'bg-secondary-container' },
  { label: 'Kuat', textClass: 'text-secondary', barClass: 'bg-secondary' },
  { label: 'Sangat Aman & Terlindungi', textClass: 'text-primary-container', barClass: 'bg-primary-container' },
]

export function RegisterPage() {
  const [values, setValues] = useState<RegisterFormValues>(EMPTY_REGISTER_FORM)
  const [errors, setErrors] = useState<RegisterErrors>({})
  const [status, setStatus] = useState<SubmitStatus>('idle')
  const [formError, setFormError] = useState<string | null>(null)
  const [isDuplicate, setIsDuplicate] = useState(false)
  const [signInError, setSignInError] = useState<string | null>(null)
  /** Email & sandi akun yang baru dibuat, hanya di memori, untuk tombol "Masuk ke Akun". */
  const credentials = useRef<{ email: string; password: string } | null>(null)
  const { login } = useAuth()
  const navigate = useNavigate()

  const strength = passwordStrength(values.password)
  // Isian non-kosong selalu minimal "Lemah".
  const strengthLevel = STRENGTH_LEVELS[values.password ? Math.max(strength, 1) : 0]
  const checks = useMemo(() => passwordChecks(values.password), [values.password])

  function updateField<K extends RegisterField>(field: K, value: RegisterFormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }))
    setFormError(null)
    // Error field yang sedang diperbaiki langsung dihapus.
    setErrors((current) => {
      if (current[field] === undefined) return current
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (status === 'submitting') return
    setFormError(null)
    const nextErrors = validateRegisterForm(values)
    setErrors(nextErrors)

    const firstError = firstErrorField(REGISTER_FIELD_ORDER, nextErrors)
    if (firstError) {
      document.getElementById(firstError)?.focus()
      return
    }

    setStatus('submitting')
    try {
      const payload = toRegisterPayload(values)
      await authApi.register(payload)
      credentials.current = { email: payload.email, password: payload.password }
      setValues(EMPTY_REGISTER_FORM)
      setStatus('success')
      // Form panjang sudah digulir ke bawah; kembali ke atas supaya kotak "Pendaftaran Berhasil" terlihat utuh.
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (error) {
      const apiError = toApiError(error)
      setIsDuplicate(apiError.code === 'ERR-REG-03')
      const fieldErrors = fieldErrorsFrom(apiError, REGISTER_FIELD_ORDER)
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors)
        const firstField = firstErrorField(REGISTER_FIELD_ORDER, fieldErrors)
        if (firstField) document.getElementById(firstField)?.focus()
      } else {
        // 409 ERR-REG-03 "Email atau nomor HP sudah terdaftar", 429, jaringan, dll.
        setFormError(
          apiError.code === 'ERR-RATE-01'
            ? 'Terlalu banyak percobaan pendaftaran. Tunggu beberapa saat lalu coba lagi.'
            : apiError.message,
        )
      }
      setStatus('idle')
    }
  }

  const isSubmitting = status === 'submitting'
  const isDone = status === 'success' || status === 'signing-in'

  async function handleSignIn() {
    if (!credentials.current || status === 'signing-in') return
    setStatus('signing-in')
    setSignInError(null)
    try {
      const account = await login(credentials.current)
      credentials.current = null
      navigate(homeFor(account.role), { replace: true })
    } catch (error) {
      const apiError = toApiError(error)
      setSignInError(
        apiError.code === 'ERR-RATE-01'
          ? 'Terlalu banyak percobaan masuk. Tunggu beberapa menit lalu masuk lewat halaman Masuk.'
          : `${apiError.message} Silakan masuk lewat halaman Masuk.`,
      )
      setStatus('success')
    }
  }

  return (
    <section className="relative w-full overflow-x-clip py-10 lg:py-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 -left-20 h-96 w-96 rounded-full bg-primary-container/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-0 h-80 w-80 rounded-full bg-secondary-container/30 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-margin-mobile sm:px-margin">
        {/*
          Dua kolom. Di layar lebar kolom kiri setinggi kartu form (grid stretch), dan ISI-nya ("Buat Akun Pelanggan Baru")
          STICKY: top = tengah area layar di bawah navbar (50dvh + 40 px) dikurangi setengah tinggi isi (~170 px) = 50dvh − 130px, jadi
          selalu diam di tengah layar saat form di kanan digulir naik-turun (permintaan Naila 27 Nov). Minimal 5rem (di bawah
          navbar). Section memakai overflow-x-clip, bukan overflow-hidden, karena overflow-hidden mematikan sticky.
        */}
        <div className="grid grid-cols-1 items-center gap-space-xl lg:grid-cols-2 lg:items-stretch lg:gap-gutter">
          <div className="lg:pr-8">
          <div className="flex flex-col items-start justify-center py-4 lg:sticky lg:top-[max(5rem,calc(50dvh_-_130px))]">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-outline-variant/40 bg-surface-container-high px-3.5 py-1.5 shadow-sm">
              <Icon name="stars" className="text-[18px] text-primary" />
              <span className="text-label-sm font-bold tracking-wider text-primary uppercase">
                Bergabung Bersama Xpress Photo
              </span>
            </div>
            <h1 className="mb-6 text-[34px] leading-[1.15] font-extrabold tracking-tight text-on-surface sm:text-[42px] lg:text-[46px]">
              Buat Akun
              <br />
              Pelanggan Baru
            </h1>
            <p className="max-w-xl text-[15px] leading-relaxed text-on-surface-variant sm:text-body-lg">
              Nikmati kemudahan pesan cetak foto berkualitas laboratorium, pantau status pesanan
              langsung dari studio, simpan riwayat pesanan Anda, dan pilih ambil di studio atau kirim
              ke alamat Anda di Salatiga dan sekitarnya.
            </p>
          </div>
          </div>

          {/* Kolom kanan: kartu registrasi */}
          <div className="mx-auto w-full max-w-xl lg:max-w-none">
            <div className="relative rounded-2xl border border-surface-container-high/50 bg-surface-container-lowest p-6 shadow-xl sm:p-8">
              <div className="mb-6 flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary shadow-md">
                  <Icon name="person_add" className="text-[26px]" />
                </div>
                <div>
                  <h2 className="text-headline-lg-mobile leading-tight text-on-surface sm:text-headline-lg">
                    Registrasi Pengguna
                  </h2>
                  <p className="text-body-sm text-on-surface-variant">
                    Lengkapi data diri Anda untuk membuat akun
                  </p>
                </div>
              </div>

              {isDone ? (
                <div
                  role="status"
                  className="flex flex-col gap-3 rounded-lg border border-outline-variant bg-surface-container-high p-4 text-on-surface"
                >
                  <div className="flex items-start gap-2">
                    <Icon name="task_alt" className="mt-0.5 text-[20px] text-primary-container" />
                    <div className="flex flex-col">
                      <span className="text-headline-sm text-primary-container">Pendaftaran Berhasil!</span>
                      <span className="text-body-sm text-on-surface-variant">
                        Akun Anda sudah dibuat. Klik tombol di bawah untuk langsung masuk dan mulai memesan.
                      </span>
                    </div>
                  </div>
                  {signInError && (
                    <p role="alert" className="flex items-start gap-2 text-body-sm text-error">
                      <Icon name="error" className="mt-0.5 shrink-0 text-[18px]" />
                      <span>
                        {signInError}{' '}
                        <Link to={ROUTES.login} className="font-semibold underline">
                          Buka halaman Masuk
                        </Link>
                      </span>
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={handleSignIn}
                    disabled={status === 'signing-in'}
                    aria-busy={status === 'signing-in'}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary-container text-label-lg font-semibold text-on-primary shadow-md transition-all hover:bg-primary disabled:cursor-wait disabled:opacity-80"
                  >
                    <span>{status === 'signing-in' ? 'Masuk ke akun…' : 'Masuk ke Akun'}</span>
                    <Icon
                      name={status === 'signing-in' ? 'progress_activity' : 'arrow_forward'}
                      className={`text-[18px] ${status === 'signing-in' ? 'animate-spin' : ''}`}
                    />
                  </button>
                </div>
              ) : (
                <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
                  {formError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-error/30 bg-error-container/40 p-3 text-body-sm text-error"
                    >
                      <Icon name="error" className="mt-0.5 shrink-0 text-[18px]" />
                      <span>
                        {formError}
                        {isDuplicate && (
                          <>
                            {' '}Gunakan email dan nomor HP lain, atau{' '}
                            <Link to={ROUTES.login} className="font-semibold underline">
                              masuk dengan akun tersebut
                            </Link>{' '}
                            (
                            <Link to={ROUTES.forgotPassword} className="font-semibold underline">
                              lupa kata sandi?
                            </Link>
                            ).
                          </>
                        )}
                      </span>
                    </div>
                  )}
                  <TextField
                    id="nama"
                    label="Nama Lengkap"
                    hint="Sesuai KTP / Pengenal"
                    icon="person"
                    required
                    value={values.nama}
                    onChange={(value) => updateField('nama', value)}
                    placeholder="Contoh: Stiven Arya Duta Wicaksono"
                    autoComplete="name"
                    maxLength={100}
                    error={errors.nama}
                  />

                  <TextField
                    id="email"
                    label="Email"
                    icon="mail"
                    type="email"
                    inputMode="email"
                    required
                    value={values.email}
                    onChange={(value) => updateField('email', value)}
                    placeholder="Contoh: stivenarya@gmail.com"
                    autoComplete="email"
                    maxLength={100}
                    error={errors.email}
                  />

                  <TextField
                    id="noHp"
                    label="Nomor WhatsApp / HP"
                    hint="Untuk dihubungi soal pesanan"
                    icon="chat"
                    type="tel"
                    inputMode="tel"
                    required
                    value={values.noHp}
                    onChange={(value) => updateField('noHp', value)}
                    placeholder="Contoh: 0812-3456-7890"
                    autoComplete="tel"
                    maxLength={20}
                    error={errors.noHp}
                  />

                  <TextField
                    id="alamat"
                    label="Alamat Lengkap"
                    icon="location_on"
                    rows={2}
                    required
                    value={values.alamat}
                    onChange={(value) => updateField('alamat', value)}
                    placeholder="Contoh: Jl. Diponegoro No. 12, RT 02 / RW 03, Salatiga"
                    autoComplete="street-address"
                    maxLength={255}
                    error={errors.alamat}
                  />

                  <PasswordField
                    id="password"
                    label="Kata Sandi"
                    icon="key"
                    required
                    value={values.password}
                    onChange={(value) => updateField('password', value)}
                    placeholder="Min. 8 karakter, huruf & angka"
                    autoComplete="new-password"
                    maxLength={PASSWORD_MAX}
                    error={errors.password}
                  />

                  {/* Meter kekuatan + syarat wajib */}
                  <div className="-mt-2 flex flex-col gap-1.5">
                    <div className="flex h-1.5 w-full gap-1 overflow-hidden rounded-full bg-surface-container-high">
                      {[1, 2, 3, 4].map((bar) => {
                        const level = values.password ? Math.max(strength, 1) : 0
                        const isFilled = level > 0 && (level >= 4 || bar <= level)
                        return (
                          <div
                            key={bar}
                            className={`h-full w-1/4 rounded-full transition-colors duration-300 ${
                              isFilled ? strengthLevel.barClass : 'bg-outline-variant'
                            }`}
                          />
                        )
                      })}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <ul className="flex flex-wrap gap-x-3 gap-y-1">
                        {checks.map((check) => (
                          <li
                            key={check.label}
                            className={`flex items-center gap-1 text-body-sm ${
                              check.valid ? 'text-primary-container' : 'text-outline'
                            }`}
                          >
                            <Icon
                              name={check.valid ? 'check_circle' : 'radio_button_unchecked'}
                              className="text-[14px]"
                            />
                            <span>{check.label}</span>
                            <span className="sr-only">{check.valid ? '(terpenuhi)' : '(belum)'}</span>
                          </li>
                        ))}
                      </ul>
                      <span className={`text-label-sm font-semibold ${strengthLevel.textClass}`} aria-live="polite">
                        {strengthLevel.label}
                      </span>
                    </div>
                  </div>

                  <PasswordField
                    id="confirmPassword"
                    label="Konfirmasi Kata Sandi"
                    icon="lock_reset"
                    required
                    value={values.confirmPassword}
                    onChange={(value) => updateField('confirmPassword', value)}
                    placeholder="Ulangi kata sandi"
                    autoComplete="new-password"
                    maxLength={PASSWORD_MAX}
                    error={errors.confirmPassword}
                  />

                  {/* Persetujuan */}
                  <div className="flex flex-col gap-1 py-1">
                    <label className="flex cursor-pointer items-start gap-2.5">
                      <input
                        id="agreeTerms"
                        type="checkbox"
                        checked={values.agreeTerms}
                        onChange={(event) => updateField('agreeTerms', event.target.checked)}
                        aria-invalid={errors.agreeTerms ? true : undefined}
                        aria-describedby={errors.agreeTerms ? 'agreeTerms-error' : undefined}
                        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-primary-container"
                      />
                      <span className="text-body-sm text-on-surface select-none">
                        Saya menyetujui syarat pemesanan serta perlindungan hak cipta gambar {SITE.name}.
                      </span>
                    </label>
                    {errors.agreeTerms && (
                      <p id="agreeTerms-error" className="flex items-center gap-1 pl-6.5 text-body-sm text-error">
                        <Icon name="error" className="text-[16px]" />
                        {errors.agreeTerms}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary-container text-label-lg font-semibold text-on-primary shadow-md transition-all hover:bg-primary active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    <span>{isSubmitting ? 'Memproses Pendaftaran...' : 'Daftar Akun'}</span>
                    <Icon
                      name={isSubmitting ? 'progress_activity' : 'arrow_forward'}
                      className={`text-[18px] ${isSubmitting ? 'animate-spin' : ''}`}
                    />
                  </button>
                </form>
              )}

              {!isDone && (
                <div className="mt-6 rounded-xl border border-surface-container-high/40 bg-surface-container-low/70 p-3.5 text-center">
                  <p className="text-body-md text-on-surface">
                    Sudah memiliki akun?{' '}
                    <Link to={ROUTES.login} className="ml-1 text-headline-sm text-primary-container hover:underline">
                      Masuk Sekarang
                    </Link>
                  </p>
                </div>
              )}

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
