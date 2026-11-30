import { AppError } from '../errors/AppError.ts';
import { NotFoundError } from '../errors/NotFoundError.ts';
import { AuditLogRepository } from '../repositories/auditlogRepository.ts';
import { CategoryRepository } from '../repositories/categoryRepository.ts';
import type { AuthUser } from '../utils/jwt.ts';
import type { CategoryInput } from '../validators/categoryValidator.ts';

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

export class CategoryService {
  constructor(
    private readonly categoryRepository: CategoryRepository = new CategoryRepository(),
    private readonly auditLogRepository: AuditLogRepository = new AuditLogRepository(),
  ) {}

  async list() {
    return this.categoryRepository.findAll();
  }

  async create(actor: AuthUser, input: CategoryInput) {
    if (await this.categoryRepository.findByName(input.nama)) {
      throw new AppError(409, 'Nama kategori sudah digunakan', null, 'ERR-CNF-01');
    }

    let category;
    try {
      category = await this.categoryRepository.create(input.nama, input.deskripsi ?? null);
    } catch (error) {
      if (getSqlErrorNumber(error) === 2627 || getSqlErrorNumber(error) === 2601) {
        throw new AppError(409, 'Nama kategori sudah digunakan');
      }
      throw error;
    }
    if (!category) throw new AppError(500, 'Kategori gagal dibuat');

    await this.auditLogRepository.log({
      userId: actor.id,
      action: 'CATEGORY_CREATE',
      targetTable: 'CATEGORIES',
      targetId: category.id,
      metadata: { nama: category.nama },
    });
    return category;
  }

  async update(actor: AuthUser, id: number, input: CategoryInput) {
    const existing = await this.categoryRepository.findById(id);
    if (!existing) throw new NotFoundError('Kategori tidak ditemukan');

    if (await this.categoryRepository.findByNameExcludingId(input.nama, id)) {
      throw new AppError(409, 'Nama kategori sudah digunakan');
    }

    let category;
    try {
      category = await this.categoryRepository.update(id, input.nama, input.deskripsi ?? null);
    } catch (error) {
      if (getSqlErrorNumber(error) === 2627 || getSqlErrorNumber(error) === 2601) {
        throw new AppError(409, 'Nama kategori sudah digunakan');
      }
      throw error;
    }
    if (!category) throw new NotFoundError('Kategori tidak ditemukan');

    await this.auditLogRepository.log({
      userId: actor.id,
      action: 'CATEGORY_UPDATE',
      targetTable: 'CATEGORIES',
      targetId: id,
      metadata: { namaSebelumnya: existing.nama, nama: category.nama },
    });
    return category;
  }

  async delete(actor: AuthUser, id: number): Promise<void> {
    let result: 'deleted' | 'missing' | 'in_use';
    try {
      result = await this.categoryRepository.deleteIfUnused(id);
    } catch (error) {
      if (getSqlErrorNumber(error) === 547) {
        throw new AppError(409, 'Kategori masih digunakan oleh produk atau portofolio', null, 'ERR-CNF-01');
      }
      throw error;
    }
    if (result === 'missing') throw new NotFoundError('Kategori tidak ditemukan');
    if (result === 'in_use') {
      throw new AppError(409, 'Kategori masih digunakan oleh produk atau portofolio', null, 'ERR-CNF-01');
    }

    await this.auditLogRepository.log({
      userId: actor.id,
      action: 'CATEGORY_DELETE',
      targetTable: 'CATEGORIES',
      targetId: id,
    });
  }
}
