import { AppError } from '../errors/AppError.ts';
import { NotFoundError } from '../errors/NotFoundError.ts';
import { AuditLogRepository } from '../repositories/auditlogRepository.ts';
import { MediaRepository } from '../repositories/mediaRepository.ts';
import { ProductRepository } from '../repositories/productRepository.ts';
import { buildMeta } from '../utils/response.ts';
import { resolveSubkategori } from '../utils/productSubcategory.ts';
import { StorageService } from './storageService.ts';
import type { AuthUser } from '../utils/jwt.ts';
import type { UploadedImage } from '../middlewares/upload.ts';
import type { ProductInput, ProductUpdateInput, ProductListQuery } from '../validators/productValidator.ts';

function getSqlErrorNumber(error: unknown): number | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 5; depth += 1) {
    if (typeof current !== 'object' || current === null) return undefined;
    const number = (current as { number?: unknown }).number;
    if (typeof number === 'number') return number;
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}

type ProductRow = NonNullable<Awaited<ReturnType<ProductRepository['findById']>>>;

export class ProductService {
  constructor(
    private readonly productRepository: ProductRepository = new ProductRepository(),
    private readonly auditLogRepository: AuditLogRepository = new AuditLogRepository(),
    private readonly storageService: StorageService = new StorageService(),
    private readonly mediaRepository: MediaRepository = new MediaRepository(),
  ) {}

  // TSD #12: harga hanya tampil untuk pengguna yang login; selain itu null.
  private toDto(product: ProductRow, includePrice: boolean) {
    const { harga, foto, ...fields } = product;
    const photoFields = { fotoUrl: this.storageService.publicUrl(foto) };
    return {
      ...fields,
      ...photoFields,
      harga: includePrice ? Number(harga) : null,
    };
  }

  private async ensureUniqueName(nama: string, excludeId?: number): Promise<void> {
    if (await this.productRepository.findByName(nama, excludeId)) {
      throw new AppError(409, 'Nama produk sudah digunakan', null, 'ERR-CNF-01');
    }
  }

  private toAuditSnapshot(product: ProductRow) {
    const { harga, foto, ...fields } = product;
    return { ...fields, harga: Number(harga), fotoKey: foto };
  }

  private async removeUploadedPhoto(key: string): Promise<void> {
    try {
      await this.storageService.remove('public', key);
    } catch (error) {
      console.error(`Gagal membersihkan foto produk ${key}:`, error);
    }
  }

  async list(query: ProductListQuery, user?: AuthUser) {
    if (query.categoryId !== undefined) {
      await this.ensureCategoryExists(query.categoryId);
    }

    const result = await this.productRepository.findMany({
      ...query,
      offset: (query.page - 1) * query.limit,
    });
    return {
      data: result.rows.map((product) => this.toDto(product, user !== undefined)),
      meta: buildMeta(query.page, query.limit, Number(result.total)),
    };
  }

  async getById(id: number, user?: AuthUser) {
    const product = await this.productRepository.findById(id);
    const isStaff = user?.role === 'admin' || user?.role === 'super_admin';
    // Produk arsip/nonaktif tidak tampil di katalog; staf tetap bisa membukanya.
    if (!product || (product.status !== 'aktif' && !isStaff)) {
      throw new NotFoundError('Produk belum tersedia saat ini.', 'ERR-KTL-01');
    }
    return this.toDto(product, user !== undefined);
  }

  private async ensureCategoryExists(categoryId: number): Promise<void> {
    if (!(await this.productRepository.categoryExists(categoryId))) {
      throw new NotFoundError('Kategori tidak ditemukan');
    }
  }

  /**
   * Subkategori final: pilihan admin bila sah untuk kategorinya, bila kosong ditebak dari nama produk
   * (mis. nama mengandung "album magnetik" → Album Magnetik). Kategori tanpa subkategori → null.
   * Juga memastikan kategori ada (404 bila tidak).
   */
  private async withSubkategori<T extends ProductInput>(input: T): Promise<T> {
    const categoryName = await this.productRepository.findCategoryName(input.categoryId);
    if (categoryName === undefined) throw new NotFoundError('Kategori tidak ditemukan');
    return { ...input, subkategori: resolveSubkategori(categoryName, input.nama, input.subkategori) };
  }

