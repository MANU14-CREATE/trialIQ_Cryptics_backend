import { z } from 'zod';
import {
  getAllRoles,
  getRoleById,
  createRole,
  updateRole,
  updateRolePermissions,
  deleteRole,
} from '../services/role.service.js';
import { PrismaClient } from '@prisma/client';

// Validation schemas
const createRoleSchema = z.object({
  name: z.string().min(1, 'Role name is required'),
  description: z.string().optional().nullable(),
  entity_type: z.enum(['none', 'organization', 'sponsor', 'site', 'provider']).default('none'),
  entity_id: z.string().uuid().optional().nullable(),
  permissions: z.array(
    z.object({
      module_id: z.string().uuid(),
      can_view: z.boolean().default(false),
      can_create: z.boolean().default(false),
      can_edit: z.boolean().default(false),
      can_delete: z.boolean().default(false),
    })
  ).optional().default([]),
});

const updateRoleSchema = z.object({
  name: z.string().min(1, 'Role name is required').optional(),
  description: z.string().optional().nullable(),
  entity_type: z.enum(['none', 'organization', 'sponsor', 'site', 'provider']).optional(),
  entity_id: z.string().uuid().optional().nullable(),
});

const updateRolePermissionsSchema = z.object({
  permissions: z.array(
    z.object({
      module_id: z.string().uuid(),
      can_view: z.boolean().default(false),
      can_create: z.boolean().default(false),
      can_edit: z.boolean().default(false),
      can_delete: z.boolean().default(false),
    })
  ),
});

const prisma = new PrismaClient();

// helper: get current user's role name
async function getCurrentUserRole(userId) {
  if (!userId) return null;
  const dbUser = await prisma.user.findUnique({ where: { id: userId }, include: { role: true } });
  return dbUser?.role?.name || null;
}

/**
 * Get all roles
 */
export const getAll = async (req, res, next) => {
  try {
    const { entity_type, entity_id } = req.query;
    const userId = req.user?.userId;
    // Fetch user's "master" role name
    let userRole = null;
    if (userId) {
      const dbUser = await prisma.user.findUnique({ where: { id: userId }, include: { role: true } });
      userRole = dbUser?.role?.name || null;
    }
    const roles = await getAllRoles(
      entity_type || null,
      entity_id || null,
      userId,
      userRole
    );
    res.status(200).json({
      success: true,
      data: { roles },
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
    const userId = req.user?.userId;
    const userRole = await getCurrentUserRole(userId);
    const role = await getRoleById(id);

    if (userRole !== 'super_admin' && userRole !== 'app_manager' && role.created_by !== userId) {
      return res.status(403).json({ success: false, error: { message: 'Forbidden: insufficient permissions' } });
    }
    res.status(200).json({ success: true, data: { role } });
  } catch (error) {
    if (error.message === 'Role not found') {
      return res.status(404).json({ success: false, error: { message: error.message } });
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
    const createdBy = req.user?.userId || null;

    const role = await createRole(
      validatedData.name,
      validatedData.description,
      validatedData.entity_type,
      validatedData.entity_id,
      createdBy
    );

    // If permissions are provided, update them
    if (validatedData.permissions && validatedData.permissions.length > 0) {
      await updateRolePermissions(role.id, validatedData.permissions);
      const updatedRole = await getRoleById(role.id);
      return res.status(201).json({
        success: true,
        message: 'Role created successfully',
        data: {
          role: updatedRole,
        },
      });
    }

    res.status(201).json({
      success: true,
      message: 'Role created successfully',
      data: {
        role,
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
      error.message === 'Role with this name already exists for this entity' ||
      error.message === 'One or more modules not found'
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
    const userId = req.user?.userId;
    const userRole = await getCurrentUserRole(userId);
    const role = await getRoleById(id);
    if (userRole !== 'super_admin' && userRole !== 'app_manager' && role.created_by !== userId) {
      return res.status(403).json({ success: false, error: { message: 'Forbidden: insufficient permissions' } });
    }

    const validatedData = updateRoleSchema.parse(req.body);
    const updated = await updateRole(id, validatedData);
    res.status(200).json({ success: true, message: 'Role updated successfully', data: { role: updated } });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ success: false, error: { message: 'Validation error', details: error.errors } });
    }
    if (error.message === 'Role not found') {
      return res.status(404).json({ success: false, error: { message: error.message } });
    }
    if (error.message === 'Role with this name already exists for this entity') {
      return res.status(409).json({ success: false, error: { message: error.message } });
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
    const userId = req.user?.userId;
    const userRole = await getCurrentUserRole(userId);
    const role = await getRoleById(id);
    if (userRole !== 'super_admin' && userRole !== 'app_manager' && role.created_by !== userId) {
      return res.status(403).json({ success: false, error: { message: 'Forbidden: insufficient permissions' } });
    }

    const validatedData = updateRolePermissionsSchema.parse(req.body);
    const updated = await updateRolePermissions(id, validatedData.permissions);
    res.status(200).json({ success: true, message: 'Role permissions updated successfully', data: { role: updated } });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ success: false, error: { message: 'Validation error', details: error.errors } });
    }
    if (error.message === 'Role not found' || error.message === 'One or more modules not found') {
      return res.status(404).json({ success: false, error: { message: error.message } });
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
    const userId = req.user?.userId;
    const userRole = await getCurrentUserRole(userId);
    const role = await getRoleById(id);
    if (userRole !== 'super_admin' && userRole !== 'app_manager' && role.created_by !== userId) {
      return res.status(403).json({ success: false, error: { message: 'Forbidden: insufficient permissions' } });
    }
    await deleteRole(id);
    res.status(200).json({ success: true, message: 'Role deleted successfully' });
  } catch (error) {
    if (error.message === 'Role not found') {
      return res.status(404).json({ success: false, error: { message: error.message } });
    }
    next(error);
  }
};
