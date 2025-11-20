import express from 'express';
import {
  getAll,
  getById,
  create,
  update,
  remove,
} from '../controllers/organization.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/authorization.middleware.js';

import organizationDocumentRoutes from './organization.document.routes.js';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Nested document routes
router.use('/:organizationId/documents', organizationDocumentRoutes);

// Organization routes
router.get('/', authorize(['organizations:view', 'super_admin']), getAll);
router.get('/:id', authorize(['organizations:view', 'super_admin']), getById);
router.post('/', authorize(['organizations:create', 'super_admin']), create);
router.put('/:id', authorize(['organizations:edit', 'super_admin']), update);
router.delete('/:id', authorize(['organizations:delete', 'super_admin']), remove);

export default router;

