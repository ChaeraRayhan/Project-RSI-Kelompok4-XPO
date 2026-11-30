import { Icon } from './Icon'
import { WHATSAPP_URL } from '../lib/site'

/** Tombol WhatsApp melayang di pojok kanan bawah. */
export function FloatingWhatsAppButton() {
  return (
    <a
      href={WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Hubungi kami lewat WhatsApp"
      className="fixed right-6 bottom-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-whatsapp text-white shadow-xl transition-transform hover:scale-105 active:scale-95"
    >
      <Icon name="chat" className="text-[30px]" />
    </a>
  )
}
