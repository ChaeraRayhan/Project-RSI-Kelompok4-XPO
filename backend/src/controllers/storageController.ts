import type { Request, Response } from 'express';
import { pipeline } from 'node:stream/promises';
import { NotFoundError } from '../errors/NotFoundError.ts';
import { StorageService } from '../services/storageService.ts';

export class StorageController {
  constructor(private readonly storageService: StorageService = new StorageService()) {}

  publicImage = async (req: Request, res: Response): Promise<void> => {
    const key = req.query.key;
    if (typeof key !== 'string') {
      throw new NotFoundError('Gambar tidak ditemukan');
    }

    const image = await this.storageService.getPublicStream(key);
    const extension = key.split('.').pop()?.toLowerCase();
    res.setHeader('Content-Type', extension === 'jpg' ? 'image/jpeg' : 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    try {
      await pipeline(image, res);
    } catch (error) {
      if (res.headersSent) {
        res.destroy(error instanceof Error ? error : undefined);
        return;
      }
      throw error;
    }
  };
}
