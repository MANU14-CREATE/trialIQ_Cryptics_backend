import { z } from 'zod';
import {
  getAllOrganizations,
  getOrganizationById,
  createOrganization,
  deleteOrganization,
} from '../services/organization.service.js';

// Validation schemas
const createOrganizationSchema = z.object({
  user_id: z.string().uuid('Invalid user ID'),
});

/**
 * Get all organizations
 */
export const getAll = async (req, res, next) => {
  try {
    const organizations = await getAllOrganizations();

    res.json({
      success: true,
      data: {
        organizations,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get organization by ID
 */
export const getById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const organization = await getOrganizationById(id);

    res.json({
      success: true,
      data: {
        organization,
      },
    });
  } catch (error) {
    if (error.message === 'Organization not found') {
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
 * Create a new organization
 */
export const create = async (req, res, next) => {
  try {
    const validatedData = createOrganizationSchema.parse(req.body);
    const createdBy = req.user?.userId || null;

    const organization = await createOrganization(validatedData.user_id, createdBy);

    res.status(201).json({
      success: true,
      message: 'Organization created successfully',
      data: {
        organization,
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
      error.message === 'User already has an organization' ||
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
 * Delete organization
 */
export const remove = async (req, res, next) => {
  try {
    const { id } = req.params;
    await deleteOrganization(id);

    res.json({
      success: true,
      message: 'Organization deleted successfully',
    });
  } catch (error) {
    if (error.message === 'Organization not found') {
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

