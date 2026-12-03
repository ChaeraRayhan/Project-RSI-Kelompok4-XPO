import { IMAGES } from '../lib/images'

export interface ServiceItem {
  icon: string
  title: string
  description: string
  badge: string
  badgeTone: 'primary' | 'secondary'
  priceLabel: string
  image: string
  imageAlt: string
}

/**
 * Layanan di Beranda (statis). Nanti bisa diambil dari GET /categories
 * (nama + deskripsi kategori), dengan tombol Detail ke /katalog?category=<id>.
 */
export const SERVICES: ServiceItem[] = [
  {
    icon: 'photo',
    title: 'Cetak Foto',
    description:
      'Cetak foto berbagai ukuran, dari 4R sampai 10R, untuk foto keluarga, wisuda, atau kenang-kenangan.',
    badge: 'Bisa pesan online',
    badgeTone: 'primary',
    priceLabel: 'Lihat harga di katalog',
    image: IMAGES.SERVICE_PRINT,
    imageAlt: 'Contoh hasil cetak foto Xpress Photo Salatiga',
  },
  {
    icon: 'label',
    title: 'Cetak Stiker',
    description:
      'Cetak stiker dari desain atau foto Anda, misalnya untuk label produk atau hiasan.',
    badge: 'Bisa pesan online',
    badgeTone: 'secondary',
    priceLabel: 'Lihat harga di katalog',
    image: IMAGES.SERVICE_STICKER,
    imageAlt: 'Contoh hasil cetak stiker',
  },
  {
    icon: 'filter_frames',
    title: 'Pigura Foto',
    description:
      'Pigura untuk foto yang sudah dicetak, dengan beberapa pilihan ukuran dan model.',
    badge: 'Tersedia di toko',
    badgeTone: 'primary',
    priceLabel: 'Lihat harga di katalog',
    image: IMAGES.SERVICE_FRAME,
    imageAlt: 'Contoh pigura foto di toko',
  },
  {
    icon: 'menu_book',
    title: 'Album Foto',
    description:
      'Album untuk menyimpan foto wisuda, pernikahan, atau acara keluarga dalam satu buku.',
    badge: 'Tanya di toko',
    badgeTone: 'secondary',
    priceLabel: 'Tanya lewat WhatsApp',
    image: IMAGES.SERVICE_ALBUM,
    imageAlt: 'Contoh album foto',
  },
  {
    icon: 'layers',
    title: 'Print Digital',
    description:
      'Cetak dokumen, sertifikat, atau poster ukuran kecil sampai A3.',
    badge: 'Tanya di toko',
    badgeTone: 'primary',
    priceLabel: 'Tanya lewat WhatsApp',
    image: IMAGES.SERVICE_LASER,
    imageAlt: 'Contoh hasil print digital',
  },
  {
    icon: 'camera',
    title: 'Foto Studio & Pas Foto',
    description:
      'Foto di studio untuk pas foto dokumen, foto wisuda, atau foto bersama keluarga dan teman.',
    badge: 'Datang ke toko',
    badgeTone: 'primary',
    priceLabel: 'Tanya lewat WhatsApp',
    image: IMAGES.SERVICE_STUDIO,
    imageAlt: 'Studio foto Xpress Photo Salatiga',
  },
]
