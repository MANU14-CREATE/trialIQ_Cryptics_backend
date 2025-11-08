import express from 'express';
import {
  getAll,
  getById,
  create,
  update,
  remove,
} from '../controllers/provider.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/authorization.middleware.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Provider routes
router.get('/', authorize(['providers:view', 'super_admin']), getAll);
router.get('/:id', authorize(['providers:view', 'super_admin']), getById);
router.post('/', authorize(['providers:create', 'super_admin']), create);
router.put('/:id', authorize(['providers:edit', 'super_admin']), update);
router.delete('/:id', authorize(['providers:delete', 'super_admin']), remove);

export default router;

