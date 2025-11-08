import { z } from 'zod';
import {
  getAllSponsors,
  getSponsorById,
  createSponsor,
  deleteSponsor,
} from '../services/sponsor.service.js';

// Validation schemas
const createSponsorSchema = z.object({
  user_id: z.string().uuid('Invalid user ID'),
});

/**
 * Get all sponsors
 */
export const getAll = async (req, res, next) => {
  try {
    const sponsors = await getAllSponsors();

    res.json({
      success: true,
      data: {
        sponsors,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get sponsor by ID
 */
export const getById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const sponsor = await getSponsorById(id);

    res.json({
      success: true,
      data: {
        sponsor,
      },
    });
  } catch (error) {
    if (error.message === 'Sponsor not found') {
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
 * Create a new sponsor
 */
export const create = async (req, res, next) => {
  try {
    const validatedData = createSponsorSchema.parse(req.body);
    const createdBy = req.user?.userId || null;

    const sponsor = await createSponsor(validatedData.user_id, createdBy);

    res.status(201).json({
      success: true,
      message: 'Sponsor created successfully',
      data: {
        sponsor,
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
    if (
      error.message === 'User not found' ||
      error.message === 'User already has a sponsor' ||
      error.message === 'User already belongs to another entity'
    ) {
      return res.status(409).json({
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
 * Delete sponsor
 */
export const remove = async (req, res, next) => {
  try {
    const { id } = req.params;
    await deleteSponsor(id);

    res.json({
      success: true,
      message: 'Sponsor deleted successfully',
    });
  } catch (error) {
    if (error.message === 'Sponsor not found') {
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

