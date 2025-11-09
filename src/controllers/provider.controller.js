import { z } from 'zod';
import {
  getAllProviders,
  getProviderById,
  createProvider,
  updateProvider,
  deleteProvider,
} from '../services/provider.service.js';

// Validation schemas
const createProviderSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  phone: z.string().optional().nullable(),
  site_id: z.string().uuid('Invalid site ID').optional().nullable(),
});

const updateProviderSchema = z.object({
  email: z.string().email('Invalid email format').optional(),
  phone: z.string().optional().nullable(),
  site_id: z.string().uuid('Invalid site ID').optional().nullable(),
});

/**
 * Get all providers
 */
export const getAll = async (req, res, next) => {
  try {
    const { site_id } = req.query;
    const providers = await getAllProviders(site_id || null);

    res.json({
      success: true,
      data: {
        providers,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get provider by ID
 */
export const getById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const provider = await getProviderById(id);

    res.json({
      success: true,
      data: {
        provider,
      },
    });
  } catch (error) {
    if (error.message === 'Provider not found') {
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
 * Create a new provider
 */
export const create = async (req, res, next) => {
  try {
    const validatedData = createProviderSchema.parse(req.body);
    const createdBy = req.user?.userId || null;

    const provider = await createProvider(
      validatedData.email,
      validatedData.password,
      validatedData.phone || null,
      validatedData.site_id || null,
      createdBy
    );

    res.status(201).json({
      success: true,
      message: 'Provider created successfully',
      data: {
        provider,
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
      error.message === 'User with this email already exists' ||
      error.message === 'User with this phone already exists' ||
      error.message === 'Site not found' ||
      error.message === 'Provider role not found'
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
 * Update provider
 */
export const update = async (req, res, next) => {
  try {
    const { id } = req.params;
    const validatedData = updateProviderSchema.parse(req.body);

    const provider = await updateProvider(id, validatedData);

    res.json({
      success: true,
      message: 'Provider updated successfully',
      data: {
        provider,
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
    if (error.message === 'Provider not found' || error.message === 'Site not found') {
      return res.status(404).json({
        success: false,
        error: {
          message: error.message,
        },
      });
    }
    if (error.message === 'Email already exists' || error.message === 'Phone already exists') {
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
 * Delete provider
 */
export const remove = async (req, res, next) => {
  try {
    const { id } = req.params;
    await deleteProvider(id);

    res.json({
      success: true,
      message: 'Provider deleted successfully',
    });
  } catch (error) {
    if (error.message === 'Provider not found') {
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

