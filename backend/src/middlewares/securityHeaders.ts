
import type { RequestHandler } from 'express';

/**
 * Header keamanan dasar (TSD 6.2):
 * HSTS, CSP, anti-sniffing, anti-clickjacking.
 *
 * Swagger UI mendapatkan CSP khusus agar JavaScript dan CSS
 * dokumentasi dapat dimuat.
 */
export const securityHeaders: RequestHandler = (req, res, next) => {
  res.setHeader(
    'Strict-Transport-Security',
    'max-age=31536000; includeSubDomains'
  );

  // CSP khusus Swagger UI.
  if (req.path === '/docs' || req.path.startsWith('/docs/')) {
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline'",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data:",
        "font-src 'self' data:",
        "connect-src 'self'",
        "frame-ancestors 'none'"
      ].join('; ')
    );
  } else {
    // CSP ketat untuk endpoint lainnya.
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; frame-ancestors 'none'"
    );
  }

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');

  res.removeHeader('X-Powered-By');

  next();
};
