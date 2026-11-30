import { Router } from 'express';
import { StorageController } from '../controllers/storageController.ts';

const storageRouter = Router();
const storageController = new StorageController();

storageRouter.get('/public', storageController.publicImage);

export { storageRouter };
