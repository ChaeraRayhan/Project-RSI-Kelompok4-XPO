import type { LoginPayload, RegisterPayload, ResetPasswordPayload } from '../types/auth'
import type { CategoryPayload, PortfolioPayload, ProductPayload } from '../types/admin'
import type { CreateOrderPayload } from '../types/order'
import type { AdminAccount, CreateAdminPayload, StaffRole, UpdateAccountPayload } from '../types/superAdmin'
import type { ChangePasswordPayload, UpdateProfilePayload } from '../types/profile'

/*
 * Validator murni (tanpa UI), aturannya disamakan dengan Zod di backend
 * (backend/src/validators/common.ts & authValidator.ts). Backend tetap penentu akhir.
 */

const NAME_PATTERN = /^[\p{L} .'’]+$/u
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_PATTERN = /^(08\d{8,11}|\+628\d{8,11})$/

export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 72

/** Hapus spasi, tanda hubung, titik, dan kurung: "0812-3456-7890" → "081234567890". */
export function normalizePhone(value: string) {
  return value.replace(/[\s\-.()]/g, '')
}

export function hasLetter(value: string) {
  return /[A-Za-z]/.test(value)
}

export function hasDigit(value: string) {
  return /\d/.test(value)
}

/** Syarat password wajib dari backend, ditampilkan sebagai checklist. */
export function passwordChecks(password: string) {
  return [
    { label: `Minimal ${PASSWORD_MIN} karakter`, valid: password.length >= PASSWORD_MIN },
    { label: 'Mengandung huruf', valid: hasLetter(password) },
    { label: 'Mengandung angka', valid: hasDigit(password) },
  ]
}

/** Skor 0–4 untuk meter kekuatan (indikator saja, bukan syarat backend). */
export function passwordStrength(password: string) {
  if (!password) return 0
  let score = 0
  if (password.length >= PASSWORD_MIN) score += 1
  if (/[A-Z]/.test(password)) score += 1
  if (/\d/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password)) score += 1
  return score
}

function validateEmail(email: string) {
  if (!email) return 'Email wajib diisi.'
  if (email.length > 100) return 'Email maksimal 100 karakter.'
  if (!EMAIL_PATTERN.test(email)) return 'Format email tidak valid.'
  return undefined
}

// Aturan per field, dipakai bersama oleh Registrasi dan Profil (pesan sama di kedua halaman).

export function validateNama(value: string): string | undefined {
  const nama = value.trim()
  if (!nama) return 'Nama lengkap wajib diisi.'
  if (nama.length < 3) return 'Nama minimal 3 karakter.'
  if (nama.length > 100) return 'Nama maksimal 100 karakter.'
  if (!NAME_PATTERN.test(nama)) return 'Nama hanya boleh berisi huruf, spasi, titik, dan apostrof.'
  return undefined
}

export function validatePhone(value: string): string | undefined {
  const noHp = normalizePhone(value)
  if (!noHp) return 'Nomor WhatsApp/HP wajib diisi.'
  if (!PHONE_PATTERN.test(noHp)) return 'Nomor harus diawali 08 atau +628, 10–13 digit.'
  return undefined
}

export function validateAlamat(value: string): string | undefined {
  const alamat = value.trim()
  if (!alamat) return 'Alamat wajib diisi.'
  if (alamat.length > 255) return 'Alamat maksimal 255 karakter.'
  return undefined
}

/** Kata sandi baru (registrasi & ganti sandi): 8–72 karakter, huruf DAN angka. */
export function validateNewPassword(value: string): string | undefined {
  if (!value) return 'Kata sandi wajib diisi.'
  if (value.length < PASSWORD_MIN) return `Kata sandi minimal ${PASSWORD_MIN} karakter.`
  if (value.length > PASSWORD_MAX) return `Kata sandi maksimal ${PASSWORD_MAX} karakter.`
  if (!hasLetter(value) || !hasDigit(value)) return 'Kata sandi harus mengandung huruf dan angka.'
  return undefined
}

function setIfError<T extends string>(errors: Partial<Record<T, string>>, field: T, message: string | undefined) {
  if (message) errors[field] = message
}

