import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ADMIN_DANGER_BUTTON, ADMIN_PRIMARY_BUTTON, ADMIN_SECONDARY_BUTTON, AdminNotice } from './AdminUi'
import { AccountStatusChip, AdminPanel } from './SuperAdminUi'
import { BusyLabel, FormFeedback } from '../FormFeedback'
import { Icon } from '../Icon'
import { Modal } from '../Modal'
import { PasswordField } from '../PasswordField'
import { TextField } from '../TextField'
import { toApiError } from '../../lib/errors'
import { fieldErrorsFrom } from '../../lib/formErrors'
import { blockRestriction, deleteRestriction } from '../../lib/superAdmin'
import { accountApi } from '../../lib/superAdminApi'
import {
  CREATE_ADMIN_FIELD_ORDER,
  EDIT_ACCOUNT_FIELD_ORDER,
  EMPTY_CREATE_ADMIN_FORM,
  accountToEditForm,
  firstErrorField,
  hasAccountChanges,
  toCreateAdminPayload,
  toUpdateAccountPayload,
  validateCreateAdminForm,
  validateEditAccountForm,
  validateStatusReason,
} from '../../lib/validation'
import type { CreateAdminErrors, CreateAdminFormValues, EditAccountErrors, EditAccountFormValues } from '../../lib/validation'
import type { AuthUser } from '../../types/auth'
import type { AdminAccount, StaffRole } from '../../types/superAdmin'

/*
 * Form-form Kelola Akun (super_admin). Semua TERSAMBUNG KE BACKEND lewat accountApi (lib/superAdminApi.ts).
 *   CreateAdminForm     POST   /admin/users              → akun admin baru (409 ERR-CNF-01, 422 ERR-ADM-02)
 *   EditAccountForm     PUT    /admin/users/{id}         → wajib verifikasi email+sandi super admin (403 ERR-ADM-01),
 *                                                          super admin terakhir tidak bisa diturunkan (409 ERR-ADM-04)
 *   AccountStatusPanel  PATCH  /admin/users/{id}/status  → blokir / aktifkan + alasan (409 ERR-ACC-04)
 *   DeleteAccountPanel  DELETE /admin/users/{id}         → hapus (soft delete) + alasan (409 ERR-ACC-04)
 * 404 ERR-NTF-01 (akun sudah dihapus orang lain) → onGone() supaya daftar dimuat ulang.
 */

// ------------------------------------------------------------------ Tambah admin

