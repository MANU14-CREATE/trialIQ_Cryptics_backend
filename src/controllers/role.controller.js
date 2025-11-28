import { z } from 'zod';
import {
  getAllRoles,
  getRoleById,
  createRole,
  updateRole,
  updateRolePermissions,
  deleteRole,
} from '../services/role.service.js';
import { catchAsync } from '../middleware/errorHandler.js';
import rolePolicy from '../policies/role.policy.js';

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

/**
 * Get all roles
 */
export const getAll = catchAsync(async (req, res, next) => {
  const { entity_type, entity_id } = req.query;
  const roles = await getAllRoles(entity_type || null, entity_id || null, req.user);
  
  res.status(200).json({
    success: true,
    data: { roles },
  });
});

/**
 * Get role by ID
 */
export const getById = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const role = await getRoleById(id);

  const canView = await rolePolicy.can(req.user, 'show', role);
  if (!canView) {
    throw new Error('Forbidden: You do not have permission to view this role.');
  }

  res.status(200).json({ success: true, data: { role } });
});

/**
 * Create a new role
 */
export const create = catchAsync(async (req, res, next) => {
  const validatedData = createRoleSchema.parse(req.body);
  const createdBy = req.user?.userId || null;

  const canCreate = await rolePolicy.can(req.user, 'create');
  if (!canCreate) {
    throw new Error('Forbidden: You do not have permission to create roles.');
  }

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
});

/**
 * Update a role
 */
export const update = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const role = await getRoleById(id);
  
  const canUpdate = await rolePolicy.can(req.user, 'update', role);
  if (!canUpdate) {
    throw new Error('Forbidden: You do not have permission to update this role.');
  }

  const validatedData = updateRoleSchema.parse(req.body);
  const updated = await updateRole(id, validatedData);
  res.status(200).json({ success: true, message: 'Role updated successfully', data: { role: updated } });
});

/**
 * Update role permissions
 */
export const updatePermissions = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const role = await getRoleById(id);
  
  const canUpdate = await rolePolicy.can(req.user, 'updatePermissions', role);
  if (!canUpdate) {
    throw new Error('Forbidden: You do not have permission to update role permissions.');
  }

  const validatedData = updateRolePermissionsSchema.parse(req.body);
  const updated = await updateRolePermissions(id, validatedData.permissions);
  res.status(200).json({ success: true, message: 'Role permissions updated successfully', data: { role: updated } });
});

/**
 * Delete a role
 */
export const remove = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const role = await getRoleById(id);
  
  const canDelete = await rolePolicy.can(req.user, 'delete', role);
  if (!canDelete) {
    throw new Error('Forbidden: You do not have permission to delete this role.');
  }
  
  await deleteRole(id);
  res.status(200).json({ success: true, message: 'Role deleted successfully' });
});
