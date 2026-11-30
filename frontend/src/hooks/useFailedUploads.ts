import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { orderApi } from '../lib/api'
import { toApiError } from '../lib/errors'
import { loadFailedUploads, saveFailedUploads } from '../lib/printCartStorage'
import type { StoredFailedUpload } from '../lib/printCartStorage'
import { toPrintFilePayload } from '../lib/printing'

export interface FailedUploadsState {
  items: StoredFailedUpload[]
  isReady: boolean
  /** false bila perangkat tidak bisa menyimpan (IndexedDB tidak tersedia). */
  isStored: boolean
  isRetrying: boolean
  progress: { done: number; total: number } | null
  /** Unggah ulang semua berkas. Mengembalikan jumlah yang berhasil. */
  retryAll: () => Promise<number>
  remove: (key: string) => Promise<void>
}

/*
 * Berkas cetak yang gagal diunggah saat pesanan dibuat (disimpan di perangkat oleh halaman Pengiriman).
 * Coba ulang → POST /orders/{id}/files per berkas; yang berhasil dihapus dari daftar, yang gagal diperbarui pesannya
 * (413 ERR-UFT-02 terlalu besar, 503 ERR-UFT-04 penyimpanan bermasalah, 409 status pesanan, dll.).
 */
export function useFailedUploads(orderId: number | null): FailedUploadsState {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [items, setItems] = useState<StoredFailedUpload[]>([])
  const [isReady, setIsReady] = useState(false)
  const [isStored, setIsStored] = useState(true)
  const [isRetrying, setIsRetrying] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)

  useEffect(() => {
    let active = true
    setIsReady(false)
    setItems([])
    if (userId === null || orderId === null) {
      setIsReady(true)
      return
    }
    loadFailedUploads(userId, orderId)
      .then((stored) => {
        if (active) setItems(stored)
      })
      .catch(() => {
        // IndexedDB tidak tersedia: tidak ada daftar berkas gagal di perangkat ini.
        if (active) setIsStored(false)
      })
      .finally(() => {
        if (active) setIsReady(true)
      })
    return () => {
      active = false
    }
  }, [userId, orderId])

  const persist = useCallback(
    async (next: StoredFailedUpload[]) => {
      setItems(next)
      if (userId === null || orderId === null) return
      try {
        await saveFailedUploads(userId, orderId, next)
      } catch {
        // Gagal menyimpan ke perangkat tidak menghentikan proses.
      }
    },
    [userId, orderId],
  )

  const retryAll = useCallback(async () => {
    if (orderId === null || items.length === 0) return 0
    setIsRetrying(true)
    const remaining: StoredFailedUpload[] = []
    let succeeded = 0
    for (const [index, item] of items.entries()) {
      setProgress({ done: index, total: items.length })
      try {
        if (item.orderItemId === null) throw new Error('Item pesanan untuk berkas ini tidak ditemukan.')
        await orderApi.uploadFile(orderId, item.file, toPrintFilePayload(item.orderItemId, item.spec, item.jumlahCetak))
        succeeded += 1
      } catch (error) {
        remaining.push({ ...item, message: toApiError(error).message })
      }
    }
    setProgress(null)
    await persist(remaining)
    setIsRetrying(false)
    return succeeded
  }, [orderId, items, persist])

  const remove = useCallback(
    async (key: string) => {
      await persist(items.filter((item) => item.key !== key))
    },
    [items, persist],
  )

  return { items, isReady, isStored, isRetrying, progress, retryAll, remove }
}
