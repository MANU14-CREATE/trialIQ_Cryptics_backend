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
router.get('/', authorize('sponsors:view'), getAll);
router.get('/:id', authorize('sponsors:view'), getById);
router.post('/', authorize('sponsors:create'), create);
router.patch('/:id', authorize('sponsors:edit'), update);
router.delete('/:id', authorize('sponsors:delete'), remove);

export default router;

