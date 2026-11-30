import { AppError } from '../errors/AppError.ts';
import { NotFoundError } from '../errors/NotFoundError.ts';
import { AuditLogRepository } from '../repositories/auditlogRepository.ts';
import { MediaRepository } from '../repositories/mediaRepository.ts';
import { PortfolioRepository } from '../repositories/portfolioRepository.ts';
import { buildMeta } from '../utils/response.ts';
import type { AuthUser } from '../utils/jwt.ts';
import type { UploadedImage } from '../middlewares/upload.ts';
import type { PortfolioInput, PortfolioListQuery } from '../validators/portfolioValidator.ts';
import { StorageService } from './storageService.ts';

type PortfolioRow = NonNullable<Awaited<ReturnType<PortfolioRepository['findById']>>>;

export class PortfolioService {
  constructor(
    private readonly portfolioRepository: PortfolioRepository = new PortfolioRepository(),
    private readonly storageService: StorageService = new StorageService(),
    private readonly auditLogRepository: AuditLogRepository = new AuditLogRepository(),
    private readonly mediaRepository: MediaRepository = new MediaRepository(),
  ) {}

  private toDto(row: PortfolioRow) {
    const { foto, ...fields } = row;
    return { ...fields, fotoUrl: this.storageService.publicUrl(foto) };
  }

  private async removePhoto(key: string): Promise<void> {
    try {
      await this.storageService.remove('public', key);
    } catch (error) {
      console.error(`Gagal menghapus foto portofolio ${key}:`, error);
    }
  }

  private async ensureCategory(categoryId: number): Promise<void> {
    if (!(await this.portfolioRepository.categoryExists(categoryId))) {
      throw new AppError(422, 'Kategori tidak valid', null, 'ERR-VAL-01');
    }
  }

  async list(query: PortfolioListQuery) {
    const result = await this.portfolioRepository.findMany({
      categoryId: query.categoryId,
      page: query.page,
      limit: query.limit,
    });
    return {
      data: result.rows.map((row) => this.toDto(row)),
      meta: buildMeta(query.page, query.limit, result.total),
    };
  }

  async getById(id: number) {
    const row = await this.portfolioRepository.findById(id);
    if (!row) throw new NotFoundError('Portofolio belum tersedia', 'ERR-PTF-01');
    return this.toDto(row);
  }

  async create(actor: AuthUser, input: PortfolioInput, image?: UploadedImage) {
    if (!image) {
      throw new AppError(422, 'Field wajib atau nilai tidak valid', null, 'ERR-UGP-04');
    }
    await this.ensureCategory(input.categoryId);

    const foto = this.storageService.portfolioKey(image.ext);
    await this.storageService.upload('public', foto, image.buffer, image.contentType);

    let row;
    try {
      row = await this.portfolioRepository.create({
        judul: input.judul,
        categoryId: input.categoryId,
        deskripsi: input.deskripsi ?? null,
        foto,
      });
    } catch (error) {
      await this.removePhoto(foto);
      throw error;
    }
    if (!row) {
      await this.removePhoto(foto);
      throw new AppError(503, 'Gambar belum berhasil disimpan. Silakan coba lagi.', null, 'ERR-UGP-03');
    }

    await this.auditLogRepository.log({
      userId: actor.id,
      action: 'PORTFOLIO_CREATE',
      targetTable: 'PORTFOLIOS',
      targetId: row.id,
      metadata: { judul: row.judul, categoryId: row.categoryId },
    });

    try {
      await this.mediaRepository.record({
        entitas: 'portofolio',
        entitasId: row.id,
        bucket: 'public',
        objectKey: foto,
        namaAsli: image.originalName,
        mimeType: image.contentType,
        ukuranByte: image.size,
        utama: true,
      });
    } catch (mediaError) {
      console.error(`Gagal mencatat MEDIA portofolio ${foto}:`, mediaError);
    }

    return this.getById(row.id);
  }

  async update(actor: AuthUser, id: number, input: PortfolioInput, image?: UploadedImage) {
    const before = await this.portfolioRepository.findById(id);
    if (!before) throw new NotFoundError('Data tidak ditemukan', 'ERR-NTF-01');
    await this.ensureCategory(input.categoryId);

    let newFoto: string | undefined;
    if (image) {
      newFoto = this.storageService.portfolioKey(image.ext);
      await this.storageService.upload('public', newFoto, image.buffer, image.contentType);
    }

    const after = await this.portfolioRepository.update(id, {
      judul: input.judul,
      categoryId: input.categoryId,
      deskripsi: input.deskripsi ?? null,
      foto: newFoto,
    });
    if (!after) {
      if (newFoto) await this.removePhoto(newFoto);
      throw new NotFoundError('Data tidak ditemukan', 'ERR-NTF-01');
    }

    if (newFoto && image) {
      try {
        await this.mediaRepository.replacePrimary({
          entitas: 'portofolio',
          entitasId: id,
          bucket: 'public',
          objectKey: newFoto,
          namaAsli: image.originalName,
          mimeType: image.contentType,
          ukuranByte: image.size,
          utama: true,
        });
      } catch (mediaError) {
        console.error(`Gagal memperbarui MEDIA portofolio ${newFoto}:`, mediaError);
      }
    }

    if (newFoto && before.foto) await this.removePhoto(before.foto);

    await this.auditLogRepository.log({
      userId: actor.id,
      action: 'PORTFOLIO_UPDATE',
      targetTable: 'PORTFOLIOS',
      targetId: id,
      metadata: { judul: { dari: before.judul, ke: input.judul } },
    });
    return this.getById(id);
  }

  async delete(actor: AuthUser, id: number): Promise<void> {
    const before = await this.portfolioRepository.findById(id);
    if (!before) throw new NotFoundError('Data tidak ditemukan', 'ERR-NTF-01');

    const deleted = await this.portfolioRepository.delete(id);
    if (!deleted) throw new NotFoundError('Data tidak ditemukan', 'ERR-NTF-01');
    if (before.foto) await this.removePhoto(before.foto);

    try {
      await this.mediaRepository.softDeleteForEntity('portofolio', id);
    } catch (mediaError) {
      console.error(`Gagal menandai MEDIA portofolio ${id} terhapus:`, mediaError);
    }

    await this.auditLogRepository.log({
      userId: actor.id,
      action: 'PORTFOLIO_DELETE',
      targetTable: 'PORTFOLIOS',
      targetId: id,
      metadata: { judul: before.judul },
    });
  }
}
