import { randomUUID } from 'node:crypto';
import { PassThrough, type Readable } from 'node:stream';
import { Client } from 'minio';
import { env } from '../config/env.ts';
import { AppError } from '../errors/AppError.ts';
import { NotFoundError } from '../errors/NotFoundError.ts';

export type StorageBucket = 'public' | 'private';
export type FileExtension = string;

export interface S3Options {
  host: string;
  port: number;
  useSsl: boolean;
  region: string;
  accessKey: string;
  secretKey: string;
}

export function createS3Client(options: S3Options): Client {
  return new Client({
    endPoint: options.host,
    port: options.port,
    useSSL: options.useSsl,
    region: options.region,
    accessKey: options.accessKey,
    secretKey: options.secretKey,
  });
}

function isMissingObjectError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const code = (error as { code?: unknown }).code;
  return code === 'NoSuchKey' || code === 'NoSuchObject' || code === 'NotFound';
}

function normalizeExtension(ext: FileExtension): string {
  const normalized = ext.replace(/^\./, '').toLowerCase();
  if (!/^[a-z0-9]{1,10}$/.test(normalized)) {
    throw new AppError(400, 'Ekstensi file tidak valid');
  }
  return normalized;
}

export function garageObjectKey(bucket: StorageBucket, key: string): string {
  return key.startsWith(`${bucket}/`) ? key : `${bucket}/${key}`;
}

export function isPublicStorageImageKey(key: string): boolean {
  return /^public\/(products|portfolios)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png)$/i.test(key);
}

export class StorageService {
  constructor(private readonly client: Client = createS3Client(env.garage)) {}

  private unavailable(): AppError {
    return new AppError(503, 'Penyimpanan file tidak tersedia');
  }

  async ensureBuckets(): Promise<void> {
    try {
      if (!(await this.client.bucketExists(env.garage.bucket))) {
        throw this.unavailable();
      }
    } catch {
      throw this.unavailable();
    }
  }

  async upload(
    bucket: StorageBucket,
    key: string,
    buffer: Buffer,
    contentType: string,
  ): Promise<string> {
    try {
      await this.client.putObject(
        env.garage.bucket,
        garageObjectKey(bucket, key),
        buffer,
        buffer.length,
        { 'Content-Type': contentType },
      );
      return key;
    } catch {
      throw this.unavailable();
    }
  }

  async remove(bucket: StorageBucket, key: string): Promise<void> {
    try {
      await this.client.removeObject(env.garage.bucket, garageObjectKey(bucket, key));
    } catch (error) {
      if (isMissingObjectError(error)) return;
      throw this.unavailable();
    }
  }

  async getPrivateStream(key: string): Promise<Readable> {
    try {
      const source = await this.client.getObject(
        env.garage.bucket,
        garageObjectKey('private', key),
      );
      const output = new PassThrough();
      source.once('error', (error) =>
        output.destroy(
          isMissingObjectError(error)
            ? new NotFoundError('File tidak ditemukan')
            : this.unavailable(),
        ),
      );
      source.pipe(output);
      return output;
    } catch (error) {
      if (isMissingObjectError(error)) {
        throw new NotFoundError('File tidak ditemukan');
      }
      throw this.unavailable();
    }
  }

  async getPublicStream(key: string): Promise<Readable> {
    if (!isPublicStorageImageKey(key)) {
      throw new NotFoundError('Gambar tidak ditemukan');
    }

    try {
      await this.client.statObject(env.garage.bucket, garageObjectKey('public', key));
      const source = await this.client.getObject(
        env.garage.bucket,
        garageObjectKey('public', key),
      );
      const output = new PassThrough();
      source.once('error', (error) =>
        output.destroy(
          isMissingObjectError(error)
            ? new NotFoundError('Gambar tidak ditemukan')
            : this.unavailable(),
        ),
      );
      source.pipe(output);
      return output;
    } catch (error) {
      if (isMissingObjectError(error)) {
        throw new NotFoundError('Gambar tidak ditemukan');
      }
      if (error instanceof NotFoundError) throw error;
      throw this.unavailable();
    }
  }

  /**
   * URL bertanda tangan untuk objek privat (TSD #31 dan #35: expires_in 300 detik).
   * Hanya dipanggil setelah otorisasi di service berhasil.
   */
  async privateSignedUrl(key: string, expirySeconds = 300): Promise<string> {
    try {
      return await this.client.presignedGetObject(
        env.garage.bucket,
        garageObjectKey('private', key),
        expirySeconds,
      );
    } catch {
      throw this.unavailable();
    }
  }

  publicUrl(key: string | null): string | null {
    if (key === null) return null;
    return `${env.garage.publicUrl.replace(/\/+$/, '')}?key=${encodeURIComponent(key)}`;
  }

  productKey(ext: FileExtension): string {
    return `public/products/${randomUUID()}.${normalizeExtension(ext)}`;
  }

  portfolioKey(ext: FileExtension): string {
    return `public/portfolios/${randomUUID()}.${normalizeExtension(ext)}`;
  }

  paymentKey(orderNo: string, ext: FileExtension): string {
    return `private/payments/${orderNo}/${randomUUID()}.${normalizeExtension(ext)}`;
  }

  printKey(orderNo: string, itemId: number, ext: FileExtension): string {
    return `private/prints/${orderNo}/${itemId}/${randomUUID()}.${normalizeExtension(ext)}`;
  }
}