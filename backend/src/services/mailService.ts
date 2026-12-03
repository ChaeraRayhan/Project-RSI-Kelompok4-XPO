import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env.ts';
import { buildResetPasswordEmail } from '../utils/resetPasswordEmail.ts';

export class MailService {
  private transporter: Transporter | null = null;

  // null = SMTP belum diisi.
  private getTransporter(): Transporter | null {
    if (!env.mail.user || !env.mail.password) return null;

    this.transporter ??= nodemailer.createTransport({
      host: env.mail.host,
      port: env.mail.port,
      secure: false, // port 587 memakai STARTTLS
      auth: { user: env.mail.user, pass: env.mail.password },
    });
    return this.transporter;
  }

  async sendResetPassword(to: string, nama: string, link: string, ttlMinutes: number): Promise<void> {
    const transporter = this.getTransporter();
    if (!transporter) {
      console.warn(
        'Email reset password tidak dikirim karena SMTP belum dikonfigurasi. Tautan reset:',
        link,
      );
      return;
    }

    await transporter.sendMail({
      from: env.mail.from || `"Xpress Photo Salatiga" <${env.mail.user}>`,
      to,
      ...buildResetPasswordEmail({ nama, link, ttlMinutes }),
    });
  }
}