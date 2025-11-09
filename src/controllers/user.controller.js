import { z } from 'zod';
import { getUserById as getAuthUserById } from '../services/auth.service.js';
import {
  createUser,
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
} from '../services/user.service.js';

// Validation schemas
const createUserSchema = z.object({
  email: z.string().email('Invalid email format').optional().nullable(),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  phone: z.string().optional().nullable(),
  role_id: z.string().uuid('Invalid role ID format'),
  permissions: z
    .array(
      z.object({
        module_name: z.string().min(1, 'Module name is required'),
        can_view: z.boolean().default(false),
        can_edit: z.boolean().default(false).optional(),
        can_update: z.boolean().default(false).optional(), // Maps to can_edit
        can_create: z.boolean().default(false),
        can_delete: z.boolean().default(false),
      })
    )
    .optional()
    .default([]),
});

const updateUserSchema = z.object({
  email: z.string().email('Invalid email format').optional().nullable(),
  phone: z.string().optional().nullable(),
  role_id: z.string().uuid('Invalid role ID format').optional().nullable(),
  permissions: z
    .array(
      z.object({
        module_name: z.string().min(1, 'Module name is required'),
        can_view: z.boolean().default(false),
        can_edit: z.boolean().default(false).optional(),
        can_update: z.boolean().default(false).optional(), // Maps to can_edit
        can_create: z.boolean().default(false),
        can_delete: z.boolean().default(false),
      })
    )
    .optional(),
});

/**
 * Get current authenticated user
 */
export const getMe = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    const user = await getAuthUserById(userId);

    res.json({
      success: true,
      data: {
        user,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Create a new user
 */
export const create = async (req, res, next) => {
  try {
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
      error.message.includes('already exists') ||
      error.message.includes('not found') ||
      error.message.includes('can only assign') ||
      error.message.includes('do not have access') ||
      error.message.includes('cannot assign')
    ) {
      return res.status(400).json({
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
 * Get all users (filtered by role creator)
 */
export const getAll = async (req, res, next) => {
  try {
    const currentUserId = req.user.userId;
    const users = await getAllUsers(currentUserId);

    res.json({
      success: true,
      data: {
        users,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get user by ID (with access check)
 */
export const getById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const currentUserId = req.user.userId;
    const user = await getUserById(id, currentUserId);

    res.json({
      success: true,
      data: {
        user,
      },
    });
  } catch (error) {
    if (
      error.message === 'User not found' ||
      error.message.includes('do not have permission')
    ) {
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
 * Update user (with permission checks)
 */
export const update = async (req, res, next) => {
  try {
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
      error.message.includes('already exists') ||
      error.message.includes('do not have permission') ||
      error.message.includes('can only assign') ||
      error.message.includes('do not have access') ||
      error.message.includes('cannot assign')
    ) {
      const statusCode = error.message.includes('not found') ||
        error.message.includes('do not have permission')
        ? 404
        : 400;
      return res.status(statusCode).json({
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
 * Delete user (with permission check)
 */
export const remove = async (req, res, next) => {
  try {
    const { id } = req.params;
    const currentUserId = req.user.userId;
    await deleteUser(id, currentUserId);

    res.json({
      success: true,
      message: 'User deleted successfully',
    });
  } catch (error) {
    if (
      error.message === 'User not found' ||
      error.message.includes('do not have permission')
    ) {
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
