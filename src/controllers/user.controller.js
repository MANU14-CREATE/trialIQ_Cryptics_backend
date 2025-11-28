import { z } from 'zod';
import { getUserById as getAuthUserById } from '../services/auth.service.js';
import {
  createUser,
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
} from '../services/user.service.js';
import { catchAsync } from '../middleware/errorHandler.js';

// Validation schemas
const createUserSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email format').optional().nullable(),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  phone: z.string().optional().nullable(),
  role_id: z.string().uuid('Invalid role ID format'),
});

const updateUserSchema = z.object({
  name: z.string().min(1, 'Name is required').optional().nullable(),
  email: z.string().email('Invalid email format').optional().nullable(),
  password: z.string().min(6, 'Password must be at least 6 characters').optional().nullable(),
  phone: z.string().optional().nullable(),
  role_id: z.string().uuid('Invalid role ID format').optional().nullable(),
});

/**
 * Get current authenticated user
 */
export const getMe = catchAsync(async (req, res, next) => {
  const userId = req.user.userId;
  const user = await getAuthUserById(userId);

  res.json({
    success: true,
    data: {
      user,
    },
  });
});

/**
 * Create a new user
 */
export const create = catchAsync(async (req, res, next) => {
  const creatorId = req.user.userId;
  const validatedData = createUserSchema.parse(req.body);

  const user = await createUser(validatedData, creatorId);

  res.status(201).json({
    success: true,
    message: 'User created successfully',
    data: {
      user,
    },
  });
});

/**
 * Get all users (filtered by role creator)
 */
export const getAll = catchAsync(async (req, res, next) => {
  const currentUserId = req.user.userId;
  const users = await getAllUsers(currentUserId);

  res.json({
    success: true,
    data: {
      users,
    },
  });
});

/**
 * Get user by ID (with access check)
 */
export const getById = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const currentUserId = req.user.userId;
  const user = await getUserById(id, currentUserId);

  res.json({
    success: true,
    data: {
      user,
    },
  });
});

/**
 * Update user (with permission checks)
 */
export const update = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const currentUserId = req.user.userId;
  const validatedData = updateUserSchema.parse(req.body);

  const user = await updateUser(id, validatedData, currentUserId);

  res.json({
    success: true,
    message: 'User updated successfully',
    data: {
      user,
    },
  });
});

/**
 * Delete user (with permission check)
 */
export const remove = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const currentUserId = req.user.userId;
  await deleteUser(id, currentUserId);

  res.json({
    success: true,
    message: 'User deleted successfully',
  });
});