export function CreateAdminForm({ onCreated, onCancel }: { onCreated: (account: AdminAccount) => void; onCancel: () => void }) {
  const [values, setValues] = useState<CreateAdminFormValues>(EMPTY_CREATE_ADMIN_FORM)
  const [errors, setErrors] = useState<CreateAdminErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  function update(field: keyof CreateAdminFormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setFormError(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving) return
    const nextErrors = validateCreateAdminForm(values)
    setErrors(nextErrors)
    const first = firstErrorField(CREATE_ADMIN_FIELD_ORDER, nextErrors)
    if (first) {
      document.getElementById(`admin-baru-${first}`)?.focus()
      return
    }
    setIsSaving(true)
    setFormError(null)
    try {
      const created = await accountApi.create(toCreateAdminPayload(values))
      setValues(EMPTY_CREATE_ADMIN_FORM)
      onCreated(created)
    } catch (caught) {
      const apiError = toApiError(caught)
      const fieldErrors = fieldErrorsFrom(apiError, CREATE_ADMIN_FIELD_ORDER)
      if (apiError.code === 'ERR-CNF-01') {
        fieldErrors.email = apiError.message
        fieldErrors.noHp = apiError.message
      }
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors)
        const first = firstErrorField(CREATE_ADMIN_FIELD_ORDER, fieldErrors)
        if (first) document.getElementById(`admin-baru-${first}`)?.focus()
      } else setFormError(apiError.message)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <AdminPanel
      id="form-tambah-admin"
      title="Tambah Akun Admin"
      description="Akun baru langsung aktif dengan peran Admin dan bisa masuk memakai email & kata sandi di bawah."
      action={
        <button
          type="button"
          onClick={onCancel}
          aria-label="Tutup form tambah admin"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-low"
        >
          <Icon name="close" className="text-[20px]" />
        </button>
      }
    >
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="grid gap-4 md:grid-cols-2">
          <TextField id="admin-baru-nama" label="Nama Lengkap" icon="badge" required value={values.nama} onChange={(value) => update('nama', value)} error={errors.nama} maxLength={100} autoComplete="off" />
          <TextField
            id="admin-baru-email"
            label="Email"
            icon="mail"
            type="email"
            inputMode="email"
            required
            value={values.email}
            onChange={(value) => update('email', value)}
            error={errors.email}
            maxLength={100}
            autoComplete="off"
          />
          <TextField
            id="admin-baru-noHp"
            label="No. WhatsApp/HP"
            icon="call"
            type="tel"
            inputMode="tel"
            required
            value={values.noHp}
            onChange={(value) => update('noHp', value)}
            error={errors.noHp}
            placeholder="08xxxxxxxxxx"
            maxLength={20}
          />
          <TextField
            id="admin-baru-alamat"
            label="Alamat"
            icon="home_pin"
            hint="Opsional"
            value={values.alamat}
            onChange={(value) => update('alamat', value)}
            error={errors.alamat}
            maxLength={255}
          />
          <PasswordField
            id="admin-baru-password"
            label="Kata Sandi Awal"
            required
            value={values.password}
            onChange={(value) => update('password', value)}
            error={errors.password}
            autoComplete="new-password"
            maxLength={72}
            hint="8–72 karakter, huruf & angka"
          />
          <PasswordField
            id="admin-baru-konfirmasiPassword"
            label="Ulangi Kata Sandi"
            required
            value={values.konfirmasiPassword}
            onChange={(value) => update('konfirmasiPassword', value)}
            error={errors.konfirmasiPassword}
            autoComplete="new-password"
            maxLength={72}
          />
        </div>
        <AdminNotice title="Sampaikan kata sandi awal secara langsung">
          Minta admin baru mengganti kata sandinya lewat menu "Lupa kata sandi" di halaman Masuk. Untuk menjadikannya Super Admin, ubah perannya
          setelah akun dibuat.
        </AdminNotice>
        <FormFeedback error={formError} />
        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={isSaving} aria-busy={isSaving} className={ADMIN_PRIMARY_BUTTON}>
            <BusyLabel busy={isSaving} idle="Buat Akun Admin" busyText="Membuat akun…" />
          </button>
          <button type="button" onClick={onCancel} disabled={isSaving} className={ADMIN_SECONDARY_BUTTON}>
            Batal
          </button>
        </div>
      </form>
    </AdminPanel>
  )
}

// ------------------------------------------------------------------ Ubah data admin / super admin

