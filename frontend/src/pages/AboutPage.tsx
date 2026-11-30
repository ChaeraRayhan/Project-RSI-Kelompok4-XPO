import { useState } from 'react'
import type { ReactNode } from 'react'
import { Icon } from '../components/Icon'
import { Reveal } from '../components/motion/Reveal'
import { WordReveal } from '../components/motion/WordReveal'
import { PageHero } from '../components/PageHero'
import { IMAGES } from '../lib/images'
import {
  MAP_DIRECTIONS_URL,
  MAP_EMBED_URL,
  MAP_OPEN_URL,
  SITE,
  WHATSAPP_URL,
} from '../lib/site'

/*
 * Halaman Tentang Kami (publik). Seluruh isinya statis: tidak memanggil API.
 * WhatsApp, Instagram, TikTok, Facebook, dan Google Maps hanya berupa tautan/sematan
 * di sisi klien (TSD 1.2 & AC-12).
 * Hero memakai PageHero seragam (foto asli toko buram + merah); foto ruang display: public/images/xpo-ruang-display.jpg.
 * Bagian "Komitmen Kami untuk Hasil Terbaik" dihapus (permintaan Naila 26 Nov).
 */

interface FeatureItem {
  icon: string
  title: string
  description: string
}

interface SocialItem {
  name: string
  icon: string
  handle: string
  description: string
  cta: string
  href: string
  iconClass: string
  accentClass: string
}

const STRENGTHS: FeatureItem[] = [
  {
    icon: 'photo_camera',
    title: 'Kualitas Terbaik',
    description: 'Hasil cetak tajam, warna akurat & anti pudar hingga puluhan tahun.',
  },
  {
    icon: 'verified_user',
    title: 'Pelayanan Profesional',
    description: 'Kru ramah siap mendampingi kebutuhan framing dan editing visual Anda.',
  },
  {
    icon: 'schedule',
    title: 'Proses Cepat & Tepat',
    description: 'Cetak pasfoto & foto kilat siap tunggu, pesanan besar selesai tepat janji.',
  },
  {
    icon: 'payments',
    title: 'Harga Terjangkau',
    description: 'Standar mutu premium dengan penawaran hemat bersahabat.',
  },
]

const SOCIALS: SocialItem[] = [
  {
    name: 'WhatsApp',
    icon: 'chat',
    handle: SITE.whatsapp.display,
    description: 'Konsultasi kilat, kirim file foto siap cetak & konfirmasi pesanan harian.',
    cta: 'Chat Sekarang',
    href: WHATSAPP_URL,
    iconClass: 'bg-surface-container text-primary',
    accentClass: 'text-primary',
  },
  {
    name: 'Instagram',
    icon: 'photo_camera',
    handle: SITE.instagram.handle,
    description: 'Katalog inspirasi frame, contoh album wisuda & portofolio hasil cetakan premium.',
    cta: 'Follow Instagram',
    href: SITE.instagram.url,
    iconClass: 'bg-surface-container text-primary',
    accentClass: 'text-primary',
  },
  {
    name: 'TikTok',
    icon: 'videocam',
    handle: SITE.tiktok.handle,
    description: 'Behind the scenes proses cetak presisi, unboxing frame & tips memilih kertas foto.',
    cta: 'Tonton Video',
    href: SITE.tiktok.url,
    iconClass: 'bg-inverse-surface text-inverse-on-surface',
    accentClass: 'text-on-surface',
  },
  {
    name: 'Facebook',
    icon: 'public',
    handle: SITE.facebook.handle,
    description: 'Informasi promo komunitas, jam operasional hari raya & ulasan pelanggan warga Salatiga.',
    cta: 'Kunjungi Laman',
    href: SITE.facebook.url,
    iconClass: 'bg-secondary-container text-on-secondary-container',
    accentClass: 'text-secondary',
  },
]

const ABOUT_STATS = [
  { value: 'Salatiga', label: 'Lokasi toko' },
  { value: SITE.hours[0].time.replace(' WIB', '').replace(' - ', '–'), label: `${SITE.hours[0].day} (WIB)` },
  { value: 'Lab', label: 'Standar cetak laboratorium' },
  { value: 'Ambil/Kirim', label: 'Ambil di toko atau dikirim' },
]

const SECTION_CONTAINER = 'mx-auto w-full max-w-7xl px-margin-mobile sm:px-margin'
const EYEBROW = 'text-label-sm font-bold tracking-wider text-primary uppercase'
const SECTION_TITLE = 'mt-1 text-headline-lg-mobile text-on-surface sm:text-headline-lg'

