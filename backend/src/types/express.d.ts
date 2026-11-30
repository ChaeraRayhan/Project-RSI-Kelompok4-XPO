import type { AuthUser } from '../utils/jwt.ts';
import type { UploadedImage } from '../middlewares/upload.ts';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      uploadedImage?: UploadedImage;
    }
  }
}

export {};