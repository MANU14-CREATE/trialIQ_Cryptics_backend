import express from 'express';
import {
  create,
  getAll,
  getById,
  update,
  remove,
} from '../controllers/patient.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/authorization.middleware.js';

const router = express.Router();

// All patient routes require authentication
router.use(authenticate);

// Create new patient (requires patients:create permission)
router.post('/', authorize('patients:create'), create);

// Get all patients (requires patients:view permission)
router.get('/', authorize('patients:view'), getAll);

// Get patient by ID (requires patients:view permission)
router.get('/:id', authorize('patients:view'), getById);

// Update patient (requires patients:edit permission)
router.put('/:id', authorize('patients:edit'), update);

// Delete patient (requires patients:delete permission)
router.delete('/:id', authorize('patients:delete'), remove);

export default router;