// ---------------------------------------------------------------- Registrasi

export interface RegisterFormValues {
  nama: string
  email: string
  noHp: string
  alamat: string
  password: string
  confirmPassword: string
  agreeTerms: boolean
}

export type RegisterField = keyof RegisterFormValues
export type RegisterErrors = Partial<Record<RegisterField, string>>

/** Urutan field untuk menentukan field error pertama yang difokuskan. */
export const REGISTER_FIELD_ORDER: RegisterField[] = [
  'nama',
  'email',
  'noHp',
  'alamat',
  'password',
  'confirmPassword',
  'agreeTerms',
]

export const EMPTY_REGISTER_FORM: RegisterFormValues = {
  nama: '',
  email: '',
  noHp: '',
  alamat: '',
  password: '',
  confirmPassword: '',
  agreeTerms: false,
}

export function validateRegisterForm(values: RegisterFormValues): RegisterErrors {
  const errors: RegisterErrors = {}
  setIfError(errors, 'nama', validateNama(values.nama))
  setIfError(errors, 'email', validateEmail(values.email.trim()))
  setIfError(errors, 'noHp', validatePhone(values.noHp))
  setIfError(errors, 'alamat', validateAlamat(values.alamat))
  setIfError(errors, 'password', validateNewPassword(values.password))

  if (!values.confirmPassword) errors.confirmPassword = 'Ulangi kata sandi.'
  else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = 'Konfirmasi kata sandi tidak cocok.'
  }

  if (!values.agreeTerms) errors.agreeTerms = 'Centang persetujuan untuk melanjutkan.'

  return errors
}

/** Ubah nilai form (string) menjadi body API. Dipanggil setelah validasi lolos. */
export function toRegisterPayload(values: RegisterFormValues): RegisterPayload {
  return {
    nama: values.nama.trim().replace(/\s+/g, ' '),
    email: values.email.trim().toLowerCase(),
    noHp: normalizePhone(values.noHp),
    alamat: values.alamat.trim(),
    password: values.password,
  }
}

export function firstErrorField<T extends string>(order: T[], errors: Partial<Record<T, string>>) {
  return order.find((field) => errors[field] !== undefined)
}

// ---------------------------------------------------------------- Login

export interface LoginFormValues {
  email: string
  password: string
}

export type LoginField = keyof LoginFormValues
export type LoginErrors = Partial<Record<LoginField, string>>

export const LOGIN_FIELD_ORDER: LoginField[] = ['email', 'password']

export const EMPTY_LOGIN_FORM: LoginFormValues = { email: '', password: '' }

/** Sama dengan loginSchema backend: email valid, password minimal 8 karakter. */
export function validateLoginForm(values: LoginFormValues): LoginErrors {
  const errors: LoginErrors = {}
  const emailError = validateEmail(values.email.trim())
  if (emailError) errors.email = emailError

  if (!values.password) errors.password = 'Kata sandi wajib diisi.'
  else if (values.password.length < PASSWORD_MIN) {
    errors.password = `Kata sandi minimal ${PASSWORD_MIN} karakter.`
  }
  return errors
}

export function toLoginPayload(values: LoginFormValues): LoginPayload {
  return { email: values.email.trim().toLowerCase(), password: values.password }
}

// ---------------------------------------------------------------- Profil

/** Form "Informasi Pribadi" + alamat (PUT /profile selalu mengirim ketiganya). */
export interface ProfileFormValues {
  nama: string
  noHp: string
  alamat: string
}

export type ProfileField = keyof ProfileFormValues
export type ProfileErrors = Partial<Record<ProfileField, string>>
export const PROFILE_FIELD_ORDER: ProfileField[] = ['nama', 'noHp', 'alamat']

export function validateProfileForm(values: ProfileFormValues): ProfileErrors {
  const errors: ProfileErrors = {}
  setIfError(errors, 'nama', validateNama(values.nama))
  setIfError(errors, 'noHp', validatePhone(values.noHp))
  setIfError(errors, 'alamat', validateAlamat(values.alamat))
  return errors
}

