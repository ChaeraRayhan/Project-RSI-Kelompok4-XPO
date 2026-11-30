import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useAuth } from './AuthContext'
import { newJobId, printCartTotal } from '../lib/printCart'
import type { PrintJob } from '../lib/printCart'
import { loadPrintJobs, savePrintJobs } from '../lib/printCartStorage'

interface PrintCartApi {
  jobs: PrintJob[]
  /** false selama keranjang dimuat dari penyimpanan perangkat. */
  isReady: boolean
  /** false bila IndexedDB tidak tersedia (berkas hilang saat halaman dimuat ulang). */
  isPersistent: boolean
  total: number
  addJob: (job: Omit<PrintJob, 'id' | 'createdAt'>) => void
  removeJob: (jobId: string) => void
  /** Kosongkan keranjang (setelah pesanan berhasil dibuat). */
  clear: () => void
}

const PrintCartContext = createContext<PrintCartApi | null>(null)

function revokeAll(jobs: PrintJob[]) {
  jobs.forEach((job) => job.files.forEach((file) => URL.revokeObjectURL(file.previewUrl)))
}

/** Keranjang Cetak per user, dipakai Percetakan, Pemesanan, dan Pengiriman. */
export function PrintCartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [jobs, setJobs] = useState<PrintJob[]>([])
  // Keranjang milik user mana yang sedang dimuat di memori (null = belum ada / tamu).
  const [loadedUserId, setLoadedUserId] = useState<number | null>(null)
  const [isPersistent, setIsPersistent] = useState(true)
  const isReady = userId === null || loadedUserId === userId
  const jobsRef = useRef(jobs)
  useEffect(() => {
    jobsRef.current = jobs
  }, [jobs])

  // Ganti user (login/keluar) → muat keranjang milik user itu.
  useEffect(() => {
    let active = true
    revokeAll(jobsRef.current)
    setJobs([])
    setLoadedUserId(null)
    if (userId === null) return
    loadPrintJobs(userId)
      .then((loaded) => {
        if (active) setJobs(loaded)
        else revokeAll(loaded)
      })
      .catch(() => {
        if (active) setIsPersistent(false)
      })
      .finally(() => {
        if (active) setLoadedUserId(userId)
      })
    return () => {
      active = false
    }
  }, [userId])

  // Simpan setiap perubahan, hanya bila keranjang di memori memang milik user ini.
  useEffect(() => {
    if (userId === null || loadedUserId !== userId || !isPersistent) return
    savePrintJobs(userId, jobs).catch(() => setIsPersistent(false))
  }, [jobs, userId, loadedUserId, isPersistent])

  useEffect(() => () => revokeAll(jobsRef.current), [])

  const addJob = useCallback((job: Omit<PrintJob, 'id' | 'createdAt'>) => {
    setJobs((current) => [...current, { ...job, id: newJobId(), createdAt: Date.now() }])
  }, [])

  const removeJob = useCallback((jobId: string) => {
    setJobs((current) => {
      const target = current.find((job) => job.id === jobId)
      if (target) revokeAll([target])
      return current.filter((job) => job.id !== jobId)
    })
  }, [])

  const clear = useCallback(() => {
    setJobs((current) => {
      revokeAll(current)
      return []
    })
  }, [])

  const value = useMemo(
    () => ({ jobs, isReady, isPersistent, total: printCartTotal(jobs), addJob, removeJob, clear }),
    [jobs, isReady, isPersistent, addJob, removeJob, clear],
  )
  return <PrintCartContext.Provider value={value}>{children}</PrintCartContext.Provider>
}

export function usePrintCart(): PrintCartApi {
  const context = useContext(PrintCartContext)
  if (!context) throw new Error('usePrintCart harus dipakai di dalam PrintCartProvider')
  return context
}
