import { useCallback, useEffect, useState } from 'react'
import type { DependencyList } from 'react'
import { toApiError } from '../lib/errors'

interface ApiDataState<T> {
  data: T | null
  isLoading: boolean
  /** Pesan error yang aman ditampilkan, null bila tidak ada. */
  error: string | null
  /** Muat ulang (mis. tombol "Coba Lagi" atau setelah data berubah). */
  reload: () => void
}

/**
 * Pola hook data dari praktikum: isLoading / error / reload, dan respons usang diabaikan
 * (flag `active`) bila dependensi berubah sebelum respons datang.
 * `enabled: false` → tidak memanggil API (data tetap null).
 */
export function useApiData<T>(loader: () => Promise<T>, deps: DependencyList, enabled = true): ApiDataState<T> {
  const [data, setData] = useState<T | null>(null)
  const [isLoading, setIsLoading] = useState(enabled)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!enabled) {
      setIsLoading(false)
      return
    }
    let active = true
    setIsLoading(true)
    setError(null)
    loader()
      .then((result) => {
        if (active) setData(result)
      })
      .catch((caught) => {
        if (active) setError(toApiError(caught).message)
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled, reloadKey])

  const reload = useCallback(() => setReloadKey((key) => key + 1), [])
  return { data, isLoading, error, reload }
}
