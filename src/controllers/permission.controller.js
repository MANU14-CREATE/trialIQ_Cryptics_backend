import { z } from 'zod';
import {
  getAllPermissions,
  getPermissionById,
  createPermission,
  updatePermission,
  deletePermission,
} from '../services/permission.service.js';

// Validation schemas
const createPermissionSchema = z.object({
  name: z.string().min(1, 'Permission name is required'),
  description: z.string().optional().nullable(),
});

const updatePermissionSchema = z.object({
  name: z.string().min(1, 'Permission name is required').optional(),
  description: z.string().optional().nullable(),
});

/**
 * Get all permissions
 */
export const getAll = async (req, res, next) => {
  try {
    const permissions = await getAllPermissions();

    res.status(200).json({
      success: true,
      data: {
        permissions,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get permission by ID
 */
export const getById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const permission = await getPermissionById(id);

    res.status(200).json({
      success: true,
      data: {
        permission,
      },
    });
  } catch (error) {
    if (error.message === 'Permission not found') {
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
 * Create a new permission
 */
export const create = async (req, res, next) => {
  try {
    const validatedData = createPermissionSchema.parse(req.body);

    const permission = await createPermission(
      validatedData.name,
      validatedData.description
    );

    res.status(201).json({
      success: true,
      message: 'Permission created successfully',
      data: {
        permission,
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
    if (error.message === 'Permission with this name already exists') {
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
 * Update a permission
 */
export const update = async (req, res, next) => {
  try {
    const { id } = req.params;
    const validatedData = updatePermissionSchema.parse(req.body);

    const permission = await updatePermission(id, validatedData);

    res.status(200).json({
      success: true,
      message: 'Permission updated successfully',
      data: {
        permission,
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
    if (error.message === 'Permission not found') {
      return res.status(404).json({
        success: false,
        error: {
          message: error.message,
        },
      });
    }
    if (error.message === 'Permission with this name already exists') {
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
 * Delete a permission
 */
export const remove = async (req, res, next) => {
  try {
    const { id } = req.params;
    await deletePermission(id);

    res.status(200).json({
      success: true,
      message: 'Permission deleted successfully',
    });
  } catch (error) {
    if (error.message === 'Permission not found') {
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

