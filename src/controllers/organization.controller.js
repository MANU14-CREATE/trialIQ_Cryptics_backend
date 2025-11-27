import { z } from 'zod';
import {
  getAllOrganizations,
  getOrganizationById,
  createOrganization,
  updateOrganization,
  deleteOrganization,
} from '../services/organization.service.js';
import { authorizeAdminOnly } from '../policies/admin.policy.js';

// Validation schemas
const createOrganizationSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email format'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  phone: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  contact_person_name: z.string().optional().nullable(),
  contact_person_phone: z.string().optional().nullable(),
  contact_person_email: z.string().email().optional().nullable(),
  is_active: z.boolean().optional(),
});

const updateOrganizationSchema = z.object({
  name: z.string().min(1, 'Name is required').optional(),
  email: z.string().email('Invalid email format').optional(),
  phone: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  contact_person_name: z.string().optional().nullable(),
  contact_person_phone: z.string().optional().nullable(),
  contact_person_email: z.string().email().optional().nullable(),
  is_active: z.boolean().optional(),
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
    await authorizeAdminOnly(req.user);
    const validatedData = createOrganizationSchema.parse(req.body);
    const createdBy = req.user?.userId || null;

    const organization = await createOrganization(validatedData, createdBy);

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
    if (error.message.startsWith('Forbidden:')) {
        return res.status(403).json({
            success: false,
            error: { message: error.message },
        });
    }
    if (
      error.message === 'User with this email already exists' ||
      error.message === 'User with this phone already exists' ||
      error.message === 'Organization admin role not found'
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
 * Update a organization
 */
export const update = async (req, res, next) => {
  try {
    await authorizeAdminOnly(req.user);
    const { id } = req.params;
    const validatedData = updateOrganizationSchema.parse(req.body);

    const organization = await updateOrganization(id, validatedData);

    res.status(201).json({
      success: true,
      message: 'Organization updated successfully',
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
    if (error.message.startsWith('Forbidden:')) {
        return res.status(403).json({
            success: false,
            error: { message: error.message },
        });
    }
    if (
      error.message === 'User with this email already exists' ||
      error.message === 'User with this phone already exists' ||
      error.message === 'Organization admin role not found'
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
    await authorizeAdminOnly(req.user);
    const { id } = req.params;
    await deleteOrganization(id);

    res.json({
      success: true,
      message: 'Organization deleted successfully',
    });
  } catch (error) {
    if (error.message.startsWith('Forbidden:')) {
        return res.status(403).json({
            success: false,
            error: { message: error.message },
        });
    }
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