export function toProfilePayload(values: ProfileFormValues): UpdateProfilePayload {
  return {
    nama: values.nama.trim().replace(/\s+/g, ' '),
    noHp: normalizePhone(values.noHp),
    alamat: values.alamat.trim(),
  }
}

/** true bila isi form berbeda dari data tersimpan (tombol Simpan aktif hanya jika ada perubahan). */
export function isProfileChanged(values: ProfileFormValues, saved: ProfileFormValues): boolean {
  const a = toProfilePayload(values)
  const b = toProfilePayload(saved)
  return a.nama !== b.nama || a.noHp !== b.noHp || a.alamat !== b.alamat
}

// ---------------------------------------------------------------- Ganti kata sandi

export interface PasswordFormValues {
  passwordLama: string
  passwordBaru: string
  konfirmasiPassword: string
}

export type PasswordField = keyof PasswordFormValues
export type PasswordErrors = Partial<Record<PasswordField, string>>
export const PASSWORD_FIELD_ORDER: PasswordField[] = ['passwordLama', 'passwordBaru', 'konfirmasiPassword']
export const EMPTY_PASSWORD_FORM: PasswordFormValues = { passwordLama: '', passwordBaru: '', konfirmasiPassword: '' }

export function validatePasswordForm(values: PasswordFormValues): PasswordErrors {
  const errors: PasswordErrors = {}
  if (!values.passwordLama) errors.passwordLama = 'Kata sandi saat ini wajib diisi.'
  setIfError(errors, 'passwordBaru', validateNewPassword(values.passwordBaru))
  if (!errors.passwordBaru && values.passwordBaru === values.passwordLama) {
    errors.passwordBaru = 'Kata sandi baru harus berbeda dari kata sandi saat ini.'
  }
  if (!values.konfirmasiPassword) errors.konfirmasiPassword = 'Ulangi kata sandi baru.'
  else if (values.konfirmasiPassword !== values.passwordBaru) {
    errors.konfirmasiPassword = 'Konfirmasi kata sandi tidak cocok.'
  }
  return errors
}

/** Body PUT /profile/password (nama field sama dengan backend). */
export function toPasswordPayload(values: PasswordFormValues): ChangePasswordPayload {
  return { ...values }
}

// ---------------------------------------------------------------- Checkout (POST /orders)

export interface CheckoutFormValues {
  metodePengambilan: 'ambil' | 'kirim'
  alamatKirim: string
  catatan: string
}

export type CheckoutField = keyof CheckoutFormValues
export type CheckoutErrors = Partial<Record<CheckoutField, string>>
export const CHECKOUT_FIELD_ORDER: CheckoutField[] = ['metodePengambilan', 'alamatKirim', 'catatan']

export function validateCheckoutForm(values: CheckoutFormValues): CheckoutErrors {
  const errors: CheckoutErrors = {}
  if (values.metodePengambilan === 'kirim') {
    const alamat = values.alamatKirim.trim()
    if (!alamat) errors.alamatKirim = 'Alamat pengiriman wajib diisi.'
    else if (alamat.length > 255) errors.alamatKirim = 'Alamat maksimal 255 karakter.'
  }
  if (values.catatan.trim().length > 255) errors.catatan = 'Catatan maksimal 255 karakter.'
  return errors
}

/** Body POST /orders: alamat hanya dikirim untuk "kirim", catatan kosong tidak dikirim. */
export function toCreateOrderPayload(values: CheckoutFormValues): CreateOrderPayload {
  const catatan = values.catatan.trim()
  return {
    metodePengambilan: values.metodePengambilan,
    ...(values.metodePengambilan === 'kirim' ? { alamatKirim: values.alamatKirim.trim() } : {}),
    ...(catatan ? { catatan } : {}),
  }
}

// ------------------------------------------------------------------ Pembatalan pesanan (FSD-2.7)

export const CANCEL_REASON_MAX = 255
export const CANCEL_OTHER_LABEL = 'Lainnya'

export interface CancelFormValues {
  /** Salah satu pilihan alasan (lib/orders CANCEL_REASONS), '' bila belum dipilih. */
  alasan: string
  /** Keterangan tambahan; wajib (min 3 karakter) bila alasan = "Lainnya". */
  keterangan: string
}

