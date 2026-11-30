import { useState } from 'react'
import type { FormEvent } from 'react'
import { BusyLabel, FormFeedback } from './FormFeedback'
import { Icon } from './Icon'
import { TextField } from './TextField'
import { profileApi } from '../lib/api'
import { toApiError } from '../lib/errors'
import { profileToForm } from '../lib/profile'
import { toProfilePayload, validateAlamat } from '../lib/validation'
import type { Profile } from '../types/profile'

const CARD = 'rounded-xl border border-outline-variant/50 bg-surface-container-lowest p-5 sm:p-[26px]'
const OUTLINE_BUTTON =
  'inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-surface-container-high px-4 text-label-md text-on-surface transition-colors hover:border-primary hover:text-primary disabled:opacity-50'

interface ProfileAddressPanelProps {
  profile: Profile
  onSaved: (profile: Profile) => void
}

/*
 * Alamat Pengiriman (satu alamat, kolom `alamat` di akun). Dipakai sebagai alamat kirim saat checkout.
 * Simpan → PUT /profile { nama, noHp (dari data tersimpan), alamat (baru) }.
 * Tidak ada tombol Hapus: backend mewajibkan alamat terisi.
 */
export function ProfileAddressPanel({ profile, onSaved }: ProfileAddressPanelProps) {
  const savedAlamat = profile.alamat ?? ''
  const [isEditing, setIsEditing] = useState(false)
  const [alamat, setAlamat] = useState(savedAlamat)
  const [error, setError] = useState<string | undefined>()
  const [formError, setFormError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  function startEdit() {
    setAlamat(savedAlamat)
    setError(undefined)
    setFormError(null)
    setSuccess(null)
    setIsEditing(true)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving) return
    const message = validateAlamat(alamat)
    setError(message)
    if (message) {
      document.getElementById('profil-alamat')?.focus()
      return
    }
    // PUT /profile juga mewajibkan nomor HP; akun lama bisa belum punya.
    if (!profile.noHp.trim()) {
      setFormError('Nomor WhatsApp/HP belum diisi. Lengkapi dulu di bagian Informasi Pribadi.')
      return
    }
    setIsSaving(true)
    setFormError(null)
    try {
      const updated = await profileApi.update(toProfilePayload({ ...profileToForm(profile), alamat }))
      onSaved(updated)
      setIsEditing(false)
      setSuccess('Alamat pengiriman berhasil diperbarui.')
    } catch (caught) {
      const apiError = toApiError(caught)
      const alamatDetail = apiError.details.find((detail) => detail.field === 'alamat')
      if (alamatDetail) setError(alamatDetail.message)
      else setFormError(apiError.message)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section id="alamat-pengiriman" aria-labelledby="alamat-heading" className={`${CARD} scroll-mt-24`}>
      <h2 id="alamat-heading" className="mb-5 text-headline-sm text-on-surface">
        Alamat Pengiriman
      </h2>

      {isEditing ? (
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
          <TextField
            id="profil-alamat"
            label="Alamat Lengkap"
            icon="home_pin"
            value={alamat}
            onChange={(value) => {
              setAlamat(value)
              setError(undefined)
            }}
            rows={3}
            maxLength={255}
            autoComplete="street-address"
            hint={`${alamat.trim().length}/255`}
            error={error}
            description="Tulis jalan, nomor rumah, RT/RW, kelurahan, kecamatan, dan kota."
          />
          <FormFeedback error={formError} />
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={isSaving}
              aria-busy={isSaving}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-label-md text-on-primary transition-colors hover:bg-primary-container disabled:opacity-60"
            >
              <BusyLabel busy={isSaving} idle="Simpan Alamat" />
            </button>
            <button type="button" onClick={() => setIsEditing(false)} disabled={isSaving} className={OUTLINE_BUTTON}>
              Batal
            </button>
          </div>
        </form>
      ) : savedAlamat ? (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 flex-col gap-2">
            <span className="self-start rounded-full bg-primary-fixed/50 px-3 py-1 text-label-sm font-semibold text-primary">
              Alamat Utama
            </span>
            <p className="text-label-lg text-on-surface">{profile.nama}</p>
            <p className="text-body-md break-words text-on-surface-variant">{savedAlamat}</p>
            {profile.noHp && (
              <p className="flex items-center gap-1 text-body-sm text-outline">
                <Icon name="call" className="text-[16px]" />
                {profile.noHp}
              </p>
            )}
          </div>
          <button type="button" onClick={startEdit} className={`${OUTLINE_BUTTON} shrink-0 self-start`}>
            <Icon name="edit" className="text-[18px]" />
            Ubah
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-start gap-3 rounded-xl bg-surface-container-low/60 p-4">
          <p className="text-body-md text-on-surface-variant">Belum ada alamat tersimpan.</p>
          <button type="button" onClick={startEdit} className={OUTLINE_BUTTON}>
            <Icon name="add_location_alt" className="text-[18px]" />
            Tambah Alamat
          </button>
        </div>
      )}

      {!isEditing && success && (
        <div className="mt-4">
          <FormFeedback success={success} />
        </div>
      )}
    </section>
  )
}
