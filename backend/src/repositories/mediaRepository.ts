import { and, eq, isNull, sql } from 'drizzle-orm';
import { getDb } from '../db/index.ts';
import { media } from '../db/schema.ts';

export type MediaEntity =
  | 'kategori'
  | 'produk'
  | 'portofolio'
  | 'print_file'
  | 'pembayaran'
  | 'aset'
  | 'mitra'
  | 'pegawai'
  | 'perusahaan'
  | 'pengiriman'
  | 'jurnal'
  | 'lainnya';

export type MediaBucket = 'public' | 'private';

export interface MediaInput {
  entitas: MediaEntity;
  entitasId: number;
  bucket: MediaBucket;
  objectKey: string;
  namaAsli?: string | null;
  mimeType?: string | null;
  ukuranByte?: number | null;
  utama?: boolean;
}

/**
 * Pencatatan objek Garage ke tabel MEDIA (skema SMBD).
 *
 * Backend tetap menyimpan foto utama di kolom tunggal (foto/path_file/
 * bukti_path). MEDIA adalah indeks tambahan untuk banyak foto per entitas.
 * Semua pemanggilan dari service bersifat best-effort: kegagalan MEDIA
 * tidak boleh menggagalkan 49 endpoint yang sudah disepakati.
 */
export class MediaRepository {
  async record(values: MediaInput) {
    const db = await getDb();
    const rows = await db
      .insert(media)
      .output()
      .values({
        entitas: values.entitas,
        entitasId: values.entitasId,
        bucket: values.bucket,
        objectKey: values.objectKey,
        namaAsli: values.namaAsli ?? null,
        mimeType: values.mimeType ?? null,
        ukuranByte: values.ukuranByte ?? null,
        utama: values.utama ?? false,
      });
    return rows[0];
  }

  /** Soft-delete foto utama lama lalu catat foto utama baru dalam satu transaksi. */
  async replacePrimary(values: MediaInput) {
    const db = await getDb();
    return db.transaction(async (tx) => {
      await tx
        .update(media)
        .set({ utama: false, deletedAt: sql`SYSDATETIME()` })
        .where(
          and(
            eq(media.entitas, values.entitas),
            eq(media.entitasId, values.entitasId),
            eq(media.utama, true),
            isNull(media.deletedAt),
          ),
        );

      const rows = await tx
        .insert(media)
        .output()
        .values({
          entitas: values.entitas,
          entitasId: values.entitasId,
          bucket: values.bucket,
          objectKey: values.objectKey,
          namaAsli: values.namaAsli ?? null,
          mimeType: values.mimeType ?? null,
          ukuranByte: values.ukuranByte ?? null,
          urutan: 0,
          utama: true,
        });
      return rows[0];
    });
  }

  /** Dipakai saat entitas dihapus (soft delete seluruh media). */
  async softDeleteForEntity(entitas: MediaEntity, entitasId: number) {
    const db = await getDb();
    await db
      .update(media)
      .set({ utama: false, deletedAt: sql`SYSDATETIME()` })
      .where(
        and(
          eq(media.entitas, entitas),
          eq(media.entitasId, entitasId),
          isNull(media.deletedAt),
        ),
      );
  }

  async softDeleteByObjectKey(bucket: MediaBucket, objectKey: string) {
    const db = await getDb();
    await db
      .update(media)
      .set({ utama: false, deletedAt: sql`SYSDATETIME()` })
      .where(
        and(
          eq(media.bucket, bucket),
          eq(media.objectKey, objectKey),
          isNull(media.deletedAt),
        ),
      );
  }
}