export function EditAccountForm({
  account,
  me,
  onSaved,
  onGone,
}: {
  account: AdminAccount
  me: AuthUser
  onSaved: (account: AdminAccount, message: string) => void
  onGone: (message: string) => void
}) {
  const [values, setValues] = useState<EditAccountFormValues>(() => accountToEditForm(account))
  const [errors, setErrors] = useState<EditAccountErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const isSelf = account.id === me.id

  // Ganti akun yang dipilih → isi ulang form.
  useEffect(() => {
    setValues(accountToEditForm(account))
    setErrors({})
    setFormError(null)
    setSuccess(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account.id])

  function update<K extends keyof EditAccountFormValues>(field: K, value: EditAccountFormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setFormError(null)
    setSuccess(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving) return
    const nextErrors = validateEditAccountForm(values)
    const { emailVerifikasi: _email, passwordVerifikasi: _password, ...dataErrors } = nextErrors
    // Data valid tapi tidak ada yang berubah → beri tahu dulu, tidak perlu meminta verifikasi.
    if (Object.keys(dataErrors).length === 0 && !hasAccountChanges(values, account)) {
      setErrors({})
      setFormError('Belum ada data yang diubah.')
      return
    }
    setErrors(nextErrors)
    const first = firstErrorField(EDIT_ACCOUNT_FIELD_ORDER, nextErrors)
    if (first) {
      document.getElementById(`ubah-akun-${first}`)?.focus()
      return
    }
    setIsSaving(true)
    setFormError(null)
    setSuccess(null)
    try {
      const payload = toUpdateAccountPayload(values, account)
      const saved = await accountApi.update(account.id, payload)
      const roleChanged = payload.role !== undefined
      const message = roleChanged
        ? `Data ${saved.nama} disimpan. Perannya sekarang ${saved.role === 'super_admin' ? 'Super Admin' : 'Admin'}.`
        : `Data ${saved.nama} disimpan.${payload.password ? ' Kata sandi lama tidak berlaku lagi.' : ''}`
      // Email verifikasi dibiarkan terisi untuk perubahan berikutnya; kata sandi selalu dikosongkan.
      setValues({ ...accountToEditForm(saved), emailVerifikasi: values.emailVerifikasi })
      setSuccess(message)
      onSaved(saved, message)
    } catch (caught) {
      const apiError = toApiError(caught)
      const fieldErrors = fieldErrorsFrom(apiError, EDIT_ACCOUNT_FIELD_ORDER)
      if (apiError.code === 'ERR-ADM-01') {
        fieldErrors.passwordVerifikasi = 'Email atau kata sandi Super Admin Anda salah. Percobaan ini tercatat di log.'
        setValues((current) => ({ ...current, passwordVerifikasi: '' }))
      } else if (apiError.code === 'ERR-ADM-04') {
        fieldErrors.role = apiError.message
      } else if (apiError.code === 'ERR-CNF-01') {
        fieldErrors.noHp = apiError.message
      } else if (apiError.status === 404) {
        onGone('Akun ini sudah tidak ada (mungkin baru dihapus). Daftar dimuat ulang.')
        return
      }
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors)
        const first = firstErrorField(EDIT_ACCOUNT_FIELD_ORDER, fieldErrors)
        if (first) document.getElementById(`ubah-akun-${first}`)?.focus()
      } else setFormError(apiError.message)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <AdminPanel
      id="ubah-akun"
      title={isSelf ? 'Ubah Data Akun Saya' : 'Ubah Data Akun'}
      description="Email tidak dapat diubah. Kosongkan kata sandi baru bila tidak ingin menggantinya."
    >
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="grid gap-4 md:grid-cols-2">
          <TextField id="ubah-akun-nama" label="Nama Lengkap" icon="badge" required value={values.nama} onChange={(value) => update('nama', value)} error={errors.nama} maxLength={100} />
          <TextField
            id="ubah-akun-noHp"
            label="No. WhatsApp/HP"
            icon="call"
            type="tel"
            inputMode="tel"
            required
            value={values.noHp}
            onChange={(value) => update('noHp', value)}
            error={errors.noHp}
            maxLength={20}
          />
          <TextField id="ubah-akun-alamat" label="Alamat" icon="home_pin" hint="Opsional" value={values.alamat} onChange={(value) => update('alamat', value)} error={errors.alamat} maxLength={255} />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ubah-akun-role" className="text-label-lg text-on-surface">
              Peran
            </label>
            <select
              id="ubah-akun-role"
              value={values.role}
              disabled={isSelf}
              onChange={(event) => update('role', event.target.value as StaffRole)}
              aria-invalid={errors.role ? true : undefined}
              aria-describedby="ubah-akun-role-info"
              className={`h-11 rounded-lg border bg-surface-container-low px-3 text-body-md text-on-surface disabled:cursor-not-allowed disabled:opacity-70 ${errors.role ? 'border-error' : 'border-surface-container-high'}`}
            >
              <option value="admin">Admin</option>
              <option value="super_admin">Super Admin</option>
            </select>
            <p id="ubah-akun-role-info" className={`text-body-sm ${errors.role ? 'text-error' : 'text-outline'}`}>
              {errors.role ??
                (isSelf
                  ? 'Peran akun sendiri tidak diubah dari sini agar Anda tidak kehilangan akses.'
                  : 'Super Admin dapat mengelola akun, melihat log, dan dashboard.')}
            </p>
          </div>
          <div className="md:col-span-2">
            <PasswordField
              id="ubah-akun-password"
              label="Kata Sandi Baru"
              value={values.password}
              onChange={(value) => update('password', value)}
              error={errors.password}
              autoComplete="new-password"
              maxLength={72}
              hint="Opsional • 8–72 karakter, huruf & angka"
            />
          </div>
        </div>

        <fieldset className="flex flex-col gap-4 rounded-xl border border-primary-container/30 bg-primary-fixed/20 p-4">
          <legend className="flex items-center gap-2 px-1 text-label-lg text-primary">
            <Icon name="verified_user" className="text-[18px]" />
            Verifikasi Super Admin
          </legend>
          <p className="-mt-1 text-body-sm text-on-surface-variant">
            Demi keamanan, setiap perubahan akun staf harus dikonfirmasi dengan email dan kata sandi akun Super Admin Anda ({me.email}).
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <TextField
              id="ubah-akun-emailVerifikasi"
              label="Email Anda"
              icon="alternate_email"
              type="email"
              inputMode="email"
              required
              value={values.emailVerifikasi}
              onChange={(value) => update('emailVerifikasi', value)}
              error={errors.emailVerifikasi}
              autoComplete="username"
            />
            <PasswordField
              id="ubah-akun-passwordVerifikasi"
              label="Kata Sandi Anda"
              required
              value={values.passwordVerifikasi}
              onChange={(value) => update('passwordVerifikasi', value)}
              error={errors.passwordVerifikasi}
              autoComplete="current-password"
            />
          </div>
        </fieldset>

        <FormFeedback error={formError} success={success} />
        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={isSaving} aria-busy={isSaving} className={ADMIN_PRIMARY_BUTTON}>
            <BusyLabel busy={isSaving} idle="Simpan Perubahan" busyText="Memverifikasi…" />
          </button>
          <button
            type="button"
            onClick={() => {
              setValues(accountToEditForm(account))
              setErrors({})
              setFormError(null)
              setSuccess(null)
            }}
            disabled={isSaving}
            className={ADMIN_SECONDARY_BUTTON}
          >
            Kembalikan
          </button>
        </div>
      </form>
    </AdminPanel>
  )
}

// ------------------------------------------------------------------ Blokir / aktifkan

export function AccountStatusPanel({
  account,
  me,
  onChanged,
  onGone,
}: {
  account: AdminAccount
  me: AuthUser
  onChanged: (account: AdminAccount, message: string) => void
  onGone: (message: string) => void
}) {
  const [alasan, setAlasan] = useState('')
  const [error, setError] = useState<string | undefined>()
  const [formError, setFormError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const isBlocked = account.status === 'blokir'
  const restriction = isBlocked ? null : blockRestriction(account, me)

  useEffect(() => {
    setAlasan('')
    setError(undefined)
    setFormError(null)
  }, [account.id, account.status])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving || restriction) return
    const message = validateStatusReason(alasan)
    setError(message)
    if (message) {
      document.getElementById('alasan-status')?.focus()
      return
    }
    setIsSaving(true)
    setFormError(null)
    const nextStatus = isBlocked ? 'aktif' : 'blokir'
    try {
      const result = await accountApi.setStatus(account.id, nextStatus, alasan)
      onChanged(
        { ...account, status: result.status },
        nextStatus === 'blokir'
          ? `Akun ${account.nama} diblokir. Ia tidak bisa masuk dan sesi yang sedang berjalan langsung berakhir.`
          : `Akun ${account.nama} aktif kembali dan bisa masuk seperti biasa.`,
      )
    } catch (caught) {
      const apiError = toApiError(caught)
      if (apiError.status === 404) onGone('Akun ini sudah tidak ada (mungkin baru dihapus). Daftar dimuat ulang.')
      else if (apiError.details.some((detail) => detail.field === 'alasanStatus')) setError(apiError.details.find((detail) => detail.field === 'alasanStatus')?.message)
      else setFormError(apiError.message)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <AdminPanel
      id="status-akun"
      title="Status Akun"
      description={isBlocked ? 'Akun ini sedang diblokir dan tidak bisa masuk.' : 'Akun ini aktif dan bisa masuk ke website.'}
      action={<AccountStatusChip status={account.status} />}
    >
      {restriction ? (
        <AdminNotice title="Tidak dapat diblokir">{restriction}</AdminNotice>
      ) : (
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
          <TextField
            id="alasan-status"
            label={isBlocked ? 'Alasan mengaktifkan kembali' : 'Alasan pemblokiran'}
            icon="edit_note"
            required
            rows={3}
            value={alasan}
            onChange={(value) => {
              setAlasan(value)
              setError(undefined)
              setFormError(null)
            }}
            error={error}
            maxLength={255}
            placeholder={isBlocked ? 'Contoh: Sudah dikonfirmasi lewat WhatsApp' : 'Contoh: Pesanan fiktif berulang kali'}
            description={`${alasan.trim().length}/255 • tercatat di log aktivitas, tidak dikirim ke pemilik akun`}
          />
          <FormFeedback error={formError} />
          <button
            type="submit"
            disabled={isSaving}
            aria-busy={isSaving}
            className={`self-start ${isBlocked ? ADMIN_PRIMARY_BUTTON : `${ADMIN_PRIMARY_BUTTON} bg-error hover:bg-error`}`}
          >
            <BusyLabel
              busy={isSaving}
              idle={isBlocked ? 'Aktifkan Akun' : 'Blokir Akun'}
              busyText={isBlocked ? 'Mengaktifkan…' : 'Memblokir…'}
            />
          </button>
        </form>
      )}
    </AdminPanel>
  )
}

