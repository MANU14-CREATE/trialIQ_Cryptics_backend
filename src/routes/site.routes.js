import express from 'express';
import {
  getAll,
  getById,
  create,
  update,
  remove,
} from '../controllers/site.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/authorization.middleware.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Site routes
router.get('/', authorize(['sites:view', 'super_admin']), getAll);
router.get('/:id', authorize(['sites:view', 'super_admin']), getById);
router.post('/', authorize(['sites:create', 'super_admin']), create);
router.put('/:id', authorize(['sites:edit', 'super_admin']), update);
router.delete('/:id', authorize(['sites:delete', 'super_admin']), remove);

export default router;

