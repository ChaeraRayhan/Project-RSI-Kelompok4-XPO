import { useLayoutEffect } from 'react'
import { motion } from 'motion/react'
import { Outlet, useLocation } from 'react-router-dom'
import { Footer } from './Footer'
import { Navbar } from './Navbar'
import { PageErrorBoundary } from './PageErrorBoundary'
import { EASE_OUT } from '../lib/motion'
import { jumpToTop } from '../lib/smoothScroll'

/** Kerangka halaman pengunjung & customer: navbar fixed, isi halaman, footer. */
export function PublicLayout() {
  const { pathname } = useLocation()

  // Pindah halaman selalu mulai dari atas.
  useLayoutEffect(() => {
    jumpToTop()
  }, [pathname])

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="w-full flex-1 bg-background pt-20">
        {/* Hanya opacity: transform di sini akan merusak elemen fixed/sticky di dalam halaman. */}
        <motion.div
          key={pathname}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.35, ease: EASE_OUT }}
        >
          <PageErrorBoundary>
            <Outlet />
          </PageErrorBoundary>
        </motion.div>
      </main>
      <Footer />
    </div>
  )
}