  async create(actor: AuthUser, rawInput: ProductInput, image?: UploadedImage) {
    // TSD #14: gambar wajib pada pembuatan produk.
    if (!image) {
      throw new AppError(422, 'Field wajib atau nilai tidak valid', null, 'ERR-UGP-04');
    }
    const input = await this.withSubkategori(rawInput);
    await this.ensureUniqueName(input.nama);

    const fotoKey = this.storageService.productKey(image.ext);
    await this.storageService.upload('public', fotoKey, image.buffer, image.contentType);

    let product;
    try {
      product = await this.productRepository.create(input, fotoKey);
    } catch (error) {
      if (fotoKey) await this.removeUploadedPhoto(fotoKey);
      if (getSqlErrorNumber(error) === 547) {
        throw new NotFoundError('Kategori tidak ditemukan');
      }
      throw error;
    }
    if (!product) {
      if (fotoKey) await this.removeUploadedPhoto(fotoKey);
      throw new AppError(500, 'Produk gagal dibuat');
    }

    await this.auditLogRepository.log({
      userId: actor.id,
      action: 'PRODUCT_CREATE',
      targetTable: 'PRODUCTS',
      targetId: product.id,
      metadata: { nama: product.nama, categoryId: product.categoryId },
    });

    try {
      await this.mediaRepository.record({
        entitas: 'produk',
        entitasId: product.id,
        bucket: 'public',
        objectKey: fotoKey,
        namaAsli: image.originalName,
        mimeType: image.contentType,
        ukuranByte: image.size,
        utama: true,
      });
    } catch (mediaError) {
      console.error(`Gagal mencatat MEDIA produk ${fotoKey}:`, mediaError);
    }

    return this.toDto(product, true);
  }

  async update(actor: AuthUser, id: number, rawInput: ProductUpdateInput, image?: UploadedImage) {
    const before = await this.productRepository.findById(id);
    if (!before || before.status === 'arsip') throw new NotFoundError('Produk tidak ditemukan');
    const input = await this.withSubkategori(rawInput);
    await this.ensureUniqueName(input.nama, id);

    let newFotoKey: string | undefined;
    if (image) {
      newFotoKey = this.storageService.productKey(image.ext);
      await this.storageService.upload('public', newFotoKey, image.buffer, image.contentType);
    }

    let after;
    try {
      after = await this.productRepository.update(id, input, newFotoKey);
    } catch (error) {
      if (newFotoKey) await this.removeUploadedPhoto(newFotoKey);
      if (getSqlErrorNumber(error) === 547) {
        throw new NotFoundError('Kategori tidak ditemukan');
      }
      throw error;
    }
    if (!after) {
      if (newFotoKey) await this.removeUploadedPhoto(newFotoKey);
      const current = await this.productRepository.findById(id);
      if (current && input.stokAwal !== undefined && current.stok !== input.stokAwal) {
        throw new AppError(
          409,
          `Stok berubah dari ${input.stokAwal} menjadi ${current.stok} karena ada pesanan. Periksa lagi lalu simpan ulang.`,
          null,
          'ERR-STK-01',
        );
      }
      throw new NotFoundError('Produk tidak ditemukan');
    }

    if (newFotoKey && image) {
      try {
        await this.mediaRepository.replacePrimary({
          entitas: 'produk',
          entitasId: id,
          bucket: 'public',
          objectKey: newFotoKey,
          namaAsli: image.originalName,
          mimeType: image.contentType,
          ukuranByte: image.size,
          utama: true,
        });
      } catch (mediaError) {
        console.error(`Gagal memperbarui MEDIA produk ${newFotoKey}:`, mediaError);
      }
    }

    if (newFotoKey && before.foto) {
      try {
        await this.storageService.remove('public', before.foto);
      } catch (error) {
        console.error(`Gagal menghapus foto lama produk ${before.foto}:`, error);
      }
    }

    await this.auditLogRepository.log({
      userId: actor.id,
      action: 'PRODUCT_UPDATE',
      targetTable: 'PRODUCTS',
      targetId: id,
      metadata: {
        before: this.toAuditSnapshot(before),
        after: this.toAuditSnapshot(after),
      },
    });
    return this.toDto(after, true);
  }

  async delete(actor: AuthUser, id: number): Promise<{ mode: 'deleted' | 'archived' }> {
    const product = await this.productRepository.findById(id);
    if (!product || product.status === 'arsip') throw new NotFoundError('Produk tidak ditemukan');

    const result = await this.productRepository.deleteOrArchive(id);
    if (result === 'missing') throw new NotFoundError('Produk tidak ditemukan');

    // Foto hanya dihapus bila produk benar-benar dihapus; produk arsip tetap
    // dirujuk oleh riwayat pesanan.
    if (result === 'deleted' && product.foto) {
      try {
        await this.storageService.remove('public', product.foto);
      } catch (error) {
        console.error(`Gagal menghapus foto produk ${product.foto}:`, error);
      }
      try {
        await this.mediaRepository.softDeleteForEntity('produk', id);
      } catch (mediaError) {
        console.error(`Gagal menandai MEDIA produk ${id} terhapus:`, mediaError);
      }
    }

    await this.auditLogRepository.log({
      userId: actor.id,
      action: result === 'deleted' ? 'PRODUCT_DELETE' : 'PRODUCT_ARCHIVE',
      targetTable: 'PRODUCTS',
      targetId: id,
      metadata: { nama: product.nama, mode: result },
    });
    return { mode: result };
  }
}
