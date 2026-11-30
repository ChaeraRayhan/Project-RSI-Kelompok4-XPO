/** Bentuk satu item dari GET /api/v1/portfolios (lihat portfolioRepository di backend). */
export interface Portfolio {
  id: number
  categoryId: number
  namaKategori: string
  judul: string
  deskripsi: string | null
  fotoUrl: string | null
}
