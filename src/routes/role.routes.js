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

// Role CRUD routes (requires roles:view, roles:create, roles:edit, roles:delete permissions)
router.get('/', authorize('roles:view'), getAll);
router.get('/:id', authorize('roles:view'), getById);
router.post('/', authorize('roles:create'), create);
router.put('/:id', authorize('roles:edit'), update);
router.put('/:id/permissions', authorize('roles:edit'), updatePermissions);
router.delete('/:id', authorize('roles:delete'), remove);

export default router;
