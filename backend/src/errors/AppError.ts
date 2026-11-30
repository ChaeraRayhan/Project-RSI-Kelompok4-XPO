/** Error dasar aplikasi yang membawa status code HTTP dan kode error TSD (mis. ERR-REG-03). */
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly details?: unknown,
    public readonly errorCode?: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}
