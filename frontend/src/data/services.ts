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
    title: 'Cetak Foto Ultra HD',
    description:
      'Kertas foto silver halide dan luster premium. Warna tajam, gradasi halus, anti-pudar hingga lebih dari 25 tahun pemakaian.',
    badge: 'Lab Kalibrasi',
    badgeTone: 'primary',
    priceLabel: 'Mulai Rp 2.500 / lbr',
    image: IMAGES.SERVICE_PRINT,
    imageAlt: 'Cetak foto Ultra HD di laboratorium Xpress Photo Salatiga',
  },
  {
    icon: 'label',
    title: 'Stiker Vinyl Waterproof',
    description:
      'Cetak label produk botol, stiker kemasan UMKM, die-cut & kiss-cut presisi anti air menggunakan tinta outdoor tahan panas.',
    badge: 'Waterproof & Tahan Gores',
    badgeTone: 'secondary',
    priceLabel: 'Mulai Rp 12.000 / A3+',
    image: IMAGES.SERVICE_STICKER,
    imageAlt: 'Gulungan stiker vinyl warna-warni hasil cetak presisi',
  },
  {
    icon: 'filter_frames',
    title: 'Frame Foto Kayu & Fiber',
    description:
      'Koleksi pigura minimalis modern, bingkai ukir klasik, hingga bingkai block canvas elegan untuk ruang tamu dan wisuda.',
    badge: 'Desain Custom',
    badgeTone: 'primary',
    priceLabel: 'Mulai Rp 25.000 / frame',
    image: IMAGES.SERVICE_FRAME,
    imageAlt: 'Pigura kayu dan fiber minimalis di studio',
  },
  {
    icon: 'menu_book',
    title: 'Album Foto Hardcover',
    description:
      'Album kenangan wisuda, pernikahan, dan yearbook sekolah dengan jilid hardcover tebal, laminasi doff/glossy awet.',
    badge: 'Lay-flat Binding',
    badgeTone: 'secondary',
    priceLabel: 'Mulai Rp 150.000',
    image: IMAGES.SERVICE_ALBUM,
    imageAlt: 'Album foto hardcover lay-flat yang terbuka di atas meja',
  },
  {
    icon: 'layers',
    title: 'Print Digital Laser A3+',
    description:
      'Solusi cetak sertifikat, booklet, poster promosi, kartu nama, menu resto dengan kertas Art Paper, Art Carton, & Linen.',
    badge: 'Mesin Fuji Laser',
    badgeTone: 'primary',
    priceLabel: 'Mulai Rp 6.000 / lbr',
    image: IMAGES.SERVICE_LASER,
    imageAlt: 'Mesin print digital laser mencetak sertifikat dan brosur A3+',
  },
  {
    icon: 'camera',
    title: 'Foto Studio & Event',
    description:
      'Sesi foto wisuda UKSW & IAIN Salatiga, pas foto instan biometrik visa, foto grup sahabat, serta peliputan dokumentasi acara.',
    badge: 'Lighting Profesional',
    badgeTone: 'primary',
    priceLabel: 'Mulai Rp 50.000 / sesi',
    image: IMAGES.SERVICE_STUDIO,
    imageAlt: 'Studio foto dan dokumentasi event Xpress Photo Salatiga',
  },
]
