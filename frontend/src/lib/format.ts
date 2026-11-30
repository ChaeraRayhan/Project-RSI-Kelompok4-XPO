const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

/** 150000 → "Rp 150.000" */
export function formatRupiah(value: number) {
  return rupiahFormatter.format(value).replace(/ /g, ' ')
}

const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

/** Waktu dari server (UTC) ditampilkan dalam zona waktu browser. */
export function formatDateTime(value: string | Date) {
  return dateTimeFormatter.format(new Date(value))
}