export function AboutPage() {
  return (
    <div className="flex w-full flex-col">
      <PageHero
        crumb="Tentang Kami"
        title={SITE.name}
        description="Lebih dari sekadar foto, kami hadir dengan dedikasi tinggi untuk mengabadikan momen paling berharga Anda melalui standar cetak laboratorium & sentuhan visual istimewa."
        stats={ABOUT_STATS}
      />

      {/* Profil studio & keunggulan */}
      <section className={`${SECTION_CONTAINER} py-14 lg:py-20`}>
        <div className="grid grid-cols-1 items-center gap-gutter lg:grid-cols-12">
          <div className="group relative lg:col-span-5">
            <div className="relative overflow-hidden rounded-2xl border border-outline-variant/30 bg-surface-container-low shadow-md">
              <StudioPhoto />
              <div className="absolute inset-0 bg-linear-to-t from-inverse-surface/85 via-inverse-surface/20 to-transparent" />
              <div className="absolute right-5 bottom-5 left-5 text-on-primary">
                <span className="rounded-md bg-primary px-2.5 py-1 text-label-sm tracking-wider text-on-primary uppercase">
                  Studio Salatiga
                </span>
                <p className="mt-1.5 text-headline-sm text-surface-bright">
                  Ruang Display &amp; Konsultasi Nyaman
                </p>
                <p className="mt-0.5 text-body-sm text-primary-fixed">{SITE.addressShort}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-6 lg:col-span-7 lg:pl-4">
            <div>
              <span className={EYEBROW}>Tentang Kami</span>
              <WordReveal className={SECTION_TITLE}>Solusi Cetak &amp; Fotografi Modern Terpercaya di Salatiga</WordReveal>
              <p className="mt-3 text-body-md leading-relaxed text-on-surface-variant">
                {SITE.name} adalah penyedia layanan fotografi dan percetakan digital profesional yang
                berkomitmen menghadirkan kualitas terbaik. Kami memahami bahwa setiap foto bukan
                sekadar lembaran kertas, melainkan cerita hidup, kehangatan keluarga, dan jejak
                langkah yang patut dijaga utuh sepanjang masa.
              </p>
              <p className="mt-2 text-body-md leading-relaxed text-on-surface-variant">
                Dengan dukungan mesin cetak beresolusi tinggi, kalibrasi warna presisi laboratorium,
                serta pemilihan bahan pigura kayu pilihan, kami siap melayani cetak kilat, pasfoto
                resmi ijazah/visa, album kolase eksklusif, hingga restorasi arsip foto lawas.
              </p>
            </div>

            <div className="flex items-center gap-4 rounded-xl border border-outline-variant/30 bg-surface-container-low p-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary shadow-sm">
                <Icon name="auto_fix_high" className="text-[24px]" />
              </div>
              <div className="flex flex-col">
                <span className="text-headline-sm text-on-surface">
                  Jadikan Setiap Momen Lebih Berarti Bersama Kami
                </span>
                <span className="text-body-sm text-on-surface-variant">
                  Karena setiap kenangan berharga Anda layak dinikmati dalam kualitas visual sempurna.
                </span>
              </div>
            </div>

            <Reveal as="ul" className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
              {STRENGTHS.map((item) => (
                <li
                  key={item.title}
                  className="lift flex flex-col rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 shadow-sm hover:border-primary/40"
                >
                  <div className="mb-3 flex items-center gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-outline-variant/20 bg-surface-container-low text-primary shadow-sm">
                      <Icon name={item.icon} className="text-[24px]" />
                    </div>
                    <h3 className="text-headline-sm leading-snug text-on-surface">{item.title}</h3>
                  </div>
                  <p className="text-body-sm leading-relaxed text-on-surface-variant">
                    {item.description}
                  </p>
                </li>
              ))}
            </Reveal>
          </div>
        </div>
      </section>

      {/* Lokasi */}
      <section className={`${SECTION_CONTAINER} py-14 lg:py-20`}>
        <div className="mb-8 flex flex-col">
          <span className={EYEBROW}>Lokasi &amp; Studio Fisik</span>
          <WordReveal className={SECTION_TITLE}>Kunjungi Studio Kami di Salatiga</WordReveal>
          <p className="mt-1.5 max-w-2xl text-body-md text-on-surface-variant">
            Terletak di jantung kota Salatiga dengan akses mudah dijangkau dari berbagai sudut kota,
            fasilitas parkir luas, dan ruang ber-AC yang nyaman.
          </p>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-gutter lg:grid-cols-12">
          <div className="flex flex-col justify-between rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-6 shadow-md sm:p-8 lg:col-span-4">
            <div className="flex flex-col gap-6">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary shadow-sm">
                  <Icon name="storefront" className="text-[26px]" />
                </div>
                <div>
                  <h3 className="text-headline-sm text-on-surface">{SITE.name}</h3>
                  <p className="text-body-sm font-semibold text-primary">{SITE.tagline}</p>
                </div>
              </div>

              <div className="flex flex-col gap-4">
                <InfoRow icon="location_on" label="Alamat Lengkap">
                  <p className="mt-0.5 text-body-sm text-on-surface-variant">{SITE.address}</p>
                  <span className="mt-1 flex items-center gap-1 text-body-sm font-medium text-primary">
                    <Icon name="local_parking" className="text-[16px]" />
                    {SITE.parkingNote}
                  </span>
                </InfoRow>

                <InfoRow icon="schedule" label="Jam Operasional">
                  <dl className="mt-1 flex flex-col gap-0.5">
                    {SITE.hours.map((hour) => (
                      <div
                        key={hour.day}
                        className="flex items-center justify-between gap-4 text-body-sm text-on-surface-variant"
                      >
                        <dt>{hour.day}:</dt>
                        <dd className="font-semibold text-on-surface">{hour.time}</dd>
                      </div>
                    ))}
                  </dl>
                </InfoRow>

                <InfoRow icon="call" label="Telepon & WhatsApp">
                  <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="mt-0.5 text-body-sm text-on-surface-variant hover:text-primary">
                    {SITE.phone}
                  </a>
                </InfoRow>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3 pt-6 sm:flex-row">
              <a
                href={MAP_DIRECTIONS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="press flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-label-lg text-on-primary shadow-sm transition-colors hover:bg-primary-container"
              >
                <Icon name="directions" className="text-[18px]" />
                <span>Petunjuk Arah</span>
              </a>
              <a
                href={MAP_OPEN_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="press flex h-11 items-center justify-center gap-1.5 rounded-xl border border-outline-variant/30 bg-surface-container-low px-4 text-label-lg text-primary transition-colors hover:bg-surface-container"
              >
                <Icon name="open_in_new" className="text-[18px]" />
                <span>Buka Peta</span>
              </a>
            </div>
          </div>

          <div className="relative min-h-[380px] overflow-hidden rounded-2xl border border-outline-variant/30 bg-surface-container-low shadow-md lg:col-span-8">
            <iframe
              src={MAP_EMBED_URL}
              title={`Peta lokasi ${SITE.name}`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
              className="absolute inset-0 h-full w-full border-0"
            />
          </div>
        </div>
      </section>

      {/* Media sosial */}
      <section className="w-full border-y border-outline-variant/30 bg-surface-container-low/50 py-14 lg:py-20">
        <div className={SECTION_CONTAINER}>
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <span className={EYEBROW}>Terhubung Bersama Kami</span>
            <WordReveal className={SECTION_TITLE}>Saluran Media Sosial &amp; Layanan Pelanggan</WordReveal>
            <p className="mt-2 text-body-md text-on-surface-variant">
              Ikuti karya terbaru, promo diskon cetak pelajar/mahasiswa, tips fotografi, atau
              konsultasikan pesanan Anda secara langsung.
            </p>
          </div>

          <Reveal as="ul" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SOCIALS.map((social) => (
              <li key={social.name} className="flex">
                <a
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="lift group flex w-full flex-col justify-between rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 shadow-sm"
                >
                  <div>
                    <div
                      className={`mb-4 flex h-12 w-12 items-center justify-center rounded-xl transition-transform group-hover:scale-110 ${social.iconClass}`}
                    >
                      <Icon name={social.icon} className="text-[28px]" />
                    </div>
                    <h3 className="text-headline-sm text-on-surface">{social.name}</h3>
                    <span className={`mt-0.5 block text-label-sm font-bold ${social.accentClass}`}>
                      {social.handle}
                    </span>
                    <p className="mt-2 text-body-sm text-on-surface-variant">{social.description}</p>
                  </div>
                  <div
                    className={`mt-4 flex items-center justify-between pt-4 text-label-md font-semibold ${social.accentClass}`}
                  >
                    <span>{social.cta}</span>
                    <Icon
                      name="arrow_forward"
                      className="nudge text-[18px]"
                    />
                  </div>
                </a>
              </li>
            ))}
          </Reveal>
        </div>
      </section>
    </div>
  )
}

interface InfoRowProps {
  icon: string
  label: string
  children: ReactNode
}

function InfoRow({ icon, label, children }: InfoRowProps) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-container-low text-primary">
        <Icon name={icon} className="text-[20px]" />
      </div>
      <div className="flex w-full flex-col">
        <span className="text-label-md font-semibold text-on-surface">{label}</span>
        {children}
      </div>
    </div>
  )
}

/** Foto asli ruang display toko; bila file belum ada, tampil kotak netral (bukan gambar rusak). */
function StudioPhoto() {
  const [isMissing, setIsMissing] = useState(false)
  if (isMissing) {
    return (
      <div className="flex h-[320px] w-full flex-col items-center justify-center gap-2 bg-surface-container text-outline sm:h-[420px]">
        <Icon name="storefront" className="text-[48px]" />
        <span className="text-label-md">Foto toko menyusul</span>
      </div>
    )
  }
  return (
    <img
      src={IMAGES.ABOUT_STUDIO}
      alt="Ruang display dan konsultasi Xpress Photo Salatiga"
      loading="lazy"
      onError={() => setIsMissing(true)}
      className="h-[320px] w-full photo-zoom object-cover sm:h-[420px]"
    />
  )
}
