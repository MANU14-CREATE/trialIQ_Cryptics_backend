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

// Validation schemas
const createTrialSchema = z.object({
  name: z.string(),
  description: z.string().optional().nullable(),
  start_date: z.string().datetime().optional().nullable(),
  end_date: z.string().datetime().optional().nullable(),
  status: z.enum(['Active', 'Completed', 'Paused']).default('Active'),
});

const updateTrialSchema = z.object({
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
 * Create a new trial
 */
export const create = async (req, res, next) => {
  try {
    const { user } = req;
    const validatedData = createTrialSchema.parse(req.body);

    const trial = await createTrial(validatedData, user);

    res.status(201).json({
      success: true,
      message: 'Trial created successfully',
      data: {
        trial,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Validation error',
          details: error.errors,
        },
      });
    }
    next(error);
  }
};

/**
 * Get all trials
 */
export const getAll = async (req, res, next) => {
  try {
    const trials = await getAllTrials();

    res.json({
      success: true,
      data: {
        trials,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get trial by ID
 */
export const getById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const trial = await getTrialById(id);

    res.json({
      success: true,
      data: {
        trial,
      },
    });
  } catch (error) {
    if (error.message === 'Trial not found') {
      return res.status(404).json({
        success: false,
        error: {
          message: error.message,
        },
      });
    }
    next(error);
  }
};

/**
 * Update trial
 */
export const update = async (req, res, next) => {
  try {
    const { id } = req.params;
    const validatedData = updateTrialSchema.parse(req.body);

    const trial = await updateTrial(id, validatedData);

    res.json({
      success: true,
      message: 'Trial updated successfully',
      data: {
        trial,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Validation error',
          details: error.errors,
        },
      });
    }
    if (error.message === 'Trial not found') {
      return res.status(404).json({
        success: false,
        error: {
          message: error.message,
        },
      });
    }
    next(error);
  }
};

/**
 * Delete trial
 */
export const remove = async (req, res, next) => {
  try {
    const { id } = req.params;
    await deleteTrial(id);

    res.json({
      success: true,
      message: 'Trial deleted successfully',
    });
  } catch (error) {
    if (error.message === 'Trial not found') {
      return res.status(404).json({
        success: false,
        error: {
          message: error.message,
        },
      });
    }
    next(error);
  }
};

/**
 * Assign a sponsor to a trial
 */
export const assignSponsor = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { sponsor_id, can_edit } = assignSponsorSchema.parse(req.body);

        const trialSponsor = await assignSponsorToTrial(id, sponsor_id, can_edit);

        res.status(201).json({
            success: true,
            message: 'Sponsor assigned to trial successfully',
            data: {
                trialSponsor,
            },
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({
                success: false,
                error: {
                    message: 'Validation error',
                    details: error.errors,
                },
            });
        }
        if (error.message.includes('not found')) {
            return res.status(404).json({
                success: false,
                error: {
                    message: error.message,
                },
            });
        }
        next(error);
    }
}

/**
 * Assign a site to a trial
 */
export const assignSite = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { site_id } = assignSiteSchema.parse(req.body);

        const trial = await assignSiteToTrial(id, site_id);

        res.status(201).json({
            success: true,
            message: 'Site assigned to trial successfully',
            data: {
                trial,
            },
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({
                success: false,
                error: {
                    message: 'Validation error',
                    details: error.errors,
                },
            });
        }
        if (error.message.includes('not found')) {
            return res.status(404).json({
                success: false,
                error: {
                    message: error.message,
                },
            });
        }
        next(error);
    }
}
