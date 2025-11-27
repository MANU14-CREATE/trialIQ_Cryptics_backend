import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import {
  getAllProviders,
  getProviderById,
  createProvider,
  updateProvider,
  deleteProvider,
} from '../services/provider.service.js';
import { ROLE_APP_MANAGER, ROLE_ORGANIZATION_ADMIN, ROLE_PROVIDER, ROLE_SITE_MANAGER, ROLE_SUPER_ADMIN } from '../constants/roles.js';

const prisma = new PrismaClient();

// Validation schemas
const createProviderSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  phone: z.string().optional().nullable(),
  site_id: z.string().uuid('Invalid site ID').optional().nullable(),
  speciality: z.string().optional().nullable(),
  is_active: z.boolean().optional(),
});

const updateProviderSchema = z.object({
  email: z.string().email('Invalid email format').optional(),
  phone: z.string().optional().nullable(),
  site_id: z.string().uuid('Invalid site ID').optional().nullable(),
  speciality: z.string().optional().nullable(),
  is_active: z.boolean().optional(),
});

/**
 * Get all providers
 */
export const getAll = async (req, res, next) => {
  try {
    const { site_id } = req.query;
    const userId = req.user?.userId;
    
    // Get current user's role
    let userRole = null;
    if (userId) {
      const dbUser = await prisma.user.findUnique({
        where: { id: userId },
        include: { role: true },
      });
      userRole = dbUser?.role?.name || null;
    }
    
    const providers = await getAllProviders(site_id || null, userId, userRole);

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
    const userId = req.user?.userId;
    const provider = await getProviderById(id);
    
    // Get current user's role
    let userRole = null;
    if (userId) {
      const dbUser = await prisma.user.findUnique({
        where: { id: userId },
        include: { role: true },
      });
      userRole = dbUser?.role?.name || null;
    }
    
    // Access control: super_admin can access all providers
    if (userRole === ROLE_SUPER_ADMIN || userRole === ROLE_APP_MANAGER) {
      // Allow access
    }
    // organization_admin can only access providers from sites under their organization
    else if (userRole === ROLE_ORGANIZATION_ADMIN && userId) {
      const userOrganization = await prisma.organization.findUnique({
        where: { user_id: userId },
        include: {
          sites: {
            select: { id: true },
          },
        },
      });
      if (!userOrganization || !provider.site_id) {
        return res.status(403).json({
          success: false,
          error: {
            message: 'Forbidden: insufficient permissions',
          },
        });
      }
      const siteIds = userOrganization.sites.map(site => site.id);
      if (!siteIds.includes(provider.site_id)) {
        return res.status(403).json({
          success: false,
          error: {
            message: 'Forbidden: insufficient permissions',
          },
        });
      }
    }
    // site_manager can only access providers from their site
    else if (userRole === ROLE_SITE_MANAGER && userId) {
      const userSite = await prisma.site.findUnique({
        where: { user_id: userId },
      });
      if (!userSite || provider.site_id !== userSite.id) {
        return res.status(403).json({
          success: false,
          error: {
            message: 'Forbidden: insufficient permissions',
          },
        });
      }
    }
    // provider can only access their own provider record
    else if (userRole === ROLE_PROVIDER && userId) {
      if (provider.user_id !== userId) {
        return res.status(403).json({
          success: false,
          error: {
            message: 'Forbidden: insufficient permissions',
          },
        });
      }
    }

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
      validatedData.speciality || null,
      validatedData.is_active,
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

