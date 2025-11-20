import express from 'express';
import {
  getAll,
  getById,
  create,
  update,
  remove,
} from '../controllers/sponsor.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/authorization.middleware.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Sponsor routes
router.get('/', authorize(['sponsors:view', 'super_admin']), getAll);
router.get('/:id', authorize(['sponsors:view', 'super_admin']), getById);
router.post('/', authorize(['sponsors:create', 'super_admin']), create);
router.patch('/:id', authorize(['sponsors:edit', 'super_admin']), update);
router.delete('/:id', authorize(['sponsors:delete', 'super_admin']), remove);

export default router;

