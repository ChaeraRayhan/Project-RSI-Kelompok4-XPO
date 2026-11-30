export function createOrderNumber(datePart: string, sequence: number): string {
  if (!/^\d{8}$/.test(datePart) || !Number.isInteger(sequence) || sequence < 1 || sequence > 9999) {
    throw new RangeError('Tanggal atau urutan nomor pesanan tidak valid');
  }
  return `XPO-${datePart}-${String(sequence).padStart(4, '0')}`;
}