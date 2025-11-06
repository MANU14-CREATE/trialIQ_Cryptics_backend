import { z } from 'zod';
import {
  getAllRoles,
  getRoleById,
  createRole,
  updateRole,
  updateRolePermissions,
  deleteRole,
} from '../services/role.service.js';

// Validation schemas
const createRoleSchema = z.object({
  name: z.string().min(1, 'Role name is required'),
  description: z.string().optional().nullable(),
  permissionIds: z.array(z.string().uuid()).optional().default([]),
});

const updateRoleSchema = z.object({
  name: z.string().min(1, 'Role name is required').optional(),
  description: z.string().optional().nullable(),
});

const updateRolePermissionsSchema = z.object({
  permissionIds: z.array(z.string().uuid()),
});

/**
 * Get all roles
 */
export const getAll = async (req, res, next) => {
  try {
    const roles = await getAllRoles();

    // Transform response to include permissions as array
    const transformedRoles = roles.map((role) => ({
      ...role,
      permissions: role.rolePermissions.map((rp) => rp.permission),
      rolePermissions: undefined,
    }));

    res.status(200).json({
      success: true,
      data: {
        roles: transformedRoles,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get role by ID
 */
export const getById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const role = await getRoleById(id);

    // Transform response to include permissions as array
    const transformedRole = {
      ...role,
      permissions: role.rolePermissions.map((rp) => rp.permission),
      rolePermissions: undefined,
    };

    res.status(200).json({
      success: true,
      data: {
        role: transformedRole,
      },
    });
  } catch (error) {
    if (error.message === 'Role not found') {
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
 * Create a new role
 */
export const create = async (req, res, next) => {
  try {
    const validatedData = createRoleSchema.parse(req.body);

    const role = await createRole(
      validatedData.name,
      validatedData.description,
      validatedData.permissionIds || []
    );

    // Transform response
    const transformedRole = {
      ...role,
      permissions: role.rolePermissions.map((rp) => rp.permission),
      rolePermissions: undefined,
    };

    res.status(201).json({
      success: true,
      message: 'Role created successfully',
      data: {
        role: transformedRole,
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
      error.message === 'Role with this name already exists' ||
      error.message === 'One or more permissions not found'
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
 * Update a role
 */
export const update = async (req, res, next) => {
  try {
    const { id } = req.params;
    const validatedData = updateRoleSchema.parse(req.body);

    const role = await updateRole(id, validatedData);

    // Transform response
    const transformedRole = {
      ...role,
      permissions: role.rolePermissions.map((rp) => rp.permission),
      rolePermissions: undefined,
    };

    res.status(200).json({
      success: true,
      message: 'Role updated successfully',
      data: {
        role: transformedRole,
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
    if (error.message === 'Role not found') {
      return res.status(404).json({
        success: false,
        error: {
          message: error.message,
        },
      });
    }
    if (error.message === 'Role with this name already exists') {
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
 * Update role permissions
 */
export const updatePermissions = async (req, res, next) => {
  try {
    const { id } = req.params;
    const validatedData = updateRolePermissionsSchema.parse(req.body);

    const role = await updateRolePermissions(id, validatedData.permissionIds);

    // Transform response
    const transformedRole = {
      ...role,
      permissions: role.rolePermissions.map((rp) => rp.permission),
      rolePermissions: undefined,
    };

    res.status(200).json({
      success: true,
      message: 'Role permissions updated successfully',
      data: {
        role: transformedRole,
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
    if (error.message === 'Role not found' || error.message === 'One or more permissions not found') {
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
 * Delete a role
 */
export const remove = async (req, res, next) => {
  try {
    const { id } = req.params;
    await deleteRole(id);

    res.status(200).json({
      success: true,
      message: 'Role deleted successfully',
    });
  } catch (error) {
    if (error.message === 'Role not found') {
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

