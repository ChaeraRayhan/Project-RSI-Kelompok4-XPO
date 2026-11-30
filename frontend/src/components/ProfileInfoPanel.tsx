import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { BusyLabel, FormFeedback } from './FormFeedback'
import { TextField } from './TextField'
import { profileApi } from '../lib/api'
import { toApiError } from '../lib/errors'
import { fieldErrorsFrom } from '../lib/formErrors'
import { profileToForm } from '../lib/profile'
import {
  PROFILE_FIELD_ORDER,
  firstErrorField,
  isProfileChanged,
  toProfilePayload,
  validateProfileForm,
} from '../lib/validation'
import type { ProfileErrors, ProfileFormValues } from '../lib/validation'
import type { Profile } from '../types/profile'

const CARD = 'rounded-xl border border-outline-variant/50 bg-surface-container-lowest p-5 sm:p-[26px]'

interface ProfileInfoPanelProps {
  profile: Profile
  onSaved: (profile: Profile) => void
}

/*
 * Informasi Pribadi: nama & nomor HP (email hanya dibaca).
 * PUT /profile wajib berisi nama, noHp, DAN alamat → alamat diambil dari data tersimpan.
 *   200 → profil baru; 409 ERR-REG-03 nomor HP dipakai akun lain; 422 → error per field.
 */
export function ProfileInfoPanel({ profile, onSaved }: ProfileInfoPanelProps) {
  // Alamat tersimpan masih kosong (akun lama tanpa data pelanggan) → kolom alamat ikut tampil di sini, karena
  // PUT /profile mewajibkan nama, noHp, dan alamat sekaligus (kalau tidak, kedua panel saling menunggu).
  const needsAlamat = !profile.alamat?.trim()
  const [values, setValues] = useState<ProfileFormValues>({
    nama: profile.nama,
    noHp: profile.noHp,
    alamat: profile.alamat ?? '',
  })
  const [errors, setErrors] = useState<ProfileErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  // Data tersimpan berubah (mis. setelah simpan alamat) → isi ulang form.
  useEffect(() => {
    setValues({ nama: profile.nama, noHp: profile.noHp, alamat: profile.alamat ?? '' })
  }, [profile.nama, profile.noHp, profile.alamat])

  const saved = profileToForm(profile)
  const draft: ProfileFormValues = { ...saved, ...values }
  const hasChanges = isProfileChanged(draft, saved)

  function updateField(field: keyof ProfileFormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setFormError(null)
    setSuccess(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving) return
    // Bila kolom alamat tidak tampil (sudah tersimpan), alamat tersimpan ikut dikirim apa adanya.
    const fieldErrors = validateProfileForm(draft)
    setErrors(fieldErrors)
    const firstField = firstErrorField(PROFILE_FIELD_ORDER, fieldErrors)
    if (firstField) {
      document.getElementById(`profil-info-${firstField}`)?.focus()
      return
    }

    setIsSaving(true)
    try {
      const updated = await profileApi.update(toProfilePayload(draft))
      onSaved(updated)
      setSuccess('Informasi pribadi berhasil diperbarui.')
    } catch (error) {
      const apiError = toApiError(error)
      if (apiError.code === 'ERR-REG-03') {
        setErrors({ noHp: apiError.message })
      } else {
        const fieldErrors = fieldErrorsFrom(apiError, PROFILE_FIELD_ORDER)
        if (Object.keys(fieldErrors).length > 0) setErrors(fieldErrors)
        else setFormError(apiError.message)
      }
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section aria-labelledby="info-heading" className={CARD}>
      <h2 id="info-heading" className="mb-5 text-headline-sm text-on-surface">
        Informasi Pribadi
      </h2>
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid gap-4 md:grid-cols-2">
          <TextField
            id="profil-info-nama"
            label="Nama Lengkap"
            icon="person"
            value={values.nama}
            onChange={(value) => updateField('nama', value)}
            autoComplete="name"
            maxLength={100}
            error={errors.nama}
          />
          <TextField
            id="profil-info-noHp"
            label="Nomor WhatsApp/HP"
            icon="call"
            type="tel"
            inputMode="tel"
            value={values.noHp}
            onChange={(value) => updateField('noHp', value)}
            autoComplete="tel"
            maxLength={16}
            error={errors.noHp}
          />
        </div>
        <TextField
          id="profil-email"
          label="Alamat Email"
          icon="mail"
          type="email"
          value={profile.email}
          onChange={() => undefined}
          readOnly
          description="Email dipakai untuk masuk dan tidak dapat diubah."
        />
        {needsAlamat && (
          <TextField
            id="profil-info-alamat"
            label="Alamat Lengkap"
            icon="home_pin"
            rows={3}
            value={values.alamat}
            onChange={(value) => updateField('alamat', value)}
            autoComplete="street-address"
            maxLength={255}
            error={errors.alamat}
            description="Belum ada alamat tersimpan. Wajib diisi bersama nama dan nomor HP."
          />
        )}
        <FormFeedback success={success} error={formError} />
        <div>
          <button
            type="submit"
            disabled={isSaving || !hasChanges}
            aria-busy={isSaving}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-label-lg text-on-primary shadow-md transition-all hover:bg-primary-container disabled:cursor-not-allowed disabled:opacity-50"
          >
            <BusyLabel busy={isSaving} idle="Simpan Perubahan" />
          </button>
        </div>
      </form>
    </section>
  )
}
