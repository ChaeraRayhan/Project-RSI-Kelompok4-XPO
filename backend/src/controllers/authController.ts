import type { Request, Response } from 'express';
import { AuthService } from '../services/authService.ts';
import { PasswordResetService } from '../services/passwordResetService.ts';
import { getUser } from '../middlewares/auth.ts';
import { getValidated } from '../middlewares/validate.ts';
import { sendSuccess } from '../utils/response.ts';
import { clearAuthCookie, setAuthCookie } from '../utils/cookie.ts';
import type { LoginInput, RegisterInput } from '../validators/authValidator.ts';
import type { ForgotPasswordInput, ResetPasswordInput } from '../validators/passwordResetValidator.ts';
import { UnauthorizedError } from '../errors/UnauthorizedError.ts';

// Tanpa try/catch: Express 5 meneruskan error handler async ke errorHandler.
export class AuthController {
  private authService: AuthService;
  private passwordResetService: PasswordResetService;

  constructor(
    authService: AuthService = new AuthService(),
    passwordResetService: PasswordResetService = new PasswordResetService(),
  ) {
    this.authService = authService;
    this.passwordResetService = passwordResetService;
  }

  register = async (_req: Request, res: Response): Promise<void> => {
    const body = getValidated<RegisterInput>(res, 'body');
    const user = await this.authService.register(body);
    sendSuccess(res, 201, user, 'Registrasi berhasil');
  };

  /**
   * Token dipasang di cookie HttpOnly dan TIDAK dikirim di body,
   * sehingga JavaScript di browser tidak pernah memegang token.
   */
  login = async (req: Request, res: Response): Promise<void> => {
    const body = getValidated<LoginInput>(res, 'body');
    const { token, ...data } = await this.authService.login(body, req.ip ?? 'unknown');
    setAuthCookie(res, token);
    sendSuccess(res, 200, data, 'Login berhasil');
  };

  /** TSD #5: data akun dari database. */
  getMe = async (req: Request, res: Response): Promise<void> => {
    const user = await this.authService.me(getUser(req).id);
    sendSuccess(res, 200, user, 'Data akun berhasil diambil');
  };

  /**
   * TSD #4 Logout. Dicatat ke audit log bila sesi masih valid; cookie selalu dihapus
   * (frontend tidak bisa menghapus cookie HttpOnly sendiri).
   */

  logout = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      clearAuthCookie(res);
      throw new UnauthorizedError();
    }

    await this.authService.logout(req.user.id);

    clearAuthCookie(res);
    sendSuccess(res, 200, null, 'Logout berhasil');
  };


  /** TSD #6 Minta tautan reset. Balasan selalu sama, email terdaftar atau tidak. */
  forgotPassword = async (_req: Request, res: Response): Promise<void> => {
    const body = getValidated<ForgotPasswordInput>(res, 'body');
    await this.passwordResetService.requestReset(body);
    sendSuccess(res, 200, null, 'Jika email terdaftar, tautan reset telah dikirim');
  };

  /** TSD #7 Set password baru memakai token dari email. */
  resetPassword = async (_req: Request, res: Response): Promise<void> => {
    const body = getValidated<ResetPasswordInput>(res, 'body');
    await this.passwordResetService.resetPassword(body);
    sendSuccess(res, 200, null, 'Password berhasil diubah');
  };
}
