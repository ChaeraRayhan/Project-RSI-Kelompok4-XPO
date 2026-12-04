import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
  ADMIN_CARD,
  ADMIN_PRIMARY_BUTTON,
  ADMIN_SECONDARY_BUTTON,
  AdminNotice,
  AdminPageHeader,
  AdminSearch,
  MetricCard,
} from '../../components/admin/AdminUi'
import { CategoryManager } from '../../components/admin/CategoryManager'
import { ImagePicker } from '../../components/admin/ImagePicker'
import { BusyLabel, FormFeedback } from '../../components/FormFeedback'
import { Icon } from '../../components/Icon'
import { Modal } from '../../components/Modal'
import { Pagination } from '../../components/Pagination'
import { useApiData } from '../../hooks/useApiData'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { LOW_STOCK_THRESHOLD, MAX_PRODUCT_IMAGE_MB } from '../../lib/admin'
import { adminProductApi } from '../../lib/adminApi'
import { catalogApi } from '../../lib/api'
import { toApiError } from '../../lib/errors'
import { formatRupiah } from '../../lib/format'
import { deriveSubcategory, subcategoriesFor } from '../../lib/subcategories'
import {
  EMPTY_PRODUCT_FORM,
  PRODUCT_FIELD_ORDER,
  firstErrorField,
  toProductPayload,
  validateProductForm,
} from '../../lib/validation'
import type { ProductErrors, ProductField, ProductFormValues } from '../../lib/validation'
import type { Product } from '../../types/catalog'

/*
 * Kelola Katalog (admin & super_admin; SRS FR-013). TERSAMBUNG KE BACKEND.
 *   Daftar  : GET /products?search=&category=&page=&per_page=10 (hanya produk aktif)
 *   Angka   : GET /products?per_page=100 (total, stok menipis ≤ 5, stok habis), GET /categories
 *   Simpan  : POST /products (gambar wajib) / PUT /products/{id} (gambar opsional), multipart
 *             nama 1–100 (unik, 409 ERR-CNF-01), kategori, harga > 0, stok 0–9999, deskripsi ≤ 500, spesifikasi ≤ 1000
 *             gambar JPG/PNG ≤ 2 MB (415 ERR-UGP-01, 413 ERR-UGP-02, 503 ERR-UGP-03)
 *   Hapus   : DELETE /products/{id} (diarsipkan bila sudah pernah dipesan)
 *   Kategori: Kelola Kategori (POST/PUT/DELETE /categories)
 */

const PER_PAGE = 10
const FIELD_CLASS =
  'w-full rounded-xl border bg-surface-container-lowest px-3 text-body-md text-on-surface outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20'

