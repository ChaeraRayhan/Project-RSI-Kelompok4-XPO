/**
 * Data profil toko yang tampil di beberapa halaman (footer, Tentang Kami, Beranda, tombol WhatsApp).
 * Ubah di file ini saja, semua halaman ikut berubah.
 * Data ini statis (tidak dari backend): API tidak punya endpoint profil perusahaan.
 *
 * ASLI (dari Naila, 26 Nov 2026): WhatsApp, Instagram, Facebook, TikTok, alamat toko (sesuai Google Maps).
 * Jam operasional: Senin–Sabtu 09.00–18.00, Minggu tutup (data Google Maps toko; konfirmasi ke Naila).
 * Deskripsi & catatan parkir ditulis apa adanya (3 Des 2026); cek ulang ke toko bila ada yang berubah.
 */

export interface OperatingHour {
  day: string
  time: string
}

export const SITE = {
  name: 'Xpress Photo Salatiga',
  tagline: 'Studio & Lab Cetak Digital',
  description:
    'Toko cetak foto, pas foto, stiker, pigura, dan album di Salatiga. Bisa datang langsung atau pesan lewat website.',
  address: 'Jl. Imam Bonjol No. 60, Sidorejo Lor, Salatiga, Jawa Tengah',
  addressShort: 'Jl. Imam Bonjol No. 60, Salatiga',
  parkingNote: 'Parkir di depan toko',
  /** Nomor telepon toko = nomor WhatsApp. */
  phone: '0852-2649-2880',
  whatsapp: {
    display: '0852-2649-2880',
    number: '6285226492880', // format internasional tanpa + untuk wa.me
  },
  instagram: {
    handle: '@xpressphotosalatiga',
    url: 'https://www.instagram.com/xpressphotosalatiga/',
  },
  tiktok: {
    handle: '@xpressphotosala3',
    url: 'https://www.tiktok.com/@xpressphotosala3',
  },
  facebook: {
    handle: 'Xpress Salatiga',
    url: 'https://www.facebook.com/share/18uG3HWYER/',
  },
  hours: [
    { day: 'Senin - Sabtu', time: '09.00 - 18.00 WIB' },
    { day: 'Minggu', time: 'Tutup' },
  ] satisfies OperatingHour[],
  /** Kata kunci lokasi toko asli untuk Google Maps (sama dengan alamat di atas). */
  mapQuery: 'Xpress Photo Salatiga, Jl. Imam Bonjol No.60, Sidorejo Lor, Salatiga',
}

export const WHATSAPP_URL = `https://wa.me/${SITE.whatsapp.number}`

/** Link WhatsApp ke nomor pelanggan (08… / +62…); null bila nomornya tidak dikenali. */
export function customerWhatsappUrl(phone: string, message: string): string | null {
  const digits = phone.replace(/\D/g, '')
  const number = digits.startsWith('0') ? `62${digits.slice(1)}` : digits
  return /^628\d{7,12}$/.test(number) ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : null
}

/** Link WhatsApp dengan pesan pembuka yang sudah terisi. */
export function whatsappUrl(message: string) {
  return `${WHATSAPP_URL}?text=${encodeURIComponent(message)}`
}

const encodedMapQuery = encodeURIComponent(SITE.mapQuery)

/** Peta yang bisa disematkan tanpa API key (TSD AC-12: layanan eksternal hanya di sisi klien). */
export const MAP_EMBED_URL = `https://www.google.com/maps?q=${encodedMapQuery}&output=embed`
export const MAP_OPEN_URL = `https://www.google.com/maps/search/?api=1&query=${encodedMapQuery}`
export const MAP_DIRECTIONS_URL = `https://www.google.com/maps/dir/?api=1&destination=${encodedMapQuery}`

/**
 * Rekening & QRIS toko untuk halaman Pembayaran.
 * CONTOH (dibuat bebas atas permintaan Naila): ganti dengan rekening & QRIS asli sebelum dipakai.
 */
export const PAYMENT_ACCOUNTS = {
  transfer: [
    { bank: 'Bank BCA', number: '8720 4415 26', holder: 'Xpress Photo Salatiga' },
    { bank: 'Bank BRI', number: '0123 0100 4567 503', holder: 'Xpress Photo Salatiga' },
  ],
  qris: {
    merchant: 'XPRESS PHOTO SALATIGA',
    nmid: 'ID1026000000001',
  },
}
