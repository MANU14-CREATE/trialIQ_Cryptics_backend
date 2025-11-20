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

const router = express.Router();

// All trial routes require authentication
router.use(authenticate);

// Create new trial
router.post('/', create);

// Get all trials
router.get('/', getAll);

// Get trial by ID
router.get('/:id', getById);

// Update trial
router.put('/:id', update);

// Delete trial
router.delete('/:id', remove);

// Assign sponsor to trial
router.post('/:id/sponsors', assignSponsor);

// Assign site to trial
router.post('/:id/sites', assignSite);

export default router;
