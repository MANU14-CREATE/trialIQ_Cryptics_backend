import { z } from 'zod';
import {
  getAllAppRoles,
  getAppRolePermissions,
  updateAppRoleModulePermissions,
  getUsersByAppRole,
} from '../services/appRole.service.js';

const updatePermissionsSchema = z.object({
  canView: z.boolean().optional().default(false),
  canCreate: z.boolean().optional().default(false),
  canEdit: z.boolean().optional().default(false),
  canDelete: z.boolean().optional().default(false),
});

export const getAll = async (req, res, next) => {
  try {
    const appRoles = await getAllAppRoles();
    res.status(200).json({
      success: true,
      data: { appRoles },
    });
  } catch (error) {
    next(error);
  }
};

export const getPermissions = async (req, res, next) => {
  try {
    const { role } = req.params;
    const permissions = await getAppRolePermissions(role);
    res.status(200).json({
      success: true,
      data: { permissions },
    });
  } catch (error) {
    if (error.message === 'Invalid app role') {
      return res.status(400).json({
        success: false,
        error: { message: error.message },
      });
    }
    next(error);
  }
};

export const updateModulePermissions = async (req, res, next) => {
  try {
    const { role, moduleId } = req.params;
    const validatedData = updatePermissionsSchema.parse(req.body);

    const rolePermission = await updateAppRoleModulePermissions(
      role,
      moduleId,
      validatedData
    );

    res.status(200).json({
      success: true,
      message: 'Role permissions updated successfully',
      data: { rolePermission },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: { message: 'Validation error', details: error.errors },
      });
    }
    if (error.message === 'Invalid app role' || error.message === 'Module not found') {
      return res.status(400).json({
        success: false,
        error: { message: error.message },
      });
    }
    next(error);
  }
};

export const getUsers = async (req, res, next) => {
  try {
    const { role } = req.params;
    const users = await getUsersByAppRole(role);
    res.status(200).json({
      success: true,
      data: { users },
    });
  } catch (error) {
    if (error.message === 'Invalid app role') {
      return res.status(400).json({
        success: false,
        error: { message: error.message },
      });
    }
    next(error);
  }
};

