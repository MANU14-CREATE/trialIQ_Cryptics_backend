import { z } from 'zod';
import {
  getAllProviders,
  getProviderById,
  createProvider,
  updateProvider,
  deleteProvider,
} from '../services/provider.service.js';
import { catchAsync } from '../middleware/errorHandler.js';
import providerPolicy from '../policies/provider.policy.js';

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
  password: z.string().min(8, 'Password must be at least 8 characters').optional(),
  phone: z.string().optional().nullable(),
  site_id: z.string().uuid('Invalid site ID').optional().nullable(),
  speciality: z.string().optional().nullable(),
  is_active: z.boolean().optional(),
});

/**
 * Get all providers
 */
export const getAll = catchAsync(async (req, res, next) => {
  const { site_id } = req.query;
  const providers = await getAllProviders(site_id || null, req.user);

  res.json({
    success: true,
    data: { providers },
  });
});

/**
 * Get provider by ID
 */
export const getById = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const provider = await getProviderById(id);

  const canView = await providerPolicy.can(req.user, 'show', provider);
  if (!canView) {
    throw new Error('Forbidden: insufficient permissions');
  }

  res.json({
    success: true,
    data: { provider },
  });
});

/**
 * Create a new provider
 */
export const create = catchAsync(async (req, res, next) => {
  const validatedData = createProviderSchema.parse(req.body);
  const createdBy = req.user.id;

  const canCreate = await providerPolicy.can(req.user, 'create');
  if (!canCreate) {
    throw new Error('Forbidden: insufficient permissions');
  }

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
    data: { provider },
  });
});

/**
 * Update provider
 */
export const update = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const validatedData = updateProviderSchema.parse(req.body);

  const providerToUpdate = await getProviderById(id);
  const canUpdate = await providerPolicy.can(req.user, 'update', providerToUpdate);
  if (!canUpdate) {
    throw new Error('Forbidden: insufficient permissions');
  }

  const provider = await updateProvider(id, validatedData);

  res.json({
    success: true,
    message: 'Provider updated successfully',
    data: { provider },
  });
});

/**
 * Delete provider
 */
export const remove = catchAsync(async (req, res, next) => {
  const { id } = req.params;

  const providerToDelete = await getProviderById(id);
  const canDelete = await providerPolicy.can(req.user, 'delete', providerToDelete);
  if (!canDelete) {
    throw new Error('Forbidden: insufficient permissions');
  }

  await deleteProvider(id);

  res.json({
    success: true,
    message: 'Provider deleted successfully',
  });
});
