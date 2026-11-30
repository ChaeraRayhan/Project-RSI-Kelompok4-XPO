import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env.ts';

function escapeHtml(text: string): string {
  const map: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return text.replace(/[&<>"']/g, (char) => map[char]!);
}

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
      subject: 'Reset Password Akun Xpress Photo Salatiga',
      text:
        `Halo ${nama},\n\nKami menerima permintaan reset password. ` +
        `Buka tautan berikut (berlaku ${ttlMinutes} menit):\n${link}\n\n` +
        `Jika bukan Anda yang meminta, abaikan email ini.`,
      html:
        `<p>Halo ${escapeHtml(nama)},</p>` +
        `<p>Kami menerima permintaan reset password. Klik tautan berikut (berlaku ${ttlMinutes} menit):</p>` +
        `<p><a href="${link}">Reset password</a></p>` +
        `<p>Jika bukan Anda yang meminta, abaikan email ini.</p>`,
    });
  }
}