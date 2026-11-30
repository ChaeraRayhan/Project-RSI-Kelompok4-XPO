import { catalogApi } from './api'
import { toApiError } from './errors'
import { copiesByProduct } from './printCart'
import type { PrintJob } from './printCart'
import type { Cart } from '../types/cart'

/*
 * Pemeriksaan stok sebelum pesanan dibuat (409 ERR-PSN-01 "Maaf, stok produk tidak mencukupi.").
 * Satu produk bisa dipesan dari dua tempat sekaligus (Katalog + Keranjang Cetak), jadi jumlahnya dijumlahkan:
 * backend juga menggabungkan keduanya di keranjang sebelum POST /orders.
 */

export interface StockInfo {
  stok: number
  tersedia: boolean
}

export interface StockProblem {
  productId: number
  nama: string
  diminta: number
  stok: number
  tersedia: boolean
}

/** Stok terbaru produk cetak: GET /products/{id}. 404 → tidak tersedia. Error lain → pakai data lama. */
export async function loadPrintStock(printJobs: PrintJob[]): Promise<Map<number, StockInfo>> {
  const ids = [...new Set(printJobs.map((job) => job.product.id))]
  const entries = await Promise.all(
    ids.map(async (id): Promise<[number, StockInfo] | null> => {
      try {
        const product = await catalogApi.product(id)
        return [id, { stok: product.stok, tersedia: product.status === 'aktif' }]
      } catch (error) {
        return toApiError(error).status === 404 ? [id, { stok: 0, tersedia: false }] : null
      }
    }),
  )
  return new Map(entries.filter((entry): entry is [number, StockInfo] => entry !== null))
}

/** Produk yang jumlah pesanannya (Katalog + Cetak) melebihi stok, atau sudah tidak tersedia. */
export function findStockProblems(
  cart: Cart,
  printJobs: PrintJob[],
  printStock: Map<number, StockInfo> = new Map(),
): StockProblem[] {
  const lines = new Map<number, StockProblem>()
  for (const item of cart.items) {
    lines.set(item.product.id, {
      productId: item.product.id,
      nama: item.product.nama,
      diminta: item.qty,
      stok: item.product.stok,
      tersedia: item.product.tersedia,
    })
  }
  for (const [productId, copies] of copiesByProduct(printJobs)) {
    const job = printJobs.find((row) => row.product.id === productId)
    if (!job) continue
    const fresh = printStock.get(productId)
    const current = lines.get(productId)
    lines.set(productId, {
      productId,
      nama: job.product.nama,
      diminta: (current?.diminta ?? 0) + copies,
      stok: fresh?.stok ?? current?.stok ?? job.product.stok,
      tersedia: (fresh?.tersedia ?? true) && (current?.tersedia ?? true),
    })
  }
  return [...lines.values()].filter((line) => !line.tersedia || line.diminta > line.stok)
}

/** Kalimat untuk satu produk, mis. "Cetak Foto 4R (dipesan 30, sisa stok 20)". */
export function describeStockProblem(problem: StockProblem): string {
  if (!problem.tersedia) return `${problem.nama} (sudah tidak tersedia)`
  if (problem.stok <= 0) return `${problem.nama} (stok habis)`
  return `${problem.nama} (dipesan ${problem.diminta}, sisa stok ${problem.stok})`
}

/** Pesan lengkap stok kurang untuk ditampilkan ke pelanggan. */
export function stockProblemMessage(problems: StockProblem[]): string {
  if (problems.length === 0) return 'Maaf, stok produk tidak mencukupi. Periksa kembali jumlah pesanan Anda.'
  return `Stok tidak mencukupi untuk: ${problems.map(describeStockProblem).join('; ')}. Kurangi jumlahnya atau hapus produk tersebut di halaman Pemesanan.`
}