export type CancelField = keyof CancelFormValues
export type CancelErrors = Partial<Record<CancelField, string>>
export const CANCEL_FIELD_ORDER: CancelField[] = ['alasan', 'keterangan']
export const EMPTY_CANCEL_FORM: CancelFormValues = { alasan: '', keterangan: '' }

/** Teks `alasan` yang dikirim ke PATCH /orders/{id}/cancel (backend: 3–255 karakter). */
export function toCancelReason(values: CancelFormValues): string {
  const keterangan = values.keterangan.trim().replace(/\s+/g, ' ')
  if (values.alasan === CANCEL_OTHER_LABEL) return keterangan
  return keterangan ? `${values.alasan}: ${keterangan}` : values.alasan
}

export function validateCancelForm(values: CancelFormValues): CancelErrors {
  const errors: CancelErrors = {}
  const keterangan = values.keterangan.trim()
  if (!values.alasan) errors.alasan = 'Pilih alasan pembatalan.'
  else if (values.alasan === CANCEL_OTHER_LABEL && keterangan.length < 3)
    errors.keterangan = 'Tuliskan alasan pembatalan (minimal 3 karakter).'
  if (!errors.alasan && toCancelReason(values).length > CANCEL_REASON_MAX)
    errors.keterangan = `Alasan maksimal ${CANCEL_REASON_MAX} karakter.`
  return errors
}

// ------------------------------------------------------------------ Lupa & atur ulang kata sandi (FR-021)

/** Form Lupa Kata Sandi: hanya email (backend: email valid, maks 100). */
export function validateForgotEmail(value: string): string | undefined {
  return validateEmail(value.trim())
}

/** Token dari tautan email: 64 karakter heksadesimal (sama dengan regex backend). */
export function isResetTokenFormat(token: string | null | undefined): token is string {
  return typeof token === 'string' && /^[a-f0-9]{64}$/.test(token)
}

export interface ResetPasswordFormValues {
  password: string
  confirmPassword: string
}

export type ResetPasswordField = keyof ResetPasswordFormValues
export type ResetPasswordErrors = Partial<Record<ResetPasswordField, string>>
export const RESET_PASSWORD_FIELD_ORDER: ResetPasswordField[] = ['password', 'confirmPassword']
export const EMPTY_RESET_PASSWORD_FORM: ResetPasswordFormValues = { password: '', confirmPassword: '' }

export function validateResetPasswordForm(values: ResetPasswordFormValues): ResetPasswordErrors {
  const errors: ResetPasswordErrors = {}
  setIfError(errors, 'password', validateNewPassword(values.password))
  if (!values.confirmPassword) errors.confirmPassword = 'Konfirmasi kata sandi wajib diisi.'
  else if (values.confirmPassword !== values.password) errors.confirmPassword = 'Konfirmasi kata sandi tidak cocok.'
  return errors
}

export function toResetPasswordPayload(token: string, values: ResetPasswordFormValues): ResetPasswordPayload {
  return { token, password: values.password, confirmPassword: values.confirmPassword }
}

// ------------------------------------------------------------------ Panel admin (FR-012 s.d. FR-019)

const IMAGE_TYPES = ['image/jpeg', 'image/png']
const IMAGE_EXTENSIONS = /\.(jpe?g|png)$/i

/** Gambar produk/portofolio: JPG, JPEG, PNG dan ≤ maxMb (backend memeriksa ulang isi berkas). */
export function validateImageFile(file: File, maxMb: number): string | undefined {
  if (!IMAGE_TYPES.includes(file.type) && !IMAGE_EXTENSIONS.test(file.name)) {
    return 'Format gambar tidak didukung. Gunakan JPG, JPEG, atau PNG.'
  }
  if (file.size === 0) return 'Berkas gambar kosong.'
  if (file.size > maxMb * 1024 * 1024) return `Ukuran gambar maksimal ${maxMb} MB.`
  return undefined
}

