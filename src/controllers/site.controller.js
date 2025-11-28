import { z } from 'zod';
import {
  getAllSites,
  getSiteById,
  createSite,
  updateSite,
  deleteSite,
} from '../services/site.service.js';
import { catchAsync } from '../middleware/errorHandler.js';
import sitePolicy from '../policies/site.policy.js';

// Validation schemas
const createSiteSchema = z.object({
  name: z.string().min(1, 'Name is required'),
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
  name: z.string().min(1, 'Name is required').optional(),
  email: z.string().email('Invalid email format').optional(),
  password: z.string().min(8, 'Password must be at least 8 characters').optional(),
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
export const getAll = catchAsync(async (req, res, next) => {
  const { organization_id } = req.query;

  const sites = await getAllSites(req.user, organization_id || null);

  res.json({
    success: true,
    data: {
      sites,
    },
  });
});

/**
 * Get site by ID
 */
export const getById = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const site = await getSiteById(id);

  const canView = await sitePolicy.can(req.user, 'show', site);
  if (!canView) {
    throw new Error('Forbidden: insufficient permissions');
  }
  
  res.json({
    success: true,
    data: { site }
  });
});

/**
 * Create a new site
 */
export const create = catchAsync(async (req, res, next) => {
  const validatedData = createSiteSchema.parse(req.body);
  const canCreate = await sitePolicy.can(req.user, 'create');
  if (!canCreate) {
    throw new Error('Forbidden: insufficient permissions');
  }
  const site = await createSite(validatedData, req.user);

  res.status(201).json({
    success: true,
    message: 'Site created successfully',
    data: { site }
  });
});

/**
 * Update site
 */
export const update = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const validatedData = updateSiteSchema.parse(req.body);

  const siteToUpdate = await getSiteById(id);
  const canUpdate = await sitePolicy.can(req.user, 'update', siteToUpdate);
  if (!canUpdate) {
    throw new Error('Forbidden: insufficient permissions');
  }

  const site = await updateSite(id, validatedData);

  res.json({
    success: true,
    message: 'Site updated successfully',
    data: { site }
  });
});

/**
 * Delete site
 */
export const remove = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  
  const siteToDelete = await getSiteById(id);
  const canDelete = await sitePolicy.can(req.user, 'delete', siteToDelete);
  if (!canDelete) {
    throw new Error('Forbidden: insufficient permissions');
  }

  await deleteSite(id);

  res.json({
    success: true,
    message: 'Site deleted successfully',
  });
});