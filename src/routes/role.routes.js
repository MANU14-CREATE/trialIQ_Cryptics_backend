import express from 'express';
import {
  getAll,
  getById,
  create,
  update,
  updatePermissions,
  remove,
} from '../controllers/role.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/authorization.middleware.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Role CRUD routes
router.get('/', authorize('manage_roles'), getAll);
router.get('/:id', authorize('manage_roles'), getById);
router.post('/', authorize('manage_roles'), create);
router.put('/:id', authorize('manage_roles'), update);
router.put('/:id/permissions', authorize('manage_roles'), updatePermissions);
router.delete('/:id', authorize('manage_roles'), remove);

export default router;

