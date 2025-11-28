import express from 'express';
import {
  create,
  getAll,
  getById,
  update,
  remove,
  assignSponsor,
  assignSite,
} from '../controllers/trial.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/authorization.middleware.js';

const router = express.Router();

// All trial routes require authentication
router.use(authenticate);

// Create new trial
router.post('/', authorize('trial:create'), create);

// Get all trials
router.get('/', authorize('trial:view'), getAll);

// Get trial by ID
router.get('/:id', authorize('trial:view'), getById);

// Update trial
router.put('/:id', authorize('trial:edit'), update);

// Delete trial
router.delete('/:id', authorize('trial:delete'), remove);

// Assign sponsor to trial
router.post('/:id/sponsors', authorize('trial:edit'), assignSponsor);

// Assign site to trial
router.post('/:id/sites', authorize('trial:edit'), assignSite);

export default router;
