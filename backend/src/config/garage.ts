import { createS3Client } from '../services/storageService.ts';
import { env } from './env.ts';

export const garageClient = createS3Client(env.garage);
