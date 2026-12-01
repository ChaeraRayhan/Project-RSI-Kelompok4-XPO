import type { OrderStatus, PrintFilePayload, PrintService } from '../types/order'

/*
 * Aturan file cetak. Batas di browser hanya untuk kenyamanan user;
 * backend tetap memeriksa ulang (isi file JPG/PNG, ukuran, jumlah file).
 */

/** Syarat 1: format JPG, JPEG, atau PNG. */
export const PRINT_FILE_EXTENSIONS = ['jpg', 'jpeg', 'png'] as const
export const PRINT_FILE_MIME_TYPES = ['image/jpeg', 'image/png'] as const
/** Nilai atribut accept pada <input type="file">. */
export const PRINT_FILE_ACCEPT = '.jpg,.jpeg,.png,image/jpeg,image/png'

/** Syarat 2: ukuran maksimal per file. Harus sama dengan UPLOAD_MAX_PRINT_FILE_MB di .env backend (default 20). */
export const MAX_PRINT_FILE_MB = 20
export const MAX_PRINT_FILE_BYTES = MAX_PRINT_FILE_MB * 1024 * 1024

/** Backend: maksimal 20 file per item pesanan (409 bila lebih). */
export const MAX_FILES_PER_ITEM = 20
/** Backend: jumlahCetak 1–9999. */
export const MIN_PRINT_COPIES = 1
export const MAX_PRINT_COPIES = 9999

/** Backend hanya menerima file saat pesanan berstatus ini (409 bila lainnya). */
export const UPLOADABLE_ORDER_STATUSES: OrderStatus[] = ['menunggu_pembayaran', 'diterima']

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  menunggu_pembayaran: 'Menunggu Pembayaran',
  diterima: 'Diterima',
  dikemas: 'Dikemas',
  dikirim: 'Dikirim',
  siap_diambil: 'Siap Diambil',
  selesai: 'Selesai',
  dibatalkan: 'Dibatalkan',
}

export interface PrintServiceOption {
  value: PrintService
  label: string
  icon: string
  description: string
  /** Pilihan ukuran (dikirim sebagai ukuranCetak, maks 50 karakter). */
  sizes: string[]
  /** Pilihan kertas/bahan (dikirim sebagai jenisKertas, maks 50 karakter). */
  papers: string[]
}

/**
 * Pilihan layanan sesuai enum backend. Daftar ukuran & kertas di bawah adalah CONTOH:
 * backend menerima teks bebas, jadi silakan sesuaikan dengan layanan studio.
 */
export const PRINT_SERVICES: PrintServiceOption[] = [
  {
    value: 'cetak_foto_besar',
    label: 'Cetak Foto',
    icon: 'photo_library',
    description: 'Foto kenangan, wisuda, keluarga',
    sizes: ['4R (10,2 × 15,2 cm)', '5R (12,7 × 17,8 cm)', '8R (20,3 × 25,4 cm)', '10R (25,4 × 30,5 cm)', '12R (30,5 × 38,1 cm)', 'A4', 'A3'],
    papers: ['Glossy', 'Lustre', 'Doff (Matte)'],
  },
  {
    value: 'pas_foto',
    label: 'Pas Foto',
    icon: 'badge',
    description: 'Dokumen, ijazah, CPNS, visa',
    sizes: ['2 × 3 cm', '3 × 4 cm', '4 × 6 cm'],
    papers: ['Glossy', 'Doff (Matte)'],
  },
  {
    value: 'stiker',
    label: 'Cetak Stiker',
    icon: 'sell',
    description: 'Label produk, logo, dekorasi',
    sizes: ['A4', 'A3', 'A3+'],
    papers: ['Vinyl Glossy', 'Vinyl Doff', 'Vinyl Transparan', 'Kertas Chromo'],
  },
]

export function printServiceOf(value: PrintService): PrintServiceOption {
  return PRINT_SERVICES.find((service) => service.value === value) ?? PRINT_SERVICES[0]
}

/** Tebakan awal layanan dari nama produk (user tetap bisa mengganti). */
export function suggestPrintService(productName: string): PrintService {
  const name = productName.toLowerCase()
  if (name.includes('stiker') || name.includes('sticker')) return 'stiker'
  if (name.includes('pasfoto') || name.includes('pas foto')) return 'pas_foto'
  return 'cetak_foto_besar'
}

/** Spesifikasi cetak untuk satu item pesanan (berlaku untuk semua file item itu). */
export interface PrintSpec {
  jenisLayanan: PrintService
  ukuranCetak: string
  jenisKertas: string
}

