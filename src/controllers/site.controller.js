import { z } from 'zod';
import {
  getAllSites,
  getSiteById,
  createSite,
  updateSite,
  deleteSite,
} from '../services/site.service.js';
import { applyPolicy, authorizeSiteAction } from '../policies/site.policy.js';

// Validation schemas
const createSiteSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  phone: z.string().optional().nullable(),
  organization_id: z.string().uuid('Invalid organization ID').optional().nullable(),
  address: z.string().optional().nullable(),
  contact_person_name: z.string().optional().nullable(),
  contact_person_phone: z.string().optional().nullable(),
  contact_person_email: z.string().email().optional().nullable(),
  contact_person_location: z.string().optional().nullable(),
  is_active: z.boolean().optional(),
});

const updateSiteSchema = z.object({
  email: z.string().email('Invalid email format').optional(),
  phone: z.string().optional().nullable(),
  organization_id: z.string().uuid('Invalid organization ID').optional().nullable(),
  address: z.string().optional().nullable(),
  contact_person_name: z.string().optional().nullable(),
  contact_person_phone: z.string().optional().nullable(),
  contact_person_email: z.string().email().optional().nullable(),
  contact_person_location: z.string().optional().nullable(),
  is_active: z.boolean().optional(),
});

/**
 * Get all sites
 */
export const getAll = async (req, res, next) => {
  try {
    const { organization_id } = req.query;
    const allSites = await getAllSites(organization_id || null);
    const sites = await applyPolicy(req.user, allSites);

    res.json({
      success: true,
      data: {
        sites,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get site by ID
 */
export const getById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const site = await getSiteById(id);

    await authorizeSiteAction(req.user, site);
    
    res.json({
      success: true,
      data: {
        site,
      },
    });
  } catch (error) {
    if (error.message.startsWith('Forbidden:')) {
        return res.status(403).json({
            success: false,
            error: { message: error.message },
        });
    }
    if (error.message === 'Site not found') {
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
 * Create a new site
 */
export const create = async (req, res, next) => {
  try {
    const validatedData = createSiteSchema.parse(req.body);
    const createdBy = req.user?.userId || null;

    const { organizationId } = await authorizeSiteAction(req.user);
    if (validatedData.organization_id && validatedData.organization_id !== organizationId) {
        return res.status(403).json({
            success: false,
            error: { message: 'Forbidden: You can only create sites for your own organization.' },
        });
    }
    validatedData.organization_id = organizationId;

    const site = await createSite(validatedData, createdBy);

    res.status(201).json({
      success: true,
      message: 'Site created successfully',
      data: {
        site,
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
      error.message === 'Organization not found' ||
      error.message === 'Site manager role not found'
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
 * Update site
 */
export const update = async (req, res, next) => {
  try {
    const { id } = req.params;
    const validatedData = updateSiteSchema.parse(req.body);

    const siteToUpdate = await getSiteById(id);
    await authorizeSiteAction(req.user, siteToUpdate);

    const site = await updateSite(id, validatedData);

    res.json({
      success: true,
      message: 'Site updated successfully',
      data: {
        site,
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
    if (error.message === 'Site not found' || error.message === 'Organization not found') {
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
 * Delete site
 */
export const remove = async (req, res, next) => {
  try {
    const { id } = req.params;
    
    const siteToDelete = await getSiteById(id);
    await authorizeSiteAction(req.user, siteToDelete);

    await deleteSite(id);

    res.json({
      success: true,
      message: 'Site deleted successfully',
    });
  } catch (error) {
    if (error.message.startsWith('Forbidden:')) {
        return res.status(403).json({
            success: false,
            error: { message: error.message },
        });
    }
    if (error.message === 'Site not found') {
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