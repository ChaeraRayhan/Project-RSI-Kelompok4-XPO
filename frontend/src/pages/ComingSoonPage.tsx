import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { ROUTES } from '../lib/navigation'

interface ComingSoonPageProps {
  title: string
}

/** Pengganti sementara untuk halaman yang desainnya belum dikonversi. */
export function ComingSoonPage({ title }: ComingSoonPageProps) {
  return (
    <section className="mx-auto flex max-w-3xl flex-col items-center px-margin-mobile py-24 text-center sm:px-margin">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-container text-primary">
        <Icon name="construction" className="text-[30px]" />
      </div>
      <h1 className="text-headline-lg text-on-surface">{title}</h1>
      <p className="mt-2 text-body-md text-on-surface-variant">Halaman ini sedang disiapkan.</p>
      <Link
        to={ROUTES.about}
        className="mt-6 rounded-full bg-primary-container px-5 py-2 text-label-lg text-on-primary transition-colors hover:bg-primary"
      >
        Lihat Tentang Kami
      </Link>
    </section>
  )
}
