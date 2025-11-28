import { z } from 'zod';
import {
  createTrial,
  getAllTrials,
  getTrialById,
  updateTrial,
  deleteTrial,
  assignSponsorToTrial,
  assignSiteToTrial,
} from '../services/trial.service.js';
import { catchAsync } from '../middleware/errorHandler.js';
import trialPolicy from '../policies/trial.policy.js';

// Validation schemas
const createTrialSchema = z.object({
  nct_id: z.string(),
  name: z.string(),
  description: z.string().optional().nullable(),
  start_date: z.string().datetime().optional().nullable(),
  end_date: z.string().datetime().optional().nullable(),
  status: z.enum(['Active', 'Completed', 'Paused']).default('Active'),
});

const updateTrialSchema = z.object({
  nct_id: z.string().optional(),
  name: z.string().optional(),
  description: z.string().optional().nullable(),
  start_date: z.string().datetime().optional().nullable(),
  end_date: z.string().datetime().optional().nullable(),
  status: z.enum(['Active', 'Completed', 'Paused']).optional(),
});

const assignSponsorSchema = z.object({
  sponsor_id: z.string().uuid(),
  can_edit: z.boolean().default(false),
});

const assignSiteSchema = z.object({
  site_id: z.string().uuid(),
});

/**
 * Get all trials
 */
export const getAll = catchAsync(async (req, res, next) => {
  const trials = await getAllTrials(req.user);

  res.json({
    success: true,
    data: { trials }
  });
});

/**
 * Get trial by ID
 */
export const getById = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const trial = await getTrialById(id);

  const canView = await trialPolicy.can(req.user, 'show', trial);
  if (!canView) {
    throw new Error('Forbidden: insufficient permissions');
  }

  res.json({
    success: true,
    data: { trial }
  });
});

/**
 * Create a new trial
 */
export const create = catchAsync(async (req, res, next) => {
  const { user } = req;
  const validatedData = createTrialSchema.parse(req.body);

  const canCreate = await trialPolicy.can(req.user, 'create');
  if (!canCreate) {
    throw new Error('Forbidden: insufficient permissions');
  }

  const trial = await createTrial(validatedData, user);

  res.status(201).json({
    success: true,
    message: 'Trial created successfully',
    data: { trial }
  });
});

/**
 * Update trial
 */
export const update = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const validatedData = updateTrialSchema.parse(req.body);

  const trialToUpdate = await getTrialById(id);
  const canUpdate = await trialPolicy.can(req.user, 'update', trialToUpdate);
  if (!canUpdate) {
    throw new Error('Forbidden: insufficient permissions');
  }

  const trial = await updateTrial(id, validatedData);

  res.json({
    success: true,
    message: 'Trial updated successfully',
    data: { trial }
  });
});

/**
 * Delete trial
 */
export const remove = catchAsync(async (req, res, next) => {
  const { id } = req.params;

  const trialToDelete = await getTrialById(id);
  const canDelete = await trialPolicy.can(req.user, 'delete', trialToDelete);
  if (!canDelete) {
    throw new Error('Forbidden: insufficient permissions');
  }

  await deleteTrial(id);

  res.json({
    success: true,
    message: 'Trial deleted successfully',
  });
});

/**
 * Assign a sponsor to a trial
 */
export const assignSponsor = catchAsync(async (req, res, next) => {
    const { id } = req.params;
    const { sponsor_id, can_edit } = assignSponsorSchema.parse(req.body);

    const trialToUpdate = await getTrialById(id);
    const canUpdate = await trialPolicy.can(req.user, 'update', trialToUpdate);
    if (!canUpdate) {
        throw new Error('Forbidden: insufficient permissions');
    }

    const trialSponsor = await assignSponsorToTrial(id, sponsor_id, can_edit);

    res.status(201).json({
        success: true,
        message: 'Sponsor assigned to trial successfully',
        data: { trialSponsor }
    });
});

/**
 * Assign a site to a trial
 */
export const assignSite = catchAsync(async (req, res, next) => {
    const { id } = req.params;
    const { site_id } = assignSiteSchema.parse(req.body);

    const trialToUpdate = await getTrialById(id);
    const canUpdate = await trialPolicy.can(req.user, 'update', trialToUpdate);
    if (!canUpdate) {
        throw new Error('Forbidden: insufficient permissions');
    }

    const trial = await assignSiteToTrial(id, site_id);

    res.status(201).json({
        success: true,
        message: 'Site assigned to trial successfully',
        data: { trial }
    });
});
