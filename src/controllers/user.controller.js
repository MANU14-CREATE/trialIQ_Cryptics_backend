import { z } from 'zod';
import {
  getUserById,
  getAllUsers,
  updateUser,
  assignRoleToUser,
  deleteUser,
} from '../services/auth.service.js';

// Validation schemas
const updateUserSchema = z.object({
  email: z.string().email('Invalid email format').optional().nullable(),
  phone: z.string().optional().nullable(),
  role_id: z.string().uuid().optional().nullable(),
});

/**
 * Get current authenticated user
 */
export const getMe = async (req, res, next) => {
  try {
    const userId = req.user.userId;

    const user = await getUserById(userId);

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
 * Get all users
 */
export const getAll = async (req, res, next) => {
  try {
    const users = await getAllUsers();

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
 * Get user by ID
 */
export const getById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = await getUserById(id);

    res.json({
      success: true,
      data: {
        user,
      },
    });
  } catch (error) {
    if (error.message === 'User not found') {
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
 * Update user
 */
export const update = async (req, res, next) => {
  try {
    const { id } = req.params;
    const validatedData = updateUserSchema.parse(req.body);

    const user = await updateUser(id, validatedData);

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
    if (error.message === 'User not found') {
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
 * Assign role to user
 */
export const assignRole = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role_id } = req.body;

    if (!role_id) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'role_id is required',
        },
      });
    }

    const user = await assignRoleToUser(id, role_id);

    res.json({
      success: true,
      message: 'Role assigned successfully',
      data: {
        user,
      },
    });
  } catch (error) {
    if (error.message === 'User not found' || error.message === 'Role not found') {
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
 * Delete user
 */
export const remove = async (req, res, next) => {
  try {
    const { id } = req.params;
    await deleteUser(id);

    res.json({
      success: true,
      message: 'User deleted successfully',
    });
  } catch (error) {
    if (error.message === 'User not found') {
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