/** Alasan penolakan pembayaran: wajib 3–255 karakter (verifyPaymentSchema). */
export function validateRejectNote(value: string): string | undefined {
  const note = value.trim()
  if (note.length < 3) return 'Tuliskan alasan penolakan (minimal 3 karakter).'
  if (note.length > 255) return 'Alasan maksimal 255 karakter.'
  return undefined
}

/** Catatan opsional (status/verifikasi): maksimal 255 karakter. */
export function validateOptionalNote(value: string): string | undefined {
  return value.trim().length > 255 ? 'Catatan maksimal 255 karakter.' : undefined
}

// --- Produk

export interface ProductFormValues {
  nama: string
  categoryId: string
  subkategori: string
  harga: string
  stok: string
  deskripsi: string
  spesifikasi: string
}

export type ProductField = keyof ProductFormValues | 'gambar'
export type ProductErrors = Partial<Record<ProductField, string>>
export const PRODUCT_FIELD_ORDER: ProductField[] = ['gambar', 'nama', 'categoryId', 'subkategori', 'harga', 'stok', 'deskripsi', 'spesifikasi']
export const EMPTY_PRODUCT_FORM: ProductFormValues = { nama: '', categoryId: '', subkategori: '', harga: '', stok: '', deskripsi: '', spesifikasi: '' }

/** Angka dari input ("15.000" / "15000") → number; NaN bila tidak valid. */
function parseNumber(value: string): number {
  const cleaned = value.trim().replace(/\./g, '').replace(',', '.')
  return cleaned === '' ? Number.NaN : Number(cleaned)
}

/**
 * Aturan productInputSchema: nama 1–100, kategori, harga > 0, stok 0–9999, deskripsi ≤ 500, spesifikasi ≤ 1000.
 * subkategoriOptions: pilihan subkategori kategori terpilih; bila tidak kosong, subkategori wajib dipilih.
 */
export function validateProductForm(
  values: ProductFormValues,
  hasImage: boolean,
  isNew: boolean,
  subkategoriOptions: readonly string[] = [],
): ProductErrors {
  const errors: ProductErrors = {}
  const nama = values.nama.trim()
  if (isNew && !hasImage) errors.gambar = 'Gambar produk wajib diunggah.'
  if (!nama) errors.nama = 'Nama produk wajib diisi.'
  else if (nama.length > 100) errors.nama = 'Nama produk maksimal 100 karakter.'
  if (!values.categoryId) errors.categoryId = 'Pilih kategori.'
  else if (subkategoriOptions.length > 0 && !subkategoriOptions.includes(values.subkategori)) {
    errors.subkategori = 'Pilih subkategori.'
  }
  const harga = parseNumber(values.harga)
  if (!values.harga.trim()) errors.harga = 'Harga wajib diisi.'
  else if (!Number.isFinite(harga) || harga <= 0) errors.harga = 'Harga harus angka lebih dari 0.'
  else if (harga > 9_999_999_999) errors.harga = 'Harga terlalu besar.'
  const stok = parseNumber(values.stok)
  if (!values.stok.trim()) errors.stok = 'Stok wajib diisi.'
  else if (!Number.isInteger(stok) || stok < 0 || stok > 9999) errors.stok = 'Stok berupa bilangan bulat 0–9999.'
  if (values.deskripsi.trim().length > 500) errors.deskripsi = 'Deskripsi maksimal 500 karakter.'
  if (values.spesifikasi.trim().length > 1000) errors.spesifikasi = 'Spesifikasi maksimal 1000 karakter.'
  return errors
}

export function toProductPayload(values: ProductFormValues): ProductPayload {
  return {
    nama: values.nama.trim(),
    categoryId: Number(values.categoryId),
    subkategori: values.subkategori.trim() || null,
    harga: parseNumber(values.harga),
    stok: parseNumber(values.stok),
    deskripsi: values.deskripsi.trim() || null,
    spesifikasi: values.spesifikasi.trim() || null,
  }
}

// --- Portofolio

export interface PortfolioFormValues {
  judul: string
  categoryId: string
  deskripsi: string
}

