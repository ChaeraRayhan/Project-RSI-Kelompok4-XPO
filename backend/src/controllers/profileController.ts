import type { Request, Response } from 'express';
import { getUser } from '../middlewares/auth.ts';
import { getValidated } from '../middlewares/validate.ts';
import { ProfileService } from '../services/profileService.ts';
import { sendSuccess } from '../utils/response.ts';
import type {
  UpdateProfileInput,
  UpdateProfilePasswordInput,
} from '../validators/profileValidator.ts';

export class ProfileController {
  constructor(private readonly profileService: ProfileService = new ProfileService()) {}

  get = async (req: Request, res: Response): Promise<void> => {
    const profile = await this.profileService.get(getUser(req));
    sendSuccess(res, 200, profile, 'Profil berhasil diambil');
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const profile = await this.profileService.update(
      getUser(req),
      getValidated<UpdateProfileInput>(res, 'body'),
    );
    sendSuccess(res, 200, profile, 'Profil berhasil diperbarui');
  };

  updatePassword = async (req: Request, res: Response): Promise<void> => {
    await this.profileService.updatePassword(
      getUser(req),
      getValidated<UpdateProfilePasswordInput>(res, 'body'),
    );
    sendSuccess(res, 200, null, 'Password berhasil diubah');
  };
}
