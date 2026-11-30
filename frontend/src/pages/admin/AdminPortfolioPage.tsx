import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
  ADMIN_CARD,
  ADMIN_PRIMARY_BUTTON,
  ADMIN_SECONDARY_BUTTON,
  AdminNotice,
  AdminPageHeader,
  AdminSearch,
} from '../../components/admin/AdminUi'
import { CategoryManager } from '../../components/admin/CategoryManager'
import { ImagePicker } from '../../components/admin/ImagePicker'
import { BusyLabel, FormFeedback } from '../../components/FormFeedback'
import { Icon } from '../../components/Icon'
import { Modal } from '../../components/Modal'
import { Pagination } from '../../components/Pagination'
import { useApiData } from '../../hooks/useApiData'
import { MAX_PORTFOLIO_IMAGE_MB } from '../../lib/admin'
import { adminPortfolioApi } from '../../lib/adminApi'
import { catalogApi, portfolioApi } from '../../lib/api'
import { toApiError } from '../../lib/errors'
import {
  EMPTY_PORTFOLIO_FORM,
  PORTFOLIO_FIELD_ORDER,
  firstErrorField,
  toPortfolioPayload,
  validatePortfolioForm,
} from '../../lib/validation'
import type { PortfolioErrors, PortfolioField, PortfolioFormValues } from '../../lib/validation'
import type { Portfolio } from '../../types/portfolio'

/*
 * Kelola Portofolio (admin & super_admin; SRS FR-012). TERSAMBUNG KE BACKEND.
 *   Daftar  : GET /portfolios?category=&page=&per_page=8 (publik; pencarian judul hanya pada halaman yang tampil,
 *             backend tidak punya parameter search untuk portofolio)
 *   Angka   : meta.total + GET /categories
 *   Simpan  : POST /portfolios (gambar wajib) / PUT /portfolios/{id} (gambar opsional), multipart
 *             judul 1–100, kategori, deskripsi ≤ 500, gambar JPG/PNG ≤ 10 MB (415 ERR-UGP-01, 413 ERR-UGP-02, 503 ERR-UGP-03)
 *   Hapus   : DELETE /portfolios/{id}
 * Catatan: backend tidak punya status tampil/draf untuk portofolio → semua karya yang tersimpan langsung tampil.
 */

const PER_PAGE = 8
const FIELD_CLASS =
  'w-full rounded-xl border bg-surface-container-lowest px-3 text-body-md text-on-surface outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20'

function toForm(portfolio: Portfolio): PortfolioFormValues {
  return { judul: portfolio.judul, categoryId: String(portfolio.categoryId), deskripsi: portfolio.deskripsi ?? '' }
}

function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className="text-label-md text-on-surface">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-body-sm text-error">
          {error}
        </p>
      ) : (
        hint && <p className="text-body-sm text-on-surface-variant">{hint}</p>
      )}
    </div>
  )
}

export function AdminPortfolioPage() {
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<number | null>(null)
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const refresh = () => setRefreshKey((key) => key + 1)

  const categories = useApiData(() => catalogApi.categories(), [refreshKey])
  const portfolios = useApiData(
    () => portfolioApi.list({ category: categoryFilter, page, per_page: PER_PAGE }),
    [categoryFilter, page, refreshKey],
  )

  // Editor (selalu tampil di kanan: mode tambah atau ubah)
  const [editing, setEditing] = useState<Portfolio | null>(null)
  const [values, setValues] = useState<PortfolioFormValues>(EMPTY_PORTFOLIO_FORM)
  const [image, setImage] = useState<File | null>(null)
  const [errors, setErrors] = useState<PortfolioErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const [toDelete, setToDelete] = useState<Portfolio | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [isCategoryOpen, setIsCategoryOpen] = useState(false)

  const keyword = search.trim().toLowerCase()
  const list = (portfolios.data?.data ?? []).filter(
    (item) => !keyword || item.judul.toLowerCase().includes(keyword) || (item.deskripsi ?? '').toLowerCase().includes(keyword),
  )
  const total = portfolios.data?.meta.total

  function startEdit(portfolio: Portfolio | null) {
    setEditing(portfolio)
    setValues(portfolio ? toForm(portfolio) : EMPTY_PORTFOLIO_FORM)
    setImage(null)
    setErrors({})
    setFormError(null)
    setSuccess(null)
    window.setTimeout(() => {
      const editor = document.getElementById('editor-portofolio')
      editor?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      document.getElementById('portofolio-judul')?.focus({ preventScroll: true })
    }, 50)
  }

  function update(field: keyof PortfolioFormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
    setFormError(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving) return
    const isNew = editing === null
    const nextErrors = validatePortfolioForm(values, image !== null, isNew)
    setErrors(nextErrors)
    const first = firstErrorField(PORTFOLIO_FIELD_ORDER, nextErrors)
    if (first) {
      document.getElementById(first === 'gambar' ? 'editor-portofolio' : `portofolio-${first}`)?.focus()
      return
    }
    setIsSaving(true)
    setFormError(null)
    setSuccess(null)
    try {
      const payload = toPortfolioPayload(values)
      const saved = isNew ? await adminPortfolioApi.create(payload, image as File) : await adminPortfolioApi.update(editing.id, payload, image)
      setSuccess(isNew ? `Karya "${saved.judul}" ditambahkan ke Portofolio.` : `Perubahan "${saved.judul}" disimpan.`)
      setEditing(saved)
      setValues(toForm(saved))
      setImage(null)
      refresh()
    } catch (caught) {
      const apiError = toApiError(caught)
      const fieldErrors: PortfolioErrors = {}
      for (const detail of apiError.details) {
        if ((PORTFOLIO_FIELD_ORDER as string[]).includes(detail.field)) fieldErrors[detail.field as PortfolioField] = detail.message
      }
      if (['ERR-UGP-01', 'ERR-UGP-02'].includes(apiError.code)) fieldErrors.gambar = apiError.message
      if (Object.keys(fieldErrors).length > 0) setErrors(fieldErrors)
      else setFormError(apiError.message)
    } finally {
      setIsSaving(false)
    }
  }

  async function confirmDelete() {
    if (!toDelete) return
    setIsDeleting(true)
    setDeleteError(null)
    try {
      await adminPortfolioApi.remove(toDelete.id)
      setSuccess(`"${toDelete.judul}" dihapus dari Portofolio.`)
      if (editing?.id === toDelete.id) {
        setEditing(null)
        setValues(EMPTY_PORTFOLIO_FORM)
        setImage(null)
      }
      setToDelete(null)
      // Halaman terakhir kosong setelah dihapus → mundur satu halaman.
      if (list.length === 1 && page > 1) setPage(page - 1)
      refresh()
    } catch (caught) {
      setDeleteError(toApiError(caught).message)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-7">
      <AdminPageHeader
        eyebrow="Galeri Karya"
        title="Kelola Portofolio"
        description="Tambah karya lewat form di sebelah kanan, atau pilih karya untuk diubah/dihapus. Perubahan langsung tampil di halaman Portofolio pelanggan."
      />

      <div className="flex flex-wrap gap-2" aria-label="Ringkasan portofolio">
        <span className="rounded-full bg-primary-fixed/50 px-3 py-1 text-label-sm font-semibold text-primary">
          {total ?? '–'} karya{categoryFilter ? ' di kategori ini' : ''}
        </span>
        <span className="rounded-full bg-secondary-container/30 px-3 py-1 text-label-sm font-semibold text-secondary">
          {categories.data?.length ?? '–'} kategori
        </span>
        <span className="rounded-full bg-surface-container-high px-3 py-1 text-label-sm font-semibold text-on-surface-variant">
          Semua karya langsung tampil
        </span>
      </div>

      <FormFeedback success={editing === null && !isSaving ? success : null} />

      <div className="flex flex-col items-start gap-6 xl:flex-row">
        {/* Kiri: kumpulan karya */}
        <section aria-labelledby="karya-heading" className="flex w-full min-w-0 flex-1 flex-col gap-4">
          <h2 id="karya-heading" className="sr-only">
            Daftar Karya
          </h2>
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <AdminSearch id="cari-karya" value={search} onChange={setSearch} placeholder="Cari judul karya" />
            <label htmlFor="filter-kategori-karya" className="flex items-center gap-2">
              <span className="text-label-md text-on-surface-variant">Kategori</span>
              <select
                id="filter-kategori-karya"
                value={categoryFilter ?? ''}
                onChange={(event) => {
                  setCategoryFilter(event.target.value ? Number(event.target.value) : null)
                  setPage(1)
                }}
                className="h-11 rounded-xl border border-outline-variant bg-surface-container-lowest px-3 text-body-md text-on-surface"
              >
                <option value="">Semua</option>
                {(categories.data ?? []).map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.nama}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" onClick={() => setIsCategoryOpen(true)} className={ADMIN_SECONDARY_BUTTON}>
              <Icon name="category" className="text-[18px]" />
              Kelola Kategori
            </button>
          </div>

          {portfolios.isLoading && !portfolios.data ? (
            <p className={`${ADMIN_CARD} p-8 text-center text-body-md text-on-surface-variant`}>Memuat karya…</p>
          ) : portfolios.error ? (
            <div className={`${ADMIN_CARD} flex flex-col items-start gap-3 p-6`}>
              <FormFeedback error={portfolios.error} />
              <button type="button" onClick={refresh} className={ADMIN_SECONDARY_BUTTON}>
                <Icon name="refresh" className="text-[18px]" />
                Coba Lagi
              </button>
            </div>
          ) : list.length === 0 ? (
            <div className={`${ADMIN_CARD} flex flex-col items-center gap-3 p-10 text-center`}>
              <Icon name="photo_library" className="text-[40px] text-outline" />
              <p className="text-body-md text-on-surface-variant">
                {keyword ? 'Tidak ada karya yang cocok di halaman ini.' : 'Belum ada karya. Isi form "Tambah Karya Baru" untuk mengunggah foto pertama.'}
              </p>
            </div>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {list.map((item) => {
                const isActive = editing?.id === item.id
                return (
                  <li
                    key={item.id}
                    className={`${ADMIN_CARD} flex flex-col gap-3 p-3.5 transition-all ${isActive ? 'border-primary-container ring-2 ring-primary-container/30' : ''}`}
                  >
                    <div className="aspect-[16/9] overflow-hidden rounded-xl bg-surface-container">
                      {item.fotoUrl ? (
                        <img src={item.fotoUrl} alt={item.judul} loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        <span className="flex h-full items-center justify-center">
                          <Icon name="image" className="text-[32px] text-outline" />
                        </span>
                      )}
                    </div>
                    <div className="flex min-w-0 flex-col gap-1">
                      <p className="truncate text-label-lg text-on-surface" title={item.judul}>
                        {item.judul}
                      </p>
                      <p className="line-clamp-2 min-h-[2.5em] text-body-sm text-on-surface-variant">{item.deskripsi || 'Tanpa deskripsi.'}</p>
                    </div>
                    <div className="mt-auto flex items-center justify-between gap-2">
                      <span className="truncate rounded-full bg-secondary-container/30 px-2.5 py-1 text-label-sm font-semibold text-secondary">
                        {item.namaKategori}
                      </span>
                      <span className="flex shrink-0 gap-3">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          aria-label={`Ubah ${item.judul}`}
                          className="inline-flex items-center gap-1 text-label-md text-primary-container hover:underline"
                        >
                          <Icon name="edit" className="text-[16px]" />
                          Ubah
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setToDelete(item)
                            setDeleteError(null)
                          }}
                          aria-label={`Hapus ${item.judul}`}
                          className="inline-flex items-center gap-1 text-label-md text-error hover:underline"
                        >
                          <Icon name="delete" className="text-[16px]" />
                          Hapus
                        </button>
                      </span>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          {portfolios.data && portfolios.data.meta.last_page > 1 && (
            <Pagination meta={portfolios.data.meta} itemLabel="karya" onPageChange={setPage} />
          )}
          {keyword && <p className="text-body-sm text-on-surface-variant">Pencarian hanya pada karya di halaman ini.</p>}
        </section>

        {/* Kanan: editor */}
        <section
          id="editor-portofolio"
          tabIndex={-1}
          aria-labelledby="editor-karya-heading"
          className={`${ADMIN_CARD} w-full shrink-0 scroll-mt-24 p-5 outline-none sm:p-6 xl:sticky xl:top-24 xl:w-[420px]`}
        >
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 id="editor-karya-heading" className="text-headline-sm text-on-surface">
              {editing ? 'Ubah Karya' : 'Tambah Karya Baru'}
            </h2>
            {editing && (
              <button type="button" onClick={() => startEdit(null)} className="text-label-md text-primary-container hover:underline">
                + Karya Baru
              </button>
            )}
          </div>
          <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
            <ImagePicker
              label="Foto Karya *"
              currentUrl={editing?.fotoUrl ?? null}
              file={image}
              onChange={(file) => {
                setImage(file)
                setErrors((current) => ({ ...current, gambar: undefined }))
              }}
              maxMb={MAX_PORTFOLIO_IMAGE_MB}
              error={errors.gambar}
              onError={(message) => setErrors((current) => ({ ...current, gambar: message }))}
            />
            <Field id="portofolio-judul" label="Judul Karya *" error={errors.judul}>
              <input
                id="portofolio-judul"
                value={values.judul}
                maxLength={100}
                onChange={(event) => update('judul', event.target.value)}
                aria-invalid={errors.judul ? true : undefined}
                placeholder="Contoh: Wisuda Keluarga Santoso"
                className={`${FIELD_CLASS} h-12 ${errors.judul ? 'border-error' : 'border-outline-variant'}`}
              />
            </Field>
            <Field id="portofolio-categoryId" label="Kategori *" error={errors.categoryId}>
              <select
                id="portofolio-categoryId"
                value={values.categoryId}
                onChange={(event) => update('categoryId', event.target.value)}
                aria-invalid={errors.categoryId ? true : undefined}
                className={`${FIELD_CLASS} h-12 ${errors.categoryId ? 'border-error' : 'border-outline-variant'}`}
              >
                <option value="">Pilih kategori</option>
                {(categories.data ?? []).map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.nama}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="portofolio-deskripsi" label="Deskripsi" error={errors.deskripsi} hint={`${values.deskripsi.length}/500 • tampil di bawah foto`}>
              <textarea
                id="portofolio-deskripsi"
                rows={4}
                maxLength={500}
                value={values.deskripsi}
                onChange={(event) => update('deskripsi', event.target.value)}
                placeholder="Cerita singkat sesi foto, lokasi, atau konsepnya."
                className={`${FIELD_CLASS} py-2.5 ${errors.deskripsi ? 'border-error' : 'border-outline-variant'}`}
              />
            </Field>
            <FormFeedback error={formError} success={editing !== null ? success : null} />
            <div className="flex flex-wrap gap-3">
              <button type="submit" disabled={isSaving} aria-busy={isSaving} className={ADMIN_PRIMARY_BUTTON}>
                <BusyLabel busy={isSaving} idle={editing ? 'Simpan Perubahan' : 'Simpan Karya'} busyText="Menyimpan…" />
              </button>
              <button type="button" onClick={() => startEdit(null)} disabled={isSaving} className={ADMIN_SECONDARY_BUTTON}>
                {editing ? 'Batal' : 'Kosongkan'}
              </button>
            </div>
            <AdminNotice title="Langsung tampil di Portofolio">
              Foto baru menggantikan foto lama. Gunakan foto yang sudah mendapat izin pelanggan untuk dipublikasikan.
            </AdminNotice>
          </form>
        </section>
      </div>

      <Modal
        open={toDelete !== null}
        onClose={() => !isDeleting && setToDelete(null)}
        eyebrow="Hapus Karya"
        title={`Hapus "${toDelete?.judul ?? ''}"?`}
        footer={
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setToDelete(null)} disabled={isDeleting} className={ADMIN_SECONDARY_BUTTON}>
              Batal
            </button>
            <button type="button" onClick={confirmDelete} disabled={isDeleting} className={`${ADMIN_PRIMARY_BUTTON} bg-error hover:bg-error`}>
              <BusyLabel busy={isDeleting} idle="Ya, Hapus" busyText="Menghapus…" />
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-3 text-body-md text-on-surface-variant">
          <p>Karya dan fotonya akan dihapus permanen dari Portofolio.</p>
          <FormFeedback error={deleteError} />
        </div>
      </Modal>

      <CategoryManager
        open={isCategoryOpen}
        onClose={() => setIsCategoryOpen(false)}
        categories={categories.data ?? []}
        onChanged={refresh}
      />
    </div>
  )
}
