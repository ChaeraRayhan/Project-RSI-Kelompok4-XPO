/** Status pesanan (kolom ORDERS.status). */
export type OrderStatus =
  | 'menunggu_pembayaran'
  | 'diterima'
  | 'dikemas'
  | 'dikirim'
  | 'siap_diambil'
  | 'selesai'
  | 'dibatalkan'

export type PickupMethod = 'kirim' | 'ambil'

/** Jenis layanan cetak (kolom PRINT_FILES.jenis_layanan). */
export type PrintService = 'pas_foto' | 'cetak_foto_besar' | 'stiker'

/** File yang sudah tersimpan di server (items[].files dari GET /orders/{id}). */
export interface OrderFile {
  id: number
  jenisLayanan: PrintService
  namaAsli: string
  ukuranByte: number
  /** Spesifikasi cetak; null pada data lama yang belum mengisinya. */
  ukuranCetak: string | null
  jenisKertas: string | null
  jumlahCetak: number | null
}

export interface OrderItem {
  id: number
  productId: number
  namaProduk: string
  qty: number
  hargaSatuan: number
  subtotal: number
  /** Produk cetak: wajib punya foto sebelum pesanan bisa dikemas. */
  butuhFile?: boolean
  files: OrderFile[]
}

export type PaymentMethod = 'QRIS' | 'transfer'
export type PaymentStatus = 'menunggu' | 'terverifikasi' | 'ditolak'

/** Pembayaran terakhir pesanan (bagian `pembayaran` dari GET /orders/{id}). */
export interface OrderPayment {
  id: number
  metode: PaymentMethod
  status: PaymentStatus
  /** Alasan penolakan dari admin (bila ditolak). */
  catatan: string | null
  createdAt: string
}

export interface OrderCustomer {
  nama: string
  noHp: string | null
  alamat: string | null
  email: string
}

/** data dari GET /api/v1/orders/{id} (bagian yang dipakai frontend). */
export interface OrderDetail {
  id: number
  nomorPesanan: string
  status: OrderStatus
  totalHarga: number
  metodePengambilan: PickupMethod
  alamatKirim: string | null
  alasanBatal?: string | null
  /** Catatan pelanggan saat memesan (kolom ORDERS.catatan). */
  catatan?: string | null
  /** Pemilik pesanan (dipakai panel admin bila nama pelanggan tidak tersedia). */
  userId?: number
  /** Kontak pemesan, hanya dikirim ke admin & super_admin. */
  pelanggan?: OrderCustomer | null
  createdAt: string
  items: OrderItem[]
  pembayaran?: OrderPayment | null
}

/** data dari GET /api/v1/orders/{id}/tracking. */
export interface OrderTracking {
  nomorPesanan: string
  statusSaatIni: OrderStatus
  metodePengambilan: PickupMethod
  riwayat: { status: OrderStatus; catatan: string | null; waktu: string }[]
}

/** data dari PATCH /orders/{id}/cancel: detail pesanan + apakah dana perlu dikembalikan. */
export interface CancelledOrder extends OrderDetail {
  perluRefund: boolean
}

/** data dari POST /orders/{id}/payment. */
export interface SubmittedPayment {
  id: number
  orderId: number
  metode: PaymentMethod
  jumlah: number
  status: PaymentStatus
  createdAt: string
}

/** Satu baris GET /api/v1/notifications. */
export interface AppNotification {
  id: number
  orderId: number | null
  pesan: string
  dibaca: boolean
  waktu: string
}

/**
 * Isi form multipart POST /api/v1/orders/{id}/files (satu file per request).
 * File dikirim di field `file_foto`.
 */
export interface PrintFilePayload {
  orderItemId: number
  jenisLayanan: PrintService
  ukuranCetak: string
  jenisKertas: string
  jumlahCetak: number
}

/** Satu baris dari GET /api/v1/orders (riwayat pesanan, berurutan terbaru dulu). */
export interface OrderSummary {
  id: number
  nomorPesanan: string
  status: OrderStatus
  totalHarga: number
  metodePengambilan: PickupMethod
  alamatKirim: string | null
  createdAt: string
  /** Nama pemesan, hanya dikirim ke admin & super_admin. */
  namaCustomer?: string
}

/** Body POST /api/v1/orders (checkout seluruh keranjang). */
export interface CreateOrderPayload {
  metodePengambilan: PickupMethod
  /** Wajib bila metodePengambilan = 'kirim'. */
  alamatKirim?: string
  catatan?: string
}
