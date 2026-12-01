/**
 * Isi email reset password (HTML + teks biasa).
 * Memakai tabel dan gaya inline karena Gmail/Outlook tidak mendukung CSS modern,
 * dan tanpa gambar luar supaya tetap rapi saat gambar diblokir.
 */
export interface ResetPasswordEmailInput {
  nama: string;
  link: string;
  ttlMinutes: number;
}

const STORE = {
  nama: 'Xpress Photo Salatiga',
  alamat: 'Jl. Imam Bonjol No. 60, Sidorejo Lor, Salatiga',
  whatsapp: '0852-2649-2880',
  whatsappUrl: 'https://wa.me/6285226492880',
};

const FONT = "font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif;";

function escapeHtml(text: string): string {
  const map: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return text.replace(/[&<>"']/g, (char) => map[char]!);
}

export function buildResetPasswordEmail({ nama, link, ttlMinutes }: ResetPasswordEmailInput) {
  const safeNama = escapeHtml(nama);
  const safeLink = escapeHtml(link);

  const text = [
    `Halo ${nama},`,
    '',
    `Kami menerima permintaan untuk mengatur ulang kata sandi akun ${STORE.nama} Anda.`,
    `Buka tautan berikut (berlaku ${ttlMinutes} menit dan hanya bisa dipakai sekali):`,
    link,
    '',
    'Jika bukan Anda yang meminta, abaikan email ini. Kata sandi Anda tidak berubah.',
    '',
    STORE.nama,
    STORE.alamat,
    `WhatsApp: ${STORE.whatsapp}`,
  ].join('\n');

  const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>Atur Ulang Kata Sandi</title>
</head>
<body style="margin:0;padding:0;background-color:#fff0ed;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">Tautan atur ulang kata sandi Anda berlaku ${ttlMinutes} menit.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#fff0ed;">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background-color:#ffffff;border:1px solid #f0dfdb;border-radius:16px;overflow:hidden;">
<tr><td bgcolor="#832416" style="background-color:#832416;padding:24px 32px;${FONT}">
<div style="font-size:22px;line-height:28px;font-weight:800;color:#ffffff;">Xpress Photo</div>
<div style="font-size:12px;line-height:18px;font-weight:600;letter-spacing:3px;color:#ffccc3;">SALATIGA</div>
</td></tr>
<tr><td style="padding:32px 32px 8px;${FONT}color:#221a18;">
<h1 style="margin:0 0 16px;font-size:24px;line-height:32px;font-weight:800;color:#221a18;">Atur ulang kata sandi</h1>
<p style="margin:0 0 12px;font-size:15px;line-height:24px;">Halo <strong>${safeNama}</strong>,</p>
<p style="margin:0;font-size:15px;line-height:24px;color:#57423e;">Kami menerima permintaan untuk mengatur ulang kata sandi akun Anda. Klik tombol di bawah untuk membuat kata sandi baru.</p>
</td></tr>
<tr><td style="padding:20px 32px 24px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td bgcolor="#a33b2b" style="background-color:#a33b2b;border-radius:12px;">
<a href="${safeLink}" target="_blank" style="display:inline-block;padding:14px 28px;${FONT}font-size:15px;line-height:20px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px;">Buat Kata Sandi Baru</a>
</td></tr></table>
</td></tr>
<tr><td style="padding:0 32px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#fff0ed;border-radius:12px;">
<tr><td style="padding:14px 18px;${FONT}font-size:14px;line-height:22px;color:#57423e;">Tautan ini berlaku <strong style="color:#832416;">${ttlMinutes} menit</strong> dan hanya bisa dipakai <strong style="color:#832416;">sekali</strong>.</td></tr>
</table>
</td></tr>
<tr><td style="padding:24px 32px 28px;${FONT}font-size:13px;line-height:20px;color:#57423e;">
<p style="margin:0 0 6px;">Tombol tidak bisa diklik? Salin tautan ini ke browser:</p>
<p style="margin:0 0 20px;word-break:break-all;"><a href="${safeLink}" target="_blank" style="color:#a33b2b;">${safeLink}</a></p>
<p style="margin:0;padding-top:16px;border-top:1px solid #f0dfdb;">Bukan Anda yang meminta? Abaikan email ini, kata sandi Anda tidak berubah. Jangan bagikan tautan ini kepada siapa pun, termasuk yang mengaku dari toko kami.</p>
</td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
<tr><td align="center" style="padding:20px 16px 0;${FONT}font-size:12px;line-height:20px;color:#57423e;">
<strong style="color:#221a18;">${STORE.nama}</strong><br>${STORE.alamat}<br>WhatsApp <a href="${STORE.whatsappUrl}" style="color:#a33b2b;text-decoration:none;">${STORE.whatsapp}</a>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  return { subject: `Atur ulang kata sandi akun ${STORE.nama}`, text, html };
}
