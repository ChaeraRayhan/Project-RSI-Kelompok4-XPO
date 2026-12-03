import { motion } from 'motion/react'
import { BrandIcon } from './BrandIcon'
import { SPRING_SOFT } from '../lib/motion'
import { WHATSAPP_URL } from '../lib/site'

/** Tombol WhatsApp melayang di pojok kanan bawah. */
export function FloatingWhatsAppButton() {
  return (
    <motion.a
      initial={{ opacity: 0, scale: 0.4 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ ...SPRING_SOFT, delay: 0.9 }}
      href={WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Hubungi kami lewat WhatsApp"
      className="fixed right-6 bottom-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-whatsapp text-white press shadow-xl hover:scale-105"
    >
      <BrandIcon brand="whatsapp" className="h-8 w-8" />
    </motion.a>
  )
}