export type PortfolioField = keyof PortfolioFormValues | 'gambar'
export type PortfolioErrors = Partial<Record<PortfolioField, string>>
export const PORTFOLIO_FIELD_ORDER: PortfolioField[] = ['gambar', 'judul', 'categoryId', 'deskripsi']
export const EMPTY_PORTFOLIO_FORM: PortfolioFormValues = { judul: '', categoryId: '', deskripsi: '' }

/** Aturan portfolioInputSchema: judul 1–100, kategori, deskripsi ≤ 500; gambar wajib saat tambah. */
export function validatePortfolioForm(values: PortfolioFormValues, hasImage: boolean, isNew: boolean): PortfolioErrors {
  const errors: PortfolioErrors = {}
  const judul = values.judul.trim()
  if (isNew && !hasImage) errors.gambar = 'Gambar karya wajib diunggah.'
  if (!judul) errors.judul = 'Judul karya wajib diisi.'
  else if (judul.length > 100) errors.judul = 'Judul maksimal 100 karakter.'
  if (!values.categoryId) errors.categoryId = 'Pilih kategori.'
  if (values.deskripsi.trim().length > 500) errors.deskripsi = 'Deskripsi maksimal 500 karakter.'
  return errors
}

export function toPortfolioPayload(values: PortfolioFormValues): PortfolioPayload {
  return { judul: values.judul.trim(), categoryId: Number(values.categoryId), deskripsi: values.deskripsi.trim() || null }
}

// --- Kategori

/** Aturan categoryInputSchema: nama 1–100, deskripsi ≤ 255. */
export function validateCategoryName(value: string): string | undefined {
  const nama = value.trim()
  if (!nama) return 'Nama kategori wajib diisi.'
  if (nama.length > 100) return 'Nama kategori maksimal 100 karakter.'
  return undefined
}

export function toCategoryPayload(nama: string, deskripsi: string): CategoryPayload {
  return { nama: nama.trim(), deskripsi: deskripsi.trim() || null }
}

// ------------------------------------------------------------------ Super admin (FR-016, FR-017, FR-018)

/** Alasan blokir / aktifkan / hapus akun: wajib 3–255 karakter (alasanSchema di adminValidator.ts). */
export function validateStatusReason(value: string): string | undefined {
  const alasan = value.trim()
  if (alasan.length < 3) return 'Tuliskan alasan (minimal 3 karakter). Alasan tercatat di log aktivitas.'
  if (alasan.length > 255) return 'Alasan maksimal 255 karakter.'
  return undefined
}

/** Alamat staf boleh kosong (nullable), maksimal 255 karakter. */
function validateOptionalAlamat(value: string): string | undefined {
  return value.trim().length > 255 ? 'Alamat maksimal 255 karakter.' : undefined
}

// --- Tambah admin (POST /admin/users)

export interface CreateAdminFormValues {
  nama: string
  email: string
  noHp: string
  alamat: string
  password: string
  konfirmasiPassword: string
}

export type CreateAdminField = keyof CreateAdminFormValues
export type CreateAdminErrors = Partial<Record<CreateAdminField, string>>
export const CREATE_ADMIN_FIELD_ORDER: CreateAdminField[] = ['nama', 'email', 'noHp', 'alamat', 'password', 'konfirmasiPassword']
export const EMPTY_CREATE_ADMIN_FORM: CreateAdminFormValues = { nama: '', email: '', noHp: '', alamat: '', password: '', konfirmasiPassword: '' }

/** Aturan adminCreateUserSchema: nama, email ≤ 100, no. HP 08/+628, alamat opsional ≤ 255, sandi 8–72 huruf+angka. */
export function validateCreateAdminForm(values: CreateAdminFormValues): CreateAdminErrors {
  const errors: CreateAdminErrors = {}
  setIfError(errors, 'nama', validateNama(values.nama))
  setIfError(errors, 'email', validateEmail(values.email.trim()))
  setIfError(errors, 'noHp', validatePhone(values.noHp))
  setIfError(errors, 'alamat', validateOptionalAlamat(values.alamat))
  setIfError(errors, 'password', validateNewPassword(values.password))
  if (!values.konfirmasiPassword) errors.konfirmasiPassword = 'Ulangi kata sandi.'
  else if (values.konfirmasiPassword !== values.password) errors.konfirmasiPassword = 'Konfirmasi kata sandi tidak sama.'
  return errors
}

