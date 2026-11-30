import { useCallback, useEffect, useState } from 'react'
import { cartApi } from '../lib/api'
import { toApiError } from '../lib/errors'
import type { Cart } from '../types/cart'

const EMPTY_CART: Cart = { items: [], total: 0 }

export interface CartActionError {
  message: string
  code: string
}

function actionError(caught: unknown): CartActionError {
  const apiError = toApiError(caught)
  return { message: apiError.message, code: apiError.code }
}

interface CartState {
  cart: Cart
  isLoading: boolean
  /** Error saat memuat keranjang (bukan error aksi). */
  error: string | null
  /** id baris yang sedang diproses (tombol dinonaktifkan sementara). */
  busyItemId: number | null
  reload: () => void
  /** Tambah produk. Mengembalikan error (pesan + kode, mis. ERR-PSN-01 stok kurang), atau null bila berhasil. */
  add: (productId: number, qty?: number) => Promise<CartActionError | null>
  update: (itemId: number, qty: number) => Promise<CartActionError | null>
  remove: (itemId: number) => Promise<string | null>
}

/*
 * Keranjang dari backend (customer & super_admin). `enabled` false → tidak memanggil API (tamu/admin).
 *   GET /cart, POST /cart, PUT /cart/{itemId}, DELETE /cart/{itemId}
 * POST/PUT mengembalikan isi keranjang terbaru; DELETE → muat ulang GET /cart.
 */
export function useCart(enabled: boolean): CartState {
  const [cart, setCart] = useState<Cart>(EMPTY_CART)
  const [isLoading, setIsLoading] = useState(enabled)
  const [error, setError] = useState<string | null>(null)
  const [busyItemId, setBusyItemId] = useState<number | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!enabled) {
      setCart(EMPTY_CART)
      setIsLoading(false)
      return
    }
    let active = true
    setIsLoading(true)
    setError(null)
    cartApi
      .get()
      .then((data) => {
        if (active) setCart(data)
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
  }, [enabled, reloadKey])

  const reload = useCallback(() => setReloadKey((key) => key + 1), [])

  const add = useCallback(async (productId: number, qty = 1) => {
    try {
      setCart(await cartApi.add(productId, qty))
      return null
    } catch (caught) {
      return actionError(caught)
    }
  }, [])

  const update = useCallback(async (itemId: number, qty: number) => {
    setBusyItemId(itemId)
    try {
      setCart(await cartApi.update(itemId, qty))
      return null
    } catch (caught) {
      return actionError(caught)
    } finally {
      setBusyItemId(null)
    }
  }, [])

  const remove = useCallback(async (itemId: number) => {
    setBusyItemId(itemId)
    try {
      await cartApi.remove(itemId)
      setCart(await cartApi.get())
      return null
    } catch (caught) {
      return toApiError(caught).message
    } finally {
      setBusyItemId(null)
    }
  }, [])

  return { cart, isLoading, error, busyItemId, reload, add, update, remove }
}