function toForm(product: Product): ProductFormValues {
  return {
    nama: product.nama,
    categoryId: String(product.categoryId),
    subkategori: product.subkategori ?? '',
    harga: product.harga !== null ? String(product.harga) : '',
    stok: String(product.stok),
    deskripsi: product.deskripsi ?? '',
    spesifikasi: product.spesifikasi ?? '',
  }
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

export function AdminCatalogPage() {
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search.trim(), 400)
  const [categoryFilter, setCategoryFilter] = useState<number | null>(null)
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const refresh = () => setRefreshKey((key) => key + 1)

  const categories = useApiData(() => catalogApi.categories(), [refreshKey])
  const overview = useApiData(() => adminProductApi.list({ per_page: 100 }), [refreshKey])
  const products = useApiData(
    () => adminProductApi.list({ search: debouncedSearch, category: categoryFilter, page, per_page: PER_PAGE }),
    [debouncedSearch, categoryFilter, page, refreshKey],
  )

  // Editor
  const [editing, setEditing] = useState<Product | null>(null)
  const [isEditorOpen, setIsEditorOpen] = useState(false)
  const [values, setValues] = useState<ProductFormValues>(EMPTY_PRODUCT_FORM)
  const [image, setImage] = useState<File | null>(null)
  const [errors, setErrors] = useState<ProductErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  /** Baris yang baru disimpan disorot sebentar (pengganti teks "… disimpan"). */
  const [savedId, setSavedId] = useState<number | null>(null)

  const [toDelete, setToDelete] = useState<Product | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [isCategoryOpen, setIsCategoryOpen] = useState(false)

  const categoryName = (id: number) => categories.data?.find((category) => category.id === id)?.nama ?? '—'
  // Pilihan subkategori untuk kategori yang dipilih di form (kosong = kategori tanpa subkategori).
  const subkategoriOptions = values.categoryId ? subcategoriesFor(categoryName(Number(values.categoryId))) : []
  const allProducts = overview.data?.data ?? []
  const lowStock = allProducts.filter((product) => product.stok > 0 && product.stok <= LOW_STOCK_THRESHOLD).length
  const outOfStock = allProducts.filter((product) => product.stok === 0).length

  function openEditor(product: Product | null) {
    setEditing(product)
    setValues(product ? toForm(product) : EMPTY_PRODUCT_FORM)
    setImage(null)
    setErrors({})
    setFormError(null)
    setSuccess(null)
    setIsEditorOpen(true)
    window.setTimeout(() => document.getElementById('editor-produk')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  function update(field: keyof ProductFormValues, value: string) {
    setValues((current) => {
      const next = { ...current, [field]: value }
      if (field === 'nama' || field === 'categoryId') {
        // Subkategori otomatis dari nama produk (mis. "Album Magnetik Full Cover" → Album Magnetik),
        // selama admin belum memilih sendiri (masih kosong atau masih hasil tebakan sebelumnya).
        const previousGuess = deriveSubcategory(categoryName(Number(current.categoryId)), current.nama) ?? ''
        const options = subcategoriesFor(categoryName(Number(next.categoryId)))
        if (next.subkategori === '' || next.subkategori === previousGuess || !options.includes(next.subkategori)) {
          next.subkategori = deriveSubcategory(categoryName(Number(next.categoryId)), next.nama) ?? ''
        }
      }
      return next
    })
    setErrors((current) => ({ ...current, [field]: undefined, ...(field === 'categoryId' ? { subkategori: undefined } : {}) }))
    setFormError(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving) return
    const isNew = editing === null
    const nextErrors = validateProductForm(values, image !== null, isNew, subkategoriOptions)
    setErrors(nextErrors)
    const first = firstErrorField(PRODUCT_FIELD_ORDER, nextErrors)
    if (first) {
      document.getElementById(first === 'gambar' ? 'editor-produk' : `produk-${first}`)?.focus()
      return
    }
    setIsSaving(true)
    setFormError(null)
    setSuccess(null)
    try {
      const payload = toProductPayload(values)
      const saved = isNew ? await adminProductApi.create(payload, image as File) : await adminProductApi.update(editing.id, { ...payload, stokAwal: editing.stok }, image)
      // Berhasil → editor ditutup, form dikosongkan, daftar dimuat ulang, dan baris produk itu disorot sebentar.
      setIsEditorOpen(false)
      setEditing(null)
      setValues(EMPTY_PRODUCT_FORM)
      setImage(null)
      setSavedId(saved.id)
      window.setTimeout(() => setSavedId((current) => (current === saved.id ? null : current)), 2500)
      refresh()
      window.setTimeout(() => document.getElementById('produk-heading')?.parentElement?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
    } catch (caught) {
      const apiError = toApiError(caught)
      const fieldErrors: ProductErrors = {}
      for (const detail of apiError.details) {
        if ((PRODUCT_FIELD_ORDER as string[]).includes(detail.field)) fieldErrors[detail.field as ProductField] = detail.message
      }
      if (apiError.code === 'ERR-STK-01' && editing) {
        fieldErrors.stok = apiError.message
        // Stok terbaru menjadi patokan simpan berikutnya; angka yang diketik admin tidak diubah.
        const fresh = await catalogApi.product(editing.id).catch(() => null)
        if (fresh) setEditing(fresh)
        refresh()
      }
      if (apiError.code === 'ERR-CNF-01') fieldErrors.nama = apiError.message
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
      await adminProductApi.remove(toDelete.id)
      setSuccess(`"${toDelete.nama}" dihapus dari katalog.`)
      if (editing?.id === toDelete.id) setIsEditorOpen(false)
      setToDelete(null)
      refresh()
    } catch (caught) {
      setDeleteError(toApiError(caught).message)
    } finally {
      setIsDeleting(false)
    }
  }

  const list = products.data?.data ?? []

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-7">
      <AdminPageHeader
        eyebrow="Katalog Produk"
        title="Kelola Katalog"
        description="Atur gambar, harga, stok, dan deskripsi produk yang tampil di halaman Katalog pelanggan."
        action={
          <button type="button" onClick={() => openEditor(null)} className={ADMIN_PRIMARY_BUTTON}>
            <Icon name="add" className="text-[20px]" />
            Tambah Produk
          </button>
        }
      />

      <section aria-label="Ringkasan katalog" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <MetricCard label="Produk Aktif" value={overview.data?.meta.total ?? '–'} context="Tampil di Katalog" icon="inventory_2" />
        <MetricCard label="Kategori" value={categories.data?.length ?? '–'} context="Dipakai Katalog & Portofolio" icon="category" />
        <MetricCard label="Stok Menipis" value={overview.data ? lowStock : '–'} context={`Sisa 1–${LOW_STOCK_THRESHOLD}`} icon="trending_down" />
        <MetricCard label="Stok Habis" value={overview.data ? outOfStock : '–'} context="Tidak bisa dipesan" icon="remove_shopping_cart" />
      </section>

      <FormFeedback success={!isEditorOpen ? success : null} />

      <section aria-labelledby="produk-heading" className="flex flex-col gap-4">
        <h2 id="produk-heading" className="sr-only">
          Daftar Produk
        </h2>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <AdminSearch
            id="cari-produk"
            value={search}
            onChange={(value) => {
              setSearch(value)
              setPage(1)
            }}
            placeholder="Cari nama produk"
          />
          <label htmlFor="filter-kategori" className="flex items-center gap-2">
            <span className="text-label-md text-on-surface-variant">Kategori</span>
            <select
              id="filter-kategori"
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

        <div className={`${ADMIN_CARD} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-body-sm">
              <thead className="bg-surface-container text-label-sm tracking-wide text-on-surface-variant uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3">Produk</th>
                  <th scope="col" className="px-4 py-3">Kategori</th>
                  <th scope="col" className="px-4 py-3">Subkategori</th>
                  <th scope="col" className="px-4 py-3 text-right">Harga</th>
                  <th scope="col" className="px-4 py-3 text-right">Stok</th>
                  <th scope="col" className="px-4 py-3">Deskripsi</th>
                  <th scope="col" className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {products.isLoading && !products.data ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-on-surface-variant">
                      Memuat produk…
                    </td>
                  </tr>
                ) : products.error ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-6">
                      <FormFeedback error={products.error} />
                    </td>
                  </tr>
                ) : list.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-on-surface-variant">
                      {debouncedSearch || categoryFilter ? 'Tidak ada produk yang cocok.' : 'Belum ada produk. Tekan "Tambah Produk".'}
                    </td>
                  </tr>
                ) : (
                  list.map((product, index) => (
                    <tr
                      key={product.id}
                      className={`border-t border-outline-variant/40 transition-colors duration-700 ${
                        savedId === product.id
                          ? 'bg-secondary-container/40'
                          : editing?.id === product.id && isEditorOpen
                            ? 'bg-primary-fixed/25'
                            : index % 2 === 1
                              ? 'bg-surface-container-low/40'
                              : ''
                      }`}
                    >
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-3">
                          <span className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-surface-container">
                            {product.fotoUrl ? (
                              <img src={product.fotoUrl} alt="" className="h-full w-full object-cover" />
                            ) : (
                              <Icon name="image" className="m-2.5 text-[22px] text-outline" />
                            )}
                          </span>
                          <span className="font-semibold text-on-surface">{product.nama}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-on-surface">{categoryName(product.categoryId)}</td>
                      {/* Kategori tanpa subkategori (Cetak Foto, Stiker, Pas Foto) → tampil nama kategorinya. */}
                      <td className="px-4 py-3 text-on-surface">{product.subkategori ?? categoryName(product.categoryId)}</td>
                      <td className="px-4 py-3 text-right text-on-surface">{product.harga !== null ? formatRupiah(product.harga) : '—'}</td>
                      <td className="px-4 py-3 text-right">
                        <span
                          className={`rounded-full px-2.5 py-1 text-label-sm font-semibold ${
                            product.stok === 0
                              ? 'bg-error-container/40 text-error'
                              : product.stok <= LOW_STOCK_THRESHOLD
                                ? 'bg-primary-fixed/50 text-primary'
                                : 'bg-secondary-container/25 text-secondary'
                          }`}
                        >
                          {product.stok === 0 ? 'Habis' : product.stok}
                        </span>
                      </td>
                      <td className="max-w-64 truncate px-4 py-3 text-on-surface-variant" title={product.deskripsi ?? ''}>
                        {product.deskripsi ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditor(product)}
                          aria-label={`Ubah ${product.nama}`}
                          className="mr-3 inline-flex items-center gap-1 text-label-md text-primary-container hover:underline"
                        >
                          <Icon name="edit" className="text-[16px]" />
                          Ubah
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setToDelete(product)
                            setDeleteError(null)
                          }}
                          aria-label={`Hapus ${product.nama}`}
                          className="inline-flex items-center gap-1 text-label-md text-error hover:underline"
                        >
                          <Icon name="delete" className="text-[16px]" />
                          Hapus
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        {products.data && products.data.meta.last_page > 1 && (
          <Pagination meta={products.data.meta} itemLabel="produk" onPageChange={setPage} />
        )}
      </section>

      {isEditorOpen && (
        <section id="editor-produk" tabIndex={-1} aria-labelledby="editor-heading" className={`${ADMIN_CARD} scroll-mt-24 p-5 outline-none sm:p-7`}>
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 id="editor-heading" className="text-headline-md text-on-surface">
              {editing ? `Ubah Produk: ${editing.nama}` : 'Tambah Produk Baru'}
            </h2>
            <button
              type="button"
              onClick={() => setIsEditorOpen(false)}
              aria-label="Tutup editor"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-low"
            >
              <Icon name="close" className="text-[20px]" />
            </button>
          </div>
          <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-6 lg:flex-row">
            <div className="w-full shrink-0 lg:w-60">
              <ImagePicker
                label="Gambar Produk"
                currentUrl={editing?.fotoUrl ?? null}
                file={image}
                onChange={(file) => {
                  setImage(file)
                  setErrors((current) => ({ ...current, gambar: undefined }))
                }}
                maxMb={MAX_PRODUCT_IMAGE_MB}
                error={errors.gambar}
                onError={(message) => setErrors((current) => ({ ...current, gambar: message }))}
                aspect="square"
              />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-4">
              <div className="grid gap-4 md:grid-cols-2">
                <Field id="produk-nama" label="Nama Produk *" error={errors.nama}>
                  <input
                    id="produk-nama"
                    value={values.nama}
                    maxLength={100}
                    onChange={(event) => update('nama', event.target.value)}
                    aria-invalid={errors.nama ? true : undefined}
                    placeholder="Contoh: Cetak Foto 4R Glossy"
                    className={`${FIELD_CLASS} h-12 ${errors.nama ? 'border-error' : 'border-outline-variant'}`}
                  />
                </Field>
                <Field id="produk-categoryId" label="Kategori *" error={errors.categoryId}>
                  <select
                    id="produk-categoryId"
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
              </div>
              {subkategoriOptions.length > 0 && (
                <Field
                  id="produk-subkategori"
                  label="Subkategori *"
                  error={errors.subkategori}
                  hint="Terisi otomatis dari nama produk bila ada kata kuncinya (mis. 'album magnetik', 'linen'); bisa diganti."
                >
                  <select
                    id="produk-subkategori"
                    value={values.subkategori}
                    onChange={(event) => update('subkategori', event.target.value)}
                    aria-invalid={errors.subkategori ? true : undefined}
                    className={`${FIELD_CLASS} h-12 ${errors.subkategori ? 'border-error' : 'border-outline-variant'}`}
                  >
                    <option value="">Pilih subkategori</option>
                    {subkategoriOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <div className="grid gap-4 md:grid-cols-2">
                <Field id="produk-harga" label="Harga (Rp) *" error={errors.harga} hint="Tanpa titik, mis. 15000">
                  <input
                    id="produk-harga"
                    inputMode="numeric"
                    value={values.harga}
                    onChange={(event) => update('harga', event.target.value)}
                    aria-invalid={errors.harga ? true : undefined}
                    placeholder="15000"
                    className={`${FIELD_CLASS} h-12 ${errors.harga ? 'border-error' : 'border-outline-variant'}`}
                  />
                </Field>
                <Field id="produk-stok" label="Stok *" error={errors.stok} hint="0–9999">
                  <input
                    id="produk-stok"
                    inputMode="numeric"
                    value={values.stok}
                    onChange={(event) => update('stok', event.target.value)}
                    aria-invalid={errors.stok ? true : undefined}
                    placeholder="20"
                    className={`${FIELD_CLASS} h-12 ${errors.stok ? 'border-error' : 'border-outline-variant'}`}
                  />
                </Field>
              </div>
              <Field id="produk-deskripsi" label="Deskripsi" error={errors.deskripsi} hint={`${values.deskripsi.length}/500 • tampil di kartu Katalog`}>
                <textarea
                  id="produk-deskripsi"
                  rows={3}
                  maxLength={500}
                  value={values.deskripsi}
                  onChange={(event) => update('deskripsi', event.target.value)}
                  className={`${FIELD_CLASS} py-2.5 ${errors.deskripsi ? 'border-error' : 'border-outline-variant'}`}
                />
              </Field>
              <Field
                id="produk-spesifikasi"
                label="Spesifikasi"
                error={errors.spesifikasi}
                hint={`${values.spesifikasi.length}/1000 • satu poin per baris, tampil di "Spesifikasi Lengkap"`}
              >
                <textarea
                  id="produk-spesifikasi"
                  rows={4}
                  maxLength={1000}
                  value={values.spesifikasi}
                  onChange={(event) => update('spesifikasi', event.target.value)}
                  placeholder={'Kertas Glossy 260 gsm\nUkuran 10,2 × 15,2 cm'}
                  className={`${FIELD_CLASS} py-2.5 ${errors.spesifikasi ? 'border-error' : 'border-outline-variant'}`}
                />
              </Field>
              <FormFeedback error={formError} />
              <div className="flex flex-wrap gap-3">
                <button type="submit" disabled={isSaving} aria-busy={isSaving} className={ADMIN_PRIMARY_BUTTON}>
                  <BusyLabel busy={isSaving} idle={editing ? 'Simpan Perubahan' : 'Simpan Produk'} busyText="Menyimpan…" />
                </button>
                <button type="button" onClick={() => setIsEditorOpen(false)} disabled={isSaving} className={ADMIN_SECONDARY_BUTTON}>
                  Batal
                </button>
              </div>
              <AdminNotice title="Perubahan langsung tampil di Katalog pelanggan">
                Gambar baru menggantikan gambar lama. Produk yang sudah pernah dipesan tidak dihapus permanen saat dihapus, melainkan
                diarsipkan agar riwayat pesanan pelanggan tetap utuh.
              </AdminNotice>
            </div>
          </form>
        </section>
      )}

      <Modal
        open={toDelete !== null}
        onClose={() => !isDeleting && setToDelete(null)}
        eyebrow="Hapus Produk"
        title={`Hapus "${toDelete?.nama ?? ''}"?`}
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
          <p>Produk akan hilang dari Katalog dan keranjang pelanggan tidak bisa memesannya lagi.</p>
          <p className="text-body-sm">Bila produk pernah dipesan, backend menyimpannya sebagai arsip agar riwayat pesanan tetap utuh.</p>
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
