import express from 'express';
import { getAll, getById, create, update, remove } from '../controllers/module.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/authorization.middleware.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Module routes (requires modules permissions or super_admin)
router.get('/', authorize('modules:view'), getAll);
router.get('/:id', authorize('modules:view'), getById);
router.post('/', authorize('modules:create'), create);
router.put('/:id', authorize('modules:edit'), update);
router.delete('/:id', authorize('modules:delete'), remove);

export default router;