/** Kode ukuran di dalam teks: "Cetak Foto 4R" → "4r", "Pas Foto 3x4" → "3x4". Samakan dengan backend/src/utils/printProduct.ts. */
export function sizeTokenOf(text: string): string | null {
  const value = text.toLowerCase().replaceAll(',', '.')
  const r = /\b(\d{1,2})\s*r\b/.exec(value)
  if (r) return `${r[1]}r`
  const a = /\b(a[0-6]\+?)(?![a-z0-9])/.exec(value)
  if (a) return a[1]
  const dimension = /(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/.exec(value)
  return dimension ? `${dimension[1]}x${dimension[2]}` : null
}

/**
 * Ukuran yang boleh dipilih untuk sebuah produk. Harga melekat pada produk, jadi produk "Cetak Foto 4R"
 * hanya bisa dicetak 4R; ukuran lain = pilih produk lain.
 */
export function sizesForProduct(jenisLayanan: PrintService, productName: string): string[] {
  const token = sizeTokenOf(productName)
  if (!token) return ['Sesuai produk']
  const match = printServiceOf(jenisLayanan).sizes.find((size) => sizeTokenOf(size) === token)
  return [match ?? token.toUpperCase().replace('X', ' × ')]
}

/** Spesifikasi dengan ukuran yang sah untuk produk (mis. data lama di perangkat yang ukurannya bebas). */
export function specForProduct(spec: PrintSpec, productName: string): PrintSpec {
  const sizes = sizesForProduct(spec.jenisLayanan, productName)
  return sizes.includes(spec.ukuranCetak) ? spec : { ...spec, ukuranCetak: sizes[0] }
}

export function defaultPrintSpec(jenisLayanan: PrintService): PrintSpec {
  const service = printServiceOf(jenisLayanan)
  return { jenisLayanan, ukuranCetak: service.sizes[0], jenisKertas: service.papers[0] }
}

function extensionOf(fileName: string) {
  return fileName.split('.').pop()?.toLowerCase() ?? ''
}

/**
 * Periksa satu file sebelum masuk daftar. null = lolos, string = alasan ditolak.
 * Pesan disamakan dengan backend (415 ERR-UFT-01, 413 ERR-UFT-02).
 */
export function validatePrintFile(file: Pick<File, 'name' | 'type' | 'size'>): string | null {
  const extensionOk = (PRINT_FILE_EXTENSIONS as readonly string[]).includes(extensionOf(file.name))
  // Sebagian browser tidak mengisi type; kalau kosong cukup cek ekstensi.
  const mimeOk = file.type === '' || (PRINT_FILE_MIME_TYPES as readonly string[]).includes(file.type)
  if (!extensionOk || !mimeOk) return 'Format file tidak didukung. Gunakan JPG, JPEG, atau PNG.'
  if (file.size > MAX_PRINT_FILE_BYTES) return `Ukuran file melebihi ${MAX_PRINT_FILE_MB} MB.`
  if (file.size === 0) return 'File kosong atau rusak.'
  return null
}

/** Batasi jumlah cetak ke rentang yang diterima backend. */
export function clampCopies(value: number): number {
  if (!Number.isFinite(value)) return MIN_PRINT_COPIES
  return Math.min(MAX_PRINT_COPIES, Math.max(MIN_PRINT_COPIES, Math.round(value)))
}

/** 1536000 → "1,5 MB", 20480 → "20 KB" */
export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB`
  }
  return `${Math.max(1, Math.round(bytes / 1024)).toLocaleString('id-ID')} KB`
}

/** Susun isi form untuk satu file (dipakai saat tersambung backend). */
export function toPrintFilePayload(orderItemId: number, spec: PrintSpec, jumlahCetak: number): PrintFilePayload {
  return {
    orderItemId,
    jenisLayanan: spec.jenisLayanan,
    ukuranCetak: spec.ukuranCetak.trim(),
    jenisKertas: spec.jenisKertas.trim(),
    jumlahCetak: clampCopies(jumlahCetak),
  }
}

/** File yang dipilih user tetapi belum diunggah (hanya ada di browser). */
export interface DraftPrintFile {
  /** nama-ukuran-lastModified, juga dipakai untuk menolak file ganda. */
  key: string
  file: File
  /** URL.createObjectURL(file) untuk pratinjau; dicabut saat file dihapus. */
  previewUrl: string
  jumlahCetak: number
}

export function draftKeyOf(file: File): string {
  return `${file.name}-${file.size}-${file.lastModified}`
}

/**
 * Apakah produk termasuk produk cetak (butuh unggah berkas) dan layanannya apa.
 * Ditentukan dari nama produk + nama kategori:
 *   stiker → 'stiker'; pas foto → 'pas_foto'; cetak / print (selain bingkai, album, pigura) → 'cetak_foto_besar'.
 * null = bukan produk cetak (mis. bingkai, album) → dipesan lewat Katalog saja.
 */
export function printServiceForProduct(productName: string, categoryName = ''): PrintService | null {
  const name = productName.toLowerCase()
  const text = `${name} ${categoryName.toLowerCase()}`
  if (/stiker|sticker/.test(text)) return 'stiker'
  if (/pas ?foto/.test(text)) return 'pas_foto'
  if (/bingkai|frame|album|pigura/.test(name)) return null
  if (/cetak|print/.test(text)) return 'cetak_foto_besar'
  return null
}

/** Status pesanan yang masih boleh dibatalkan customer (backend: menunggu_pembayaran & diterima). */
export const CANCELLABLE_ORDER_STATUSES: OrderStatus[] = ['menunggu_pembayaran', 'diterima']

export const PAYMENT_STATUS_LABELS = {
  menunggu: 'Menunggu Verifikasi',
  terverifikasi: 'Lunas',
  ditolak: 'Ditolak',
} as const