// ------------------------------------------------------------------ Hapus akun

export function DeleteAccountPanel({
  account,
  me,
  onDeleted,
  onGone,
}: {
  account: AdminAccount
  me: AuthUser
  onDeleted: (message: string) => void
  onGone: (message: string) => void
}) {
  const [alasan, setAlasan] = useState('')
  const [error, setError] = useState<string | undefined>()
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [confirmEmail, setConfirmEmail] = useState('')
  const [confirmError, setConfirmError] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const restriction = deleteRestriction(account, me)

  useEffect(() => {
    setAlasan('')
    setError(undefined)
    setIsConfirmOpen(false)
  }, [account.id])

  function openConfirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (restriction) return
    const message = validateStatusReason(alasan)
    setError(message)
    if (message) {
      document.getElementById('alasan-hapus')?.focus()
      return
    }
    setConfirmEmail('')
    setConfirmError(null)
    setIsConfirmOpen(true)
  }

  async function confirmDelete() {
    if (isDeleting) return
    if (confirmEmail.trim().toLowerCase() !== account.email.toLowerCase()) {
      setConfirmError('Email yang diketik tidak sama dengan email akun ini.')
      return
    }
    setIsDeleting(true)
    setConfirmError(null)
    try {
      await accountApi.remove(account.id, alasan)
      setIsConfirmOpen(false)
      onDeleted(`Akun ${account.nama} (${account.email}) dihapus. Riwayat pesanan dan log aktivitasnya tetap tersimpan.`)
    } catch (caught) {
      const apiError = toApiError(caught)
      if (apiError.status === 404) {
        setIsConfirmOpen(false)
        onGone('Akun ini sudah tidak ada (mungkin baru dihapus). Daftar dimuat ulang.')
      } else setConfirmError(apiError.message)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <AdminPanel id="hapus-akun" title="Hapus Akun" description="Akun yang dihapus tidak bisa masuk lagi dan hilang dari daftar ini.">
      {restriction ? (
        <AdminNotice title="Tidak dapat dihapus">{restriction}</AdminNotice>
      ) : (
        <form noValidate onSubmit={openConfirm} className="flex flex-col gap-4">
          <AdminNotice title="Data lama tetap aman" tone="warning">
            Penghapusan bersifat arsip (soft delete): riwayat pesanan, pembayaran, dan log aktivitas akun ini tetap tersimpan. Email dan nomor HP-nya
            tidak otomatis bisa dipakai mendaftar ulang.
          </AdminNotice>
          <TextField
            id="alasan-hapus"
            label="Alasan penghapusan"
            icon="edit_note"
            required
            value={alasan}
            onChange={(value) => {
              setAlasan(value)
              setError(undefined)
            }}
            error={error}
            maxLength={255}
            placeholder="Contoh: Permintaan pemilik akun"
          />
          <button type="submit" className={`${ADMIN_DANGER_BUTTON} self-start`}>
            <Icon name="person_remove" className="text-[18px]" />
            Hapus Akun…
          </button>
        </form>
      )}

      <Modal
        open={isConfirmOpen}
        onClose={() => !isDeleting && setIsConfirmOpen(false)}
        eyebrow="Konfirmasi Hapus Akun"
        title={`Hapus akun ${account.nama}?`}
        footer={
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setIsConfirmOpen(false)} disabled={isDeleting} className={ADMIN_SECONDARY_BUTTON}>
              Batal
            </button>
            <button type="button" onClick={confirmDelete} disabled={isDeleting} className={`${ADMIN_PRIMARY_BUTTON} bg-error hover:bg-error`}>
              <BusyLabel busy={isDeleting} idle="Ya, Hapus Akun" busyText="Menghapus…" />
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-4 text-body-md text-on-surface-variant">
          <p>
            Alasan: <span className="text-on-surface">{alasan.trim()}</span>
          </p>
          <TextField
            id="konfirmasi-email-hapus"
            label={`Ketik email akun (${account.email}) untuk melanjutkan`}
            icon="mail"
            type="email"
            value={confirmEmail}
            onChange={(value) => {
              setConfirmEmail(value)
              setConfirmError(null)
            }}
            autoComplete="off"
          />
          <FormFeedback error={confirmError} />
        </div>
      </Modal>
    </AdminPanel>
  )
}
