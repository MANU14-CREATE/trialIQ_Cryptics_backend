import { z } from 'zod';
import {
  getAllSponsors,
  getSponsorById,
  createSponsor,
  updateSponsor,
  deleteSponsor,
} from '../services/sponsor.service.js';
import { authorizeAdminOnly } from '../policies/admin.policy.js';

// Validation schemas
const createSponsorSchema = z.object({
  name: z.string(),
  email: z.string().email('Invalid email format'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  phone: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  is_active: z.boolean().optional(),
});

const updateSponsorSchema = z.object({
  name: z.string().optional(),
  email: z.string().email('Invalid email format').optional(),
  phone: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  is_active: z.boolean().optional(),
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
    await authorizeAdminOnly(req.user);
    const validatedData = createSponsorSchema.parse(req.body);
    const createdBy = req.user?.userId || null;

    const sponsor = await createSponsor(
      validatedData.name,
      validatedData.email,
      validatedData.password,
      validatedData.phone || null,
      validatedData.address || null,
      validatedData.is_active,
      createdBy
    );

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
    if (error.message.startsWith('Forbidden:')) {
        return res.status(403).json({
            success: false,
            error: { message: error.message },
        });
    }
    if (
      error.message === 'User with this email already exists' ||
      error.message === 'User with this phone already exists' ||
      error.message === 'Sponsor admin role not found'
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
 * Update a sponsor
 */
export const update = async (req, res, next) => {
  try {
    await authorizeAdminOnly(req.user);
    const { id } = req.params;
    const validatedData = updateSponsorSchema.parse(req.body);

    const sponsor = await updateSponsor(id, validatedData);

    res.json({
      success: true,
      message: 'Sponsor updated successfully',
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
    if (error.message.startsWith('Forbidden:')) {
        return res.status(403).json({
            success: false,
            error: { message: error.message },
        });
    }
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
 * Delete sponsor
 */
export const remove = async (req, res, next) => {
  try {
    await authorizeAdminOnly(req.user);
    const { id } = req.params;
    await deleteSponsor(id);

    res.json({
      success: true,
      message: 'Sponsor deleted successfully',
    });
  } catch (error) {
    if (error.message.startsWith('Forbidden:')) {
        return res.status(403).json({
            success: false,
            error: { message: error.message },
        });
    }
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


