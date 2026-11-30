import express, { type Application } from 'express';
import { sql } from 'drizzle-orm';
import { env } from './config/env.ts';
import { getDb } from './db/index.ts';
import { authRouter } from './routes/authRouter.ts';
import { cartRouter } from './routes/cartRouter.ts';
import { categoryRouter } from './routes/categoryRouter.ts';
import { orderRouter } from './routes/orderRouter.ts';
import { orderFileRouter } from './routes/orderFileRouter.ts';
import { paymentRouter } from './routes/paymentRouter.ts';
import { notificationRouter } from './routes/notificationRouter.ts';
import { profileRouter } from './routes/profileRouter.ts';
import { adminRouter } from './routes/adminRouter.ts';
import { productRouter } from './routes/productRouter.ts';
import { portofolioRouter } from './routes/portofolioRouter.ts';
import { notFoundHandler } from './middlewares/notFound.ts';
import { errorHandler } from './middlewares/errorHandler.ts';
import { securityHeaders } from './middlewares/securityHeaders.ts';
import { setupSwagger } from './docs/swagger.ts';
import { garageClient } from './config/garage.ts';
import { StorageService } from './services/storageService.ts';
import { sendError, sendSuccess } from './utils/response.ts';
import { storageRouter } from './routes/storageRouter.ts';

const app: Application = express();
const storageService = new StorageService(garageClient);
const allowedFrontendOrigin = new URL(env.frontendUrl).origin;

app.disable('x-powered-by');
if (env.trustProxy > 0) app.set('trust proxy', env.trustProxy);
app.use(securityHeaders);

app.use((req, res, next) => {
  const origin = req.get('Origin');
  const isAllowedOrigin = origin === allowedFrontendOrigin;

  if (isAllowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.vary('Origin');
  }

  if (req.method === 'OPTIONS') {
    res.sendStatus(isAllowedOrigin ? 204 : 403);
    return;
  }

  next();
});

// Middleware untuk membaca JSON dari request.
app.use(express.json());

// Dokumentasi Swagger.
setupSwagger(app);

// Health check TSD endpoint #1: GET /api/v1/health (publik).
app.get('/api/v1/health', async (_req, res) => {
  try {
    const db = await getDb();
    await db.execute(sql`SELECT 1 AS ok`);
    sendSuccess(
      res,
      200,
      { status: 'ok', database: 'connected', timestamp: new Date().toISOString() },
      'Server aktif',
    );
  } catch (error) {
    console.error('[health] database tidak terjangkau:', error);
    sendError(res, 503, 'Layanan sedang tidak tersedia. Silakan coba lagi.', null, 'ERR-SYS-01');
  }
});

// Authentication routes.
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/cart', cartRouter);
app.use('/api/v1/categories', categoryRouter);
app.use('/api/v1/products', productRouter);
app.use('/api/v1/portfolios', portofolioRouter);
app.use('/api/v1/orders', orderRouter);
app.use('/api/v1/order-files', orderFileRouter);
app.use('/api/v1/payments', paymentRouter);
app.use('/api/v1/notifications', notificationRouter);
app.use('/api/v1/profile', profileRouter);
app.use('/api/v1/admin', adminRouter);
app.use('/media', storageRouter);

// Error handlers harus paling akhir.
app.use(notFoundHandler);
app.use(errorHandler);

try {
  await storageService.ensureBuckets();
} catch (error) {
  console.warn('Garage tidak tersedia; server tetap berjalan:', error);
}

app.listen(env.port, () => {
  console.log(`Server berjalan di http://localhost:${env.port}`);
});
