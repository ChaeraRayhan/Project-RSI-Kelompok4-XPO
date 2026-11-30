import { useState } from 'react'
import { Icon } from './Icon'

interface PhotoProps {
  src: string | null
  alt: string
}

/** Foto dari API: tempat kosong berkilau → foto memudar masuk; foto kosong/rusak → keterangan. */
export function Photo({ src, alt }: PhotoProps) {
  // Disimpan per alamat, jadi otomatis kembali ke awal bila fotonya diganti.
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null)
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  if (!src || failedSrc === src) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-outline">
        <Icon name="image" className="text-[40px]" />
        <span className="text-label-sm">Foto belum tersedia</span>
      </div>
    )
  }

  const isLoaded = loadedSrc === src
  return (
    <>
      {!isLoaded && <div aria-hidden="true" className="skeleton absolute inset-0" />}
      <img
        // Gambar dari cache bisa selesai sebelum onLoad terpasang.
        ref={(image) => {
          if (image?.complete && image.naturalWidth > 0 && !isLoaded) setLoadedSrc(src)
        }}
        src={src}
        alt={alt}
        loading="lazy"
        onLoad={() => setLoadedSrc(src)}
        onError={() => setFailedSrc(src)}
        className={`photo-zoom h-full w-full object-cover ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </>
  )
}
