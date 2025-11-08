import express from 'express';
import {
  getAll,
  getById,
  create,
  remove,
} from '../controllers/organization.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/authorization.middleware.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Organization routes
router.get('/', authorize(['organizations:view', 'super_admin']), getAll);
router.get('/:id', authorize(['organizations:view', 'super_admin']), getById);
router.post('/', authorize(['organizations:create', 'super_admin']), create);
router.delete('/:id', authorize(['organizations:delete', 'super_admin']), remove);

export default router;

