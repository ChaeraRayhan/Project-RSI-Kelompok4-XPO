import swaggerUi from 'swagger-ui-express';
import type { Application } from 'express';
import { swaggerSpec } from '../config/swagger.ts';

export const setupSwagger = (app: Application): void => {
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
};