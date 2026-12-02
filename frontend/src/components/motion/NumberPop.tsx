import { motion } from 'motion/react'
import { EASE_OUT } from '../../lib/motion'

/** Nilai yang "mengganti diri" dengan gerak kecil setiap kali berubah (jumlah, total). */
export function NumberPop({ value }: { value: string | number }) {
  return (
    <motion.span
      key={value}
      className="inline-block tabular-nums"
      initial={{ opacity: 0.2, y: -5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: EASE_OUT }}
    >
      {value}
    </motion.span>
  )
}
