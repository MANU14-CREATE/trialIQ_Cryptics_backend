import { z } from 'zod';
import {
  getAllCustomRoles,
  getCustomRoleById,
  createCustomRole,
  updateCustomRole,
  deleteCustomRole,
  getCustomRolesByEntity,
} from '../services/customRole.service.js';

const createCustomRoleSchema = z.object({
  name: z.string().min(1, 'Role name is required'),
  description: z.string().optional().nullable(),
  entityType: z.enum(['NONE', 'ORGANIZATION', 'SPONSOR', 'SITE', 'PROVIDER']),
  entityId: z.string().uuid().optional().nullable(),
  permissions: z.array(z.string()).default([]),
});

const updateCustomRoleSchema = z.object({
  name: z.string().min(1, 'Role name is required').optional(),
  description: z.string().optional().nullable(),
  entityType: z.enum(['NONE', 'ORGANIZATION', 'SPONSOR', 'SITE', 'PROVIDER']).optional(),
  entityId: z.string().uuid().optional().nullable(),
  permissions: z.array(z.string()).optional(),
});

export const getAll = async (req, res, next) => {
  try {
    const { entityType, entityId } = req.query;
    const customRoles = await getAllCustomRoles(entityType || null, entityId || null);

    res.status(200).json({
      success: true,
      data: { customRoles },
    });
  } catch (error) {
    next(error);
  }
};

export const getById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const customRole = await getCustomRoleById(id);

    res.status(200).json({
      success: true,
      data: { customRole },
    });
  } catch (error) {
    if (error.message === 'Custom role not found') {
      return res.status(404).json({
        success: false,
        error: { message: error.message },
      });
    }
    next(error);
  }
};

export const create = async (req, res, next) => {
  try {
    const validatedData = createCustomRoleSchema.parse(req.body);
    const customRole = await createCustomRole(
      validatedData.name,
      validatedData.description,
      validatedData.entityType,
      validatedData.entityId,
      validatedData.permissions,
      req.user.userId
    );

    res.status(201).json({
      success: true,
      message: 'Custom role created successfully',
      data: { customRole },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: { message: 'Validation error', details: error.errors },
      });
    }
    if (error.message === 'Invalid entity type' || error.message === 'Permissions must be an array') {
      return res.status(400).json({
        success: false,
        error: { message: error.message },
      });
    }
    next(error);
  }
};

export const update = async (req, res, next) => {
  try {
    const { id } = req.params;
    const validatedData = updateCustomRoleSchema.parse(req.body);
    const customRole = await updateCustomRole(id, validatedData);

    res.status(200).json({
      success: true,
      message: 'Custom role updated successfully',
      data: { customRole },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: { message: 'Validation error', details: error.errors },
      });
    }
    if (error.message === 'Custom role not found') {
      return res.status(404).json({
        success: false,
        error: { message: error.message },
      });
    }
    if (error.message === 'Invalid entity type' || error.message === 'Permissions must be an array') {
      return res.status(400).json({
        success: false,
        error: { message: error.message },
      });
    }
    next(error);
  }
};

export const remove = async (req, res, next) => {
  try {
    const { id } = req.params;
    await deleteCustomRole(id);

    res.status(200).json({
      success: true,
      message: 'Custom role deleted successfully',
    });
  } catch (error) {
    if (error.message === 'Custom role not found') {
      return res.status(404).json({
        success: false,
        error: { message: error.message },
      });
    }
    next(error);
  }
};

export const getByEntity = async (req, res, next) => {
  try {
    const { entityType, entityId } = req.params;
    const customRoles = await getCustomRolesByEntity(entityType, entityId);

    res.status(200).json({
      success: true,
      data: { customRoles },
    });
  } catch (error) {
    next(error);
  }
};

