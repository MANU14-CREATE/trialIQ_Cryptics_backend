import express from 'express';
import {
  assignAppRole,
  removeAppRole,
  getUserAppRolesList,
  assignCustomRole,
  removeCustomRole,
  getUserCustomRolesList,
  getAllRoles,
} from '../controllers/userRole.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/authorization.middleware.js';
import { AppRole } from '@prisma/client';

const router = express.Router();

// All routes require authentication and super-admin role
router.use(authenticate);
router.use(authorize(AppRole.SUPER_ADMIN));

// App role routes
router.post('/:userId/app-roles', assignAppRole);
router.delete('/:userId/app-roles/:role', removeAppRole);
router.get('/:userId/app-roles', getUserAppRolesList);

// Custom role routes
router.post('/:userId/custom-roles', assignCustomRole);
router.delete('/:userId/custom-roles/:customRoleId', removeCustomRole);
router.get('/:userId/custom-roles', getUserCustomRolesList);

// Get all roles for a user
router.get('/:userId/roles', getAllRoles);

export default router;

