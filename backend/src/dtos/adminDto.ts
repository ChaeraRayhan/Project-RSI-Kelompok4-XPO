/** Akun + data orangnya (PELANGGAN untuk customer, PEGAWAI untuk staf). */
export interface AdminUserDto {
  id: number;
  nama: string;
  email: string;
  noHp: string | null;
  alamat: string | null;
  role: 'customer' | 'admin' | 'super_admin';
  status: 'aktif' | 'blokir';
  createdAt: Date;
}

export function toAdminUserDto(user: AdminUserDto): AdminUserDto {
  return {
    id: user.id,
    nama: user.nama,
    email: user.email,
    noHp: user.noHp,
    alamat: user.alamat,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
  };
}
