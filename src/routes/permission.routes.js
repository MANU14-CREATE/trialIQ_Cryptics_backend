import express from 'express';
import {
  getAll,
  getById,
  create,
  update,
  remove,
} from '../controllers/permission.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/authorization.middleware.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Permission CRUD routes
router.get('/', authorize('manage_permissions'), getAll);
router.get('/:id', authorize('manage_permissions'), getById);
router.post('/', authorize('manage_permissions'), create);
router.put('/:id', authorize('manage_permissions'), update);
router.delete('/:id', authorize('manage_permissions'), remove);

export default router;

