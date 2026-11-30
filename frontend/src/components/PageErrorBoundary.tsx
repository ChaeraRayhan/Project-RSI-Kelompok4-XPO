import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { Icon } from './Icon'

interface PageErrorBoundaryProps {
  children: ReactNode
}

interface PageErrorBoundaryState {
  error: Error | null
}

/*
 * Pengaman tampilan: bila sebuah halaman gagal digambar (mis. data dari backend tidak sesuai dugaan),
 * yang muncul adalah pesan ini, BUKAN layar putih. Navbar/sidebar tetap bisa dipakai.
 * Dipasang di PublicLayout & AdminLayout dengan key = pathname, jadi pindah halaman otomatis mengulang dari awal.
 */
export class PageErrorBoundary extends Component<PageErrorBoundaryProps, PageErrorBoundaryState> {
  state: PageErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): PageErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Tetap dicatat di Console (F12) supaya penyebabnya mudah dilacak.
    console.error('Halaman gagal ditampilkan:', error, info.componentStack)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <div role="alert" className="mx-auto flex max-w-lg flex-col items-center gap-3 px-margin-mobile py-16 text-center">
        <Icon name="error" className="text-[44px] text-error" />
        <h2 className="text-headline-sm text-on-surface">Halaman ini gagal ditampilkan</h2>
        <p className="text-body-md text-on-surface-variant">
          Terjadi kesalahan saat menampilkan halaman. Coba muat ulang. Bila masih terjadi, kirimkan pesan di bawah ini ke tim pengembang.
        </p>
        <code className="max-w-full rounded-lg bg-surface-container px-3 py-2 text-body-sm break-words text-on-surface">{error.message}</code>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-2 rounded-xl bg-primary px-5 py-2.5 text-label-lg text-on-primary hover:bg-primary-container"
        >
          Muat Ulang Halaman
        </button>
      </div>
    )
  }
}
