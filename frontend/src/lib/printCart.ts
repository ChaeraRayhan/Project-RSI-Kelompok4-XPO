import type { PrintSpec } from './printing'
import type { Product } from '../types/catalog'

/*
 * Keranjang Cetak (Percetakan). Backend baru menerima berkas SETELAH pesanan dibuat
 * (POST /orders/{id}/files), jadi berkas & spesifikasi disimpan dulu di perangkat (IndexedDB),
 * lalu di halaman Pengiriman: produk cetak dimasukkan ke keranjang backend → POST /orders →
 * berkas diunggah ke item pesanan yang sesuai.
 */

/** Produk cetak yang dipilih (salinan data GET /products saat ditambahkan). */
export interface PrintProduct {
  id: number
  nama: string
  harga: number
  stok: number
}

export interface PrintJobFile {
  key: string
  file: File
  jumlahCetak: number
  /** URL pratinjau (dibuat ulang saat dimuat, tidak disimpan). */
  previewUrl: string
}

/** Satu pesanan cetak: satu produk + satu spesifikasi + beberapa berkas. */
export interface PrintJob {
  id: string
  product: PrintProduct
  spec: PrintSpec
  files: PrintJobFile[]
  createdAt: number
}

export function toPrintProduct(product: Product): PrintProduct {
  return { id: product.id, nama: product.nama, harga: product.harga ?? 0, stok: product.stok }
}

/** Jumlah lembar satu pesanan cetak = jumlah cetak semua berkasnya (dipakai sebagai qty produk). */
export function jobCopies(job: PrintJob): number {
  return job.files.reduce((sum, file) => sum + file.jumlahCetak, 0)
}

export function jobSubtotal(job: PrintJob): number {
  return job.product.harga * jobCopies(job)
}

export function printCartTotal(jobs: PrintJob[]): number {
  return jobs.reduce((sum, job) => sum + jobSubtotal(job), 0)
}

/** Total lembar & berkas untuk satu produk di seluruh keranjang cetak (batas stok & 20 berkas per item). */
export function usageForProduct(jobs: PrintJob[], productId: number) {
  const related = jobs.filter((job) => job.product.id === productId)
  return {
    copies: related.reduce((sum, job) => sum + jobCopies(job), 0),
    files: related.reduce((sum, job) => sum + job.files.length, 0),
  }
}

/** Qty per produk yang harus dimasukkan ke keranjang backend saat checkout. */
export function copiesByProduct(jobs: PrintJob[]): Map<number, number> {
  const result = new Map<number, number>()
  for (const job of jobs) result.set(job.product.id, (result.get(job.product.id) ?? 0) + jobCopies(job))
  return result
}

export function newJobId(): string {
  return `job-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}
