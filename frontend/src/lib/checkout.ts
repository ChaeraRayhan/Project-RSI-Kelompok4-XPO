import { cartApi, orderApi } from './api'
import { ApiError, toApiError } from './errors'
import { copiesByProduct } from './printCart'
import type { PrintJob } from './printCart'
import { toPrintFilePayload } from './printing'
import type { PrintSpec } from './printing'
import { findStockProblems, loadPrintStock, stockProblemMessage } from './stock'
import type { Cart } from '../types/cart'
import type { CreateOrderPayload, OrderDetail } from '../types/order'

export type CheckoutProgress =
  | { stage: 'cart' }
  | { stage: 'order' }
  | { stage: 'upload'; done: number; total: number }

/** Berkas cetak yang gagal diunggah saat pesanan dibuat (disimpan di perangkat untuk dicoba ulang). */
export interface FailedUpload {
  key: string
  file: File
  /** Item pesanan tujuan (null bila item untuk produk ini tidak ditemukan). */
  orderItemId: number | null
  productName: string
  spec: PrintSpec
  jumlahCetak: number
  /** Pesan dari backend, mis. 413 ukuran terlalu besar / 503 penyimpanan bermasalah. */
  message: string
}

export interface CheckoutResult {
  order: OrderDetail
  /** Berkas cetak yang gagal diunggah (pesanan tetap dibuat; bisa diunggah ulang di /pesanan/berkas). */
  failedUploads: FailedUpload[]
}

/**
 * 409 ERR-PSN-01 dari backend hanya berbunyi "stok tidak mencukupi" tanpa nama produk.
 * Di sini stok terbaru dibaca ulang (GET /cart + GET /products/{id}) supaya pesan menyebut produknya.
 */
async function explainStockError(error: unknown, printJobs: PrintJob[]): Promise<ApiError> {
  const apiError = toApiError(error)
  if (apiError.code !== 'ERR-PSN-01') return apiError
  try {
    const [cart, printStock] = await Promise.all([cartApi.get(), loadPrintStock(printJobs)])
    return new ApiError(409, 'ERR-PSN-01', stockProblemMessage(findStockProblems(cart, printJobs, printStock)))
  } catch {
    return apiError
  }
}

/**
 * Membuat pesanan dari Keranjang Katalog (sudah di backend) + Keranjang Cetak (di perangkat).
 *
 *  1. Produk cetak dimasukkan ke keranjang backend: POST /cart { productId, qty = total lembar }.
 *     Gagal (mis. 409 ERR-PSN-01 stok kurang) → perubahan keranjang dikembalikan, error dilempar
 *     (untuk stok kurang, pesannya menyebut nama produk & sisa stok).
 *  2. POST /orders { metodePengambilan, alamatKirim?, catatan? } → checkout SELURUH keranjang backend.
 *     Gagal → produk cetak yang tadi ditambahkan dikembalikan dari keranjang, error dilempar.
 *  3. Tiap berkas → POST /orders/{id}/files ke item pesanan dengan productId yang sama.
 *     Gagal per berkas dicatat (pesanan sudah ada; berkas bisa diunggah ulang di /pesanan/berkas).
 */
export async function placeOrder(
  payload: CreateOrderPayload,
  printJobs: PrintJob[],
  currentCart: Cart,
  onProgress: (progress: CheckoutProgress) => void,
): Promise<CheckoutResult> {
  // Catat qty awal tiap produk di keranjang backend untuk pengembalian bila gagal.
  const previousQty = new Map(currentCart.items.map((item) => [item.product.id, { itemId: item.id, qty: item.qty }]))
  const addedProducts: number[] = []

  async function rollbackCart() {
    if (addedProducts.length === 0) return
    try {
      const cart = await cartApi.get()
      for (const productId of addedProducts) {
        const line = cart.items.find((item) => item.product.id === productId)
        if (!line) continue
        const before = previousQty.get(productId)
        if (before) await cartApi.update(line.id, before.qty)
        else await cartApi.remove(line.id)
      }
    } catch {
      // Pengembalian gagal: keranjang backend mungkin berisi produk cetak; user masih bisa menghapusnya di Katalog.
    }
  }

  onProgress({ stage: 'cart' })
  try {
    for (const [productId, qty] of copiesByProduct(printJobs)) {
      await cartApi.add(productId, qty)
      addedProducts.push(productId)
    }
  } catch (error) {
    await rollbackCart()
    throw await explainStockError(error, printJobs)
  }

  onProgress({ stage: 'order' })
  let order: OrderDetail
  try {
    order = await orderApi.create(payload)
  } catch (error) {
    await rollbackCart()
    throw await explainStockError(error, printJobs)
  }

  const uploads = printJobs.flatMap((job) => job.files.map((file) => ({ job, file })))
  const failedUploads: CheckoutResult['failedUploads'] = []
  for (const [index, { job, file }] of uploads.entries()) {
    onProgress({ stage: 'upload', done: index, total: uploads.length })
    const item = order.items.find((row) => row.productId === job.product.id)
    try {
      if (!item) throw new ApiError(404, 'ERR-NTF-01', 'Item pesanan untuk produk ini tidak ditemukan.')
      await orderApi.uploadFile(order.id, file.file, toPrintFilePayload(item.id, job.spec, file.jumlahCetak))
    } catch (error) {
      failedUploads.push({
        key: file.key,
        file: file.file,
        orderItemId: item?.id ?? null,
        productName: job.product.nama,
        spec: job.spec,
        jumlahCetak: file.jumlahCetak,
        message: toApiError(error).message,
      })
    }
  }
  if (uploads.length > 0) onProgress({ stage: 'upload', done: uploads.length, total: uploads.length })

  return { order, failedUploads }
}
