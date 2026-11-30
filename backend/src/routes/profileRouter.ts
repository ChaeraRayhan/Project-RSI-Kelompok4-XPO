import { Router } from 'express';
import { ProfileController } from '../controllers/profileController.ts';
import { authenticate, authorize } from '../middlewares/auth.ts';
import { validate } from '../middlewares/validate.ts';
import {
  updateProfilePasswordSchema,
  updateProfileSchema,
} from '../validators/profileValidator.ts';

const profileRouter = Router();
const profileController = new ProfileController();

profileRouter.use(authenticate, authorize('customer', 'super_admin'));
profileRouter.get('/', profileController.get);
profileRouter.put(
  '/',
  validate(updateProfileSchema, 'body', {
    invalid: 'ERR-PRF-01',
    fields: { noHp: 'ERR-PRF-02' },
    messages: {
      'ERR-PRF-01': 'Nama dan alamat wajib diisi.',
      'ERR-PRF-02': 'No. telp hanya boleh berisi angka.',
    },
  }),
  profileController.update,
);
profileRouter.put(
  '/password',
  validate(updateProfilePasswordSchema, 'body', {
    invalid: 'ERR-PRF-05',
    messages: { 'ERR-PRF-05': 'Password lama salah atau password baru tidak valid.' },
  }),
  profileController.updatePassword,
);

export { profileRouter };