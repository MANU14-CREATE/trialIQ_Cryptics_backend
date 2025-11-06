import { z } from 'zod';
import {
  assignAppRoleToUser,
  removeAppRoleFromUser,
  getUserAppRoles,
  assignCustomRoleToUser,
  removeCustomRoleFromUser,
  getUserCustomRoles,
  getAllUserRoles,
} from '../services/userRole.service.js';

const assignAppRoleSchema = z.object({
  role: z.enum(['SUPER_ADMIN', 'APP_MANAGER']),
});

const assignCustomRoleSchema = z.object({
  customRoleId: z.string().uuid(),
});

export const assignAppRole = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const validatedData = assignAppRoleSchema.parse(req.body);

    const userAppRole = await assignAppRoleToUser(userId, validatedData.role);

    res.status(201).json({
      success: true,
      message: 'App role assigned successfully',
      data: { userAppRole },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: { message: 'Validation error', details: error.errors },
      });
    }
    if (
      error.message === 'Invalid app role' ||
      error.message === 'User not found' ||
      error.message === 'App role already assigned to user'
    ) {
      return res.status(400).json({
        success: false,
        error: { message: error.message },
      });
    }
    next(error);
  }
};

export const removeAppRole = async (req, res, next) => {
  try {
    const { userId, role } = req.params;
    await removeAppRoleFromUser(userId, role);

    res.status(200).json({
      success: true,
      message: 'App role removed successfully',
    });
  } catch (error) {
    if (error.message === 'Invalid app role' || error.message === 'App role not assigned to user') {
      return res.status(400).json({
        success: false,
        error: { message: error.message },
      });
    }
    next(error);
  }
};

export const getUserAppRolesList = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const appRoles = await getUserAppRoles(userId);

    res.status(200).json({
      success: true,
      data: { appRoles },
    });
  } catch (error) {
    next(error);
  }
};

export const assignCustomRole = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const validatedData = assignCustomRoleSchema.parse(req.body);

    const userCustomRole = await assignCustomRoleToUser(
      userId,
      validatedData.customRoleId,
      req.user.userId
    );

    res.status(201).json({
      success: true,
      message: 'Custom role assigned successfully',
      data: { userCustomRole },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: { message: 'Validation error', details: error.errors },
      });
    }
    if (
      error.message === 'User not found' ||
      error.message === 'Custom role not found' ||
      error.message === 'Custom role already assigned to user'
    ) {
      return res.status(400).json({
        success: false,
        error: { message: error.message },
      });
    }
    next(error);
  }
};

export const removeCustomRole = async (req, res, next) => {
  try {
    const { userId, customRoleId } = req.params;
    await removeCustomRoleFromUser(userId, customRoleId);

    res.status(200).json({
      success: true,
      message: 'Custom role removed successfully',
    });
  } catch (error) {
    if (error.message === 'Custom role not assigned to user') {
      return res.status(400).json({
        success: false,
        error: { message: error.message },
      });
    }
    next(error);
  }
};

export const getUserCustomRolesList = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const customRoles = await getUserCustomRoles(userId);

    res.status(200).json({
      success: true,
      data: { customRoles },
    });
  } catch (error) {
    next(error);
  }
};

export const getAllRoles = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const roles = await getAllUserRoles(userId);

    res.status(200).json({
      success: true,
      data: roles,
    });
  } catch (error) {
    next(error);
  }
};