/** Body POST /admin/users (strict: tanpa konfirmasi sandi). */
export function toCreateAdminPayload(values: CreateAdminFormValues): CreateAdminPayload {
  return {
    nama: values.nama.trim(),
    email: values.email.trim().toLowerCase(),
    noHp: normalizePhone(values.noHp),
    alamat: values.alamat.trim() || null,
    password: values.password,
  }
}

// --- Ubah akun admin / super admin (PUT /admin/users/{id})

export interface EditAccountFormValues {
  nama: string
  noHp: string
  alamat: string
  /** Kosong = kata sandi tidak diubah. */
  password: string
  role: StaffRole
  emailVerifikasi: string
  passwordVerifikasi: string
}

export type EditAccountField = keyof EditAccountFormValues
export type EditAccountErrors = Partial<Record<EditAccountField, string>>
export const EDIT_ACCOUNT_FIELD_ORDER: EditAccountField[] = ['nama', 'noHp', 'alamat', 'password', 'role', 'emailVerifikasi', 'passwordVerifikasi']

export function accountToEditForm(account: AdminAccount): EditAccountFormValues {
  return {
    nama: account.nama,
    noHp: account.noHp ?? '',
    alamat: account.alamat ?? '',
    password: '',
    role: account.role === 'super_admin' ? 'super_admin' : 'admin',
    emailVerifikasi: '',
    passwordVerifikasi: '',
  }
}

/** Hanya field yang berubah (backend menolak bila tidak ada perubahan; log mencatat kolom yang diubah). */
function changedAccountFields(values: EditAccountFormValues, original: AdminAccount) {
  const changes: Omit<UpdateAccountPayload, 'emailVerifikasi' | 'passwordVerifikasi'> = {}
  const nama = values.nama.trim()
  const noHp = normalizePhone(values.noHp)
  const alamat = values.alamat.trim()
  if (nama !== original.nama) changes.nama = nama
  if (noHp !== (original.noHp ?? '')) changes.noHp = noHp
  if (alamat !== (original.alamat ?? '')) changes.alamat = alamat || null
  if (values.password) changes.password = values.password
  if (values.role !== original.role) changes.role = values.role
  return changes
}

/** false bila tidak ada satu pun data yang berubah (tombol simpan tidak perlu memanggil backend). */
export function hasAccountChanges(values: EditAccountFormValues, original: AdminAccount): boolean {
  return Object.keys(changedAccountFields(values, original)).length > 0
}

export function validateEditAccountForm(values: EditAccountFormValues): EditAccountErrors {
  const errors: EditAccountErrors = {}
  setIfError(errors, 'nama', validateNama(values.nama))
  setIfError(errors, 'noHp', validatePhone(values.noHp))
  setIfError(errors, 'alamat', validateOptionalAlamat(values.alamat))
  if (values.password) setIfError(errors, 'password', validateNewPassword(values.password))
  if (!values.emailVerifikasi.trim()) errors.emailVerifikasi = 'Isi email akun Super Admin Anda.'
  if (!values.passwordVerifikasi) errors.passwordVerifikasi = 'Isi kata sandi akun Super Admin Anda.'
  return errors
}

export function toUpdateAccountPayload(values: EditAccountFormValues, original: AdminAccount): UpdateAccountPayload {
  return {
    ...changedAccountFields(values, original),
    emailVerifikasi: values.emailVerifikasi.trim().toLowerCase(),
    passwordVerifikasi: values.passwordVerifikasi,
  }
}

// --- Filter log aktivitas (GET /admin/logs)

/** tanggal_akhir tidak boleh sebelum tanggal_mulai (refine adminLogsQuerySchema). */
export function validateLogDateRange(start: string, end: string): string | undefined {
  if (start && end && end < start) return 'Tanggal akhir tidak boleh sebelum tanggal mulai.'
  return undefined
}
