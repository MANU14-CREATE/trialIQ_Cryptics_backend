import express from 'express';
import {
  getMe,
  create,
  getAll,
  getById,
  update,
  remove,
} from '../controllers/user.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/authorization.middleware.js';

const router = express.Router();

// All user routes require authentication
router.use(authenticate);

// Get current user
router.get('/me', getMe);

// Create new user (requires users:create permission)
router.post('/', authorize('users:create'), create);

// Get all users (requires users:view permission)
router.get('/', authorize('users:view'), getAll);

// Get user by ID (requires users:view permission)
router.get('/:id', authorize('users:view'), getById);

// Update user (requires users:edit permission)
router.put('/:id', authorize('users:edit'), update);

// Delete user (requires users:delete permission)
router.delete('/:id', authorize('users:delete'), remove);

export default router;
