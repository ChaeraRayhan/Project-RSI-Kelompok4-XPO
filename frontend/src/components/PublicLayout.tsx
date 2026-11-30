import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Footer } from './Footer'
import { Navbar } from './Navbar'
import { PageErrorBoundary } from './PageErrorBoundary'

/** Kerangka halaman pengunjung & customer: navbar fixed, isi halaman, footer. */
export function PublicLayout() {
  const { pathname } = useLocation()

  // Pindah halaman selalu mulai dari atas.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="w-full flex-1 bg-background pt-20">
        <PageErrorBoundary key={pathname}>
          <Outlet />
        </PageErrorBoundary>
      </main>
      <Footer />
    </div>
  )
}
