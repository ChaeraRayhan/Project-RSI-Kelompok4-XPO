import type { PrintJob } from './printCart'
import { specForProduct } from './printing'
import type { PrintSpec } from './printing'

/*
 * Penyimpanan Keranjang Cetak di IndexedDB peramban, supaya berkas tidak hilang saat halaman dimuat ulang.
 * Disimpan per user (kunci = id user). Objek File bisa disimpan langsung di IndexedDB.
 * URL pratinjau tidak disimpan (dibuat ulang saat dimuat).
 *
 * Store kedua "berkas-gagal": berkas cetak yang gagal diunggah saat pesanan dibuat (mis. 413 terlalu besar,
 * 503 penyimpanan Garage mati). Kunci = "<userId>:<orderId>", supaya bisa dicoba ulang tanpa memilih ulang foto.
 */

const DB_NAME = 'xpo-frontend'
const DB_VERSION = 2
const STORE = 'keranjang-cetak'
const FAILED_STORE = 'berkas-gagal'

type StoredJob = Omit<PrintJob, 'files'> & { files: { key: string; file: File; jumlahCetak: number }[] }

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia'))
      return
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
      if (!db.objectStoreNames.contains(FAILED_STORE)) db.createObjectStore(FAILED_STORE)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function run<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
  storeName: string = STORE,
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(storeName, mode)
        const request = action(transaction.objectStore(storeName))
        transaction.oncomplete = () => {
          db.close()
          resolve(request.result)
        }
        transaction.onerror = () => {
          db.close()
          reject(transaction.error)
        }
      }),
  )
}

export async function loadPrintJobs(userId: number): Promise<PrintJob[]> {
  const stored = (await run<StoredJob[] | undefined>('readonly', (store) => store.get(userId))) ?? []
  return stored.map((job) => ({
    ...job,
    spec: specForProduct(job.spec, job.product.nama),
    files: job.files.map((file) => ({ ...file, previewUrl: URL.createObjectURL(file.file) })),
  }))
}

export async function savePrintJobs(userId: number, jobs: PrintJob[]): Promise<void> {
  const stored: StoredJob[] = jobs.map((job) => ({
    ...job,
    files: job.files.map(({ key, file, jumlahCetak }) => ({ key, file, jumlahCetak })),
  }))
  await run('readwrite', (store) => store.put(stored, userId))
}

// ------------------------------------------------------------------ Berkas gagal unggah (per pesanan)

/** Satu berkas cetak yang belum berhasil diunggah ke item pesanan. */
export interface StoredFailedUpload {
  key: string
  file: File
  orderItemId: number | null
  productName: string
  spec: PrintSpec
  jumlahCetak: number
  /** Pesan gagal terakhir dari backend. */
  message: string
}

const failedKey = (userId: number, orderId: number) => `${userId}:${orderId}`

export async function loadFailedUploads(userId: number, orderId: number): Promise<StoredFailedUpload[]> {
  const stored = (await run<StoredFailedUpload[] | undefined>('readonly', (store) => store.get(failedKey(userId, orderId)), FAILED_STORE)) ?? []
  return stored.map((item) => ({ ...item, spec: specForProduct(item.spec, item.productName) }))
}

/** Simpan daftar berkas gagal; daftar kosong → data pesanan ini dihapus. */
export async function saveFailedUploads(userId: number, orderId: number, items: StoredFailedUpload[]): Promise<void> {
  const key = failedKey(userId, orderId)
  if (items.length === 0) await run('readwrite', (store) => store.delete(key), FAILED_STORE)
  else await run('readwrite', (store) => store.put(items, key), FAILED_STORE)
}
