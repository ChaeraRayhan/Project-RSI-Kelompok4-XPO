import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { ROUTES } from '../lib/navigation'

/** Halaman 404: muncul bila alamat yang dibuka tidak ada. */
export function NotFoundPage() {
  return (
    <section className="mx-auto flex max-w-3xl flex-col items-center px-margin-mobile py-24 text-center sm:px-margin">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-container text-primary">
        <Icon name="search_off" className="text-[30px]" />
      </div>
      <h1 className="text-headline-lg text-on-surface">Halaman tidak ditemukan</h1>
      <p className="mt-2 text-body-md text-on-surface-variant">
        Alamat yang Anda buka tidak tersedia atau sudah dipindahkan.
      </p>
      <Link
        to={ROUTES.home}
        className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary-container px-5 py-2 text-label-lg text-on-primary transition-colors hover:bg-primary"
      >
        <Icon name="arrow_back" className="text-[18px]" />
        Kembali ke Beranda
      </Link>
    </section>
  )
}
