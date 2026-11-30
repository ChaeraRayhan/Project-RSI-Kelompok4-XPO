import type { Request, Response } from 'express';
import { getUser } from '../middlewares/auth.ts';
import { getValidated } from '../middlewares/validate.ts';
import { AdminService } from '../services/adminService.ts';
import { sendSuccess } from '../utils/response.ts';
import type {
  AdminCreateUserInput,
  AdminDeleteUserInput,
  AdminLogsQuery,
  AdminUpdateUserInput,
  AdminUpdateUserStatusInput,
  AdminUserListQuery,
} from '../validators/adminValidator.ts';

export class AdminController {
  constructor(private readonly adminService: AdminService = new AdminService()) {}

  listUsers = async (_req: Request, res: Response): Promise<void> => {
    const result = await this.adminService.listUsers(
      getValidated<AdminUserListQuery>(res, 'query'),
    );
    sendSuccess(res, 200, result.data, 'Daftar pengguna berhasil diambil', result.meta);
  };

  createUser = async (req: Request, res: Response): Promise<void> => {
    const user = await this.adminService.createUser(
      getUser(req).id,
      getValidated<AdminCreateUserInput>(res, 'body'),
    );
    sendSuccess(res, 201, user, 'Akun Admin berhasil dibuat');
  };

  updateUser = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: number }>(res, 'params');
    const user = await this.adminService.updateUser(
      getUser(req).id,
      id,
      getValidated<AdminUpdateUserInput>(res, 'body'),
    );
    sendSuccess(res, 200, user, 'Akun berhasil diperbarui');
  };

  updateUserStatus = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: number }>(res, 'params');
    const result = await this.adminService.updateUserStatus(
      getUser(req).id,
      id,
      getValidated<AdminUpdateUserStatusInput>(res, 'body'),
    );
    sendSuccess(res, 200, result, 'Status akun berhasil diperbarui');
  };

  deleteUser = async (req: Request, res: Response): Promise<void> => {
    const { id } = getValidated<{ id: number }>(res, 'params');
    const result = await this.adminService.deleteUser(
      getUser(req).id,
      id,
      getValidated<AdminDeleteUserInput>(res, 'body'),
    );
    sendSuccess(res, 200, result, 'Akun berhasil dihapus (soft delete)');
  };

  listLogs = async (_req: Request, res: Response): Promise<void> => {
    const result = await this.adminService.listLogs(getValidated<AdminLogsQuery>(res, 'query'));
    sendSuccess(res, 200, result.data, 'Log aktivitas berhasil diambil', result.meta);
  };

  dashboard = async (req: Request, res: Response): Promise<void> => {
    const result = await this.adminService.dashboard(getUser(req).id);
    sendSuccess(res, 200, result, 'Data dashboard sistem berhasil diambil');
  };
}
