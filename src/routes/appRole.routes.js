import express from 'express';
import {
  getAll,
  getPermissions,
  updateModulePermissions,
  getUsers,
} from '../controllers/appRole.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/authorization.middleware.js';
import { AppRole } from '@prisma/client';

const router = express.Router();

// All routes require authentication and super-admin role
router.use(authenticate);
router.use(authorize(AppRole.SUPER_ADMIN));

router.get('/', getAll);
router.get('/:role/permissions', getPermissions);
router.put('/:role/modules/:moduleId/permissions', updateModulePermissions);
router.get('/:role/users', getUsers);

export default router;

