import { useState } from 'react'
import { BusyLabel, FormFeedback } from '../FormFeedback'
import { Icon } from '../Icon'
import { Modal } from '../Modal'
import { ADMIN_PRIMARY_BUTTON, ADMIN_SECONDARY_BUTTON } from './AdminUi'
import { adminCategoryApi } from '../../lib/adminApi'
import { toApiError } from '../../lib/errors'
import { toCategoryPayload, validateCategoryName } from '../../lib/validation'
import type { Category } from '../../types/catalog'

interface CategoryManagerProps {
  open: boolean
  onClose: () => void
  categories: Category[]
  onChanged: () => void
}

const INPUT =
  'h-10 min-w-0 flex-1 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 text-body-md text-on-surface outline-none focus:border-primary-container'

/*
 * Kelola kategori (dipakai Katalog & Portofolio). TERSAMBUNG KE BACKEND.
 *   POST /categories, PUT /categories/{id}, DELETE /categories/{id}
 *   409 ERR-CNF-01: nama sudah dipakai, atau kategori masih dipakai produk/portofolio (tidak bisa dihapus).
 */
export function CategoryManager({ open, onClose, categories, onChanged }: CategoryManagerProps) {
  const [newName, setNewName] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editName, setEditName] = useState('')
  const [busyId, setBusyId] = useState<number | 'baru' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  async function run(id: number | 'baru', action: () => Promise<void>, message: string) {
    setBusyId(id)
    setError(null)
    setSuccess(null)
    try {
      await action()
      setSuccess(message)
      onChanged()
    } catch (caught) {
      setError(toApiError(caught).message)
    } finally {
      setBusyId(null)
    }
  }

  function add() {
    const message = validateCategoryName(newName)
    if (message) {
      setError(message)
      return
    }
    void run('baru', async () => {
      await adminCategoryApi.create(toCategoryPayload(newName, ''))
      setNewName('')
    }, `Kategori "${newName.trim()}" ditambahkan.`)
  }

  function save(category: Category) {
    const message = validateCategoryName(editName)
    if (message) {
      setError(message)
      return
    }
    void run(category.id, async () => {
      await adminCategoryApi.update(category.id, toCategoryPayload(editName, category.deskripsi ?? ''))
      setEditingId(null)
    }, `Kategori diubah menjadi "${editName.trim()}".`)
  }

  function remove(category: Category) {
    void run(category.id, () => adminCategoryApi.remove(category.id), `Kategori "${category.nama}" dihapus.`)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Dipakai Katalog & Portofolio"
      title="Kelola Kategori"
      footer={
        <button type="button" onClick={onClose} className={ADMIN_SECONDARY_BUTTON}>
          Selesai
        </button>
      }
    >
      <div className="flex flex-col gap-4">
        <form
          onSubmit={(event) => {
            event.preventDefault()
            add()
          }}
          className="flex gap-2"
        >
          <label htmlFor="kategori-baru" className="sr-only">
            Nama kategori baru
          </label>
          <input
            id="kategori-baru"
            value={newName}
            maxLength={100}
            onChange={(event) => {
              setNewName(event.target.value)
              setError(null)
            }}
            placeholder="Nama kategori baru"
            className={INPUT}
          />
          <button type="submit" disabled={busyId !== null} className={`${ADMIN_PRIMARY_BUTTON} h-10 px-4`}>
            <BusyLabel busy={busyId === 'baru'} idle="Tambah" busyText="…" />
          </button>
        </form>
        <FormFeedback error={error} success={success} />
        <ul className="flex max-h-80 flex-col divide-y divide-outline-variant/40 overflow-y-auto">
          {categories.map((category) => (
            <li key={category.id} className="flex items-center gap-2 py-2">
              {editingId === category.id ? (
                <>
                  <label htmlFor={`ubah-kategori-${category.id}`} className="sr-only">
                    Ubah nama {category.nama}
                  </label>
                  <input
                    id={`ubah-kategori-${category.id}`}
                    value={editName}
                    maxLength={100}
                    onChange={(event) => setEditName(event.target.value)}
                    className={INPUT}
                  />
                  <button type="button" onClick={() => save(category)} disabled={busyId !== null} className="text-label-md text-primary-container hover:underline">
                    Simpan
                  </button>
                  <button type="button" onClick={() => setEditingId(null)} className="text-label-md text-on-surface-variant hover:underline">
                    Batal
                  </button>
                </>
              ) : (
                <>
                  <span className="min-w-0 flex-1 truncate text-body-md text-on-surface">{category.nama}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(category.id)
                      setEditName(category.nama)
                      setError(null)
                    }}
                    aria-label={`Ubah kategori ${category.nama}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-low hover:text-primary"
                  >
                    <Icon name="edit" className="text-[18px]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(category)}
                    disabled={busyId !== null}
                    aria-label={`Hapus kategori ${category.nama}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant hover:bg-error-container/40 hover:text-error"
                  >
                    <Icon name="delete" className="text-[18px]" />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
        <p className="text-body-sm text-on-surface-variant">Kategori yang masih dipakai produk atau portofolio tidak bisa dihapus.</p>
      </div>
    </Modal>
  )
}
