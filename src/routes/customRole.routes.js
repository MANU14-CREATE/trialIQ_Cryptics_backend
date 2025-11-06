import express from 'express';
import {
  getAll,
  getById,
  create,
  update,
  remove,
  getByEntity,
} from '../controllers/customRole.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/authorization.middleware.js';
import { AppRole } from '@prisma/client';

const router = express.Router();

// All routes require authentication and super-admin role
router.use(authenticate);
router.use(authorize(AppRole.SUPER_ADMIN));

router.get('/', getAll);
router.get('/entity/:entityType/:entityId', getByEntity);
router.get('/:id', getById);
router.post('/', create);
router.put('/:id', update);
router.delete('/:id', remove);

export default router;

