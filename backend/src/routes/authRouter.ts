import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { AuthController } from '../controllers/authController.ts';
import { env } from '../config/env.ts';
import { AuditLogRepository } from '../repositories/auditlogRepository.ts';
import { validate } from '../middlewares/validate.ts';
import { sendError } from '../utils/response.ts';
import { authenticate, optionalAuthenticate } from '../middlewares/auth.ts';
import { loginSchema, registerSchema } from '../validators/authValidator.ts';
import { forgotPasswordSchema, resetPasswordSchema } from '../validators/passwordResetValidator.ts';

const authRouter = Router();
const authController = new AuthController();
const auditLogRepository = new AuditLogRepository();

function authRateLimit(windowMs: number, limit: number) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: async (req, res) => {
      await auditLogRepository.log({
        action: 'RATE_LIMITED',
        metadata: { path: req.originalUrl, ip: req.ip },
      });
      sendError(res, 429, 'Terlalu banyak percobaan. Coba lagi nanti.', null, 'ERR-RATE-01');
    },
  });
}

// Route publik: token justru dibuat / dipulihkan di sini.
authRouter.post(
  '/register',
  authRateLimit(60 * 60 * 1000, env.rateLimit.registerMax),
  validate(registerSchema, 'body', {
    missing: 'ERR-REG-01',
    invalid: 'ERR-REG-02',
    messages: {
      'ERR-REG-01': 'Field wajib belum lengkap',
      'ERR-REG-02': 'Format data tidak valid',
    },
  }),
  authController.register,
);
authRouter.post(
  '/login',
  // Batas percobaan login per IP (3x gagal -> tunggu 5 menit) ada di AuthService.login,
  // karena hanya login yang GAGAL yang dihitung (utils/loginThrottle.ts).
  validate(loginSchema, 'body', {
    missing: 'ERR-LGN-01',
    invalid: 'ERR-LGN-02',
    messages: {
      'ERR-LGN-01': 'Lengkapi semua kolom yang wajib diisi',
      'ERR-LGN-02': 'Format data tidak sesuai. Periksa kembali isian Anda',
    },
  }),
  authController.login,
);
authRouter.post(
  '/forgot-password',
  authRateLimit(15 * 60 * 1000, env.rateLimit.forgotPasswordMax),
  validate(forgotPasswordSchema, 'body', {
    invalid: 'ERR-RST-01',
    messages: { 'ERR-RST-01': 'Format email tidak valid' },
  }),
  authController.forgotPassword,
);
authRouter.post('/reset-password', validate(resetPasswordSchema, 'body', {
    invalid: 'ERR-RST-03',
    fields: { token: 'ERR-RST-02' },
    messages: {
      'ERR-RST-02': 'Token tidak valid atau kedaluwarsa',
      'ERR-RST-03': 'Password baru tidak valid',
    },
  }), authController.resetPassword);

// Route yang wajib login.
authRouter.get('/me', authenticate, authController.getMe);
// Logout memakai optionalAuthenticate: cookie tetap dihapus walaupun token sudah
// kedaluwarsa atau akun diblokir (cookie HttpOnly tidak bisa dihapus oleh frontend).
authRouter.post('/logout', optionalAuthenticate, authController.logout);

export { authRouter };