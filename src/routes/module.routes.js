import express from 'express';
import { getAll, getById, create, update, remove } from '../controllers/module.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/authorization.middleware.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Module routes (requires modules permissions or super_admin)
router.get('/', authorize(['modules:view', 'super_admin']), getAll);
router.get('/:id', authorize(['modules:view', 'super_admin']), getById);
router.post('/', authorize(['modules:create', 'super_admin']), create);
router.put('/:id', authorize(['modules:edit', 'super_admin']), update);
router.delete('/:id', authorize(['modules:delete', 'super_admin']), remove);

export default router;
