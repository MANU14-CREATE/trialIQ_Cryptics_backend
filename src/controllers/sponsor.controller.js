import { z } from 'zod';
import {
  getAllSponsors,
  getSponsorById,
  createSponsor,
  updateSponsor,
  deleteSponsor,
} from '../services/sponsor.service.js';
import { authorizeAdminOnly } from '../policies/admin.policy.js';
import { catchAsync } from '../middleware/errorHandler.js';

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
  password: z.string().min(8, 'Password must be at least 8 characters').optional(),
  phone: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  is_active: z.boolean().optional(),
});

/**
 * Get all sponsors
 */
export const getAll = catchAsync(async (req, res, next) => {
  const sponsors = await getAllSponsors();

  res.json({
    success: true,
    data: {
      sponsors,
    },
  });
});

/**
 * Get sponsor by ID
 */
export const getById = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const sponsor = await getSponsorById(id);

  res.json({
    success: true,
    data: {
      sponsor,
    },
  });
});

/**
 * Create a new sponsor
 */
export const create = catchAsync(async (req, res, next) => {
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
});

/**
 * Update a sponsor
 */
export const update = catchAsync(async (req, res, next) => {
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
});

/**
 * Delete sponsor
 */
export const remove = catchAsync(async (req, res, next) => {
  await authorizeAdminOnly(req.user);
  const { id } = req.params;
  await deleteSponsor(id);

  res.json({
    success: true,
    message: 'Sponsor deleted successfully',
  });
});

