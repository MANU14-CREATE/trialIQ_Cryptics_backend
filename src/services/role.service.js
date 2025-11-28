import { PrismaClient } from '@prisma/client';
import { SYSTEM_ROLES } from '../constants/roles.js';
import { getCurrentUserRole } from './user.service.js';

const prisma = new PrismaClient();

const ROLE_INCLUDE = {
  permissions: {
    include: {
      module: true,
    },
  },
  createdBy: {
    select: {
      id: true,
      email: true,
      phone: true,
    },
  },
};

/**
 * Get all roles with their permissions
 */
export const getAllRoles = async (entityType = null, entityId = null, user = null) => {
  const where = {};
  const userRole = await getCurrentUserRole(user.userId);

  if (entityType !== null) {
    where.entity_type = entityType;
  }

  if (entityId !== null) {
    where.entity_id = entityId;
  }
  // Non-system-admins can only see roles with there entity Id.
  if (user && userRole && !SYSTEM_ROLES.includes(userRole.name)) {
    where.entity_id = user.userId;
  }

  return await prisma.role.findMany({
    where,
    include: ROLE_INCLUDE,
    orderBy: { created_at: 'desc' },
  });
};

/**
 * Get role by ID with permissions
 */
export const getRoleById = async (id, includePermissions = true) => {
  const role = await prisma.role.findUnique({
    where: { id },
    include: {
        ...ROLE_INCLUDE,
        permissions: includePermissions ? ROLE_INCLUDE.permissions : false,
    }
  });

  if (!role) {
    throw new Error('Role not found');
  }

  return role;
};

/**
 * Create a new role
 */
export const createRole = async (data, user) => {
  const { name, description, entity_type = 'none', entity_id = null } = data;
  const createdBy = user.userId;
  
  return prisma.$transaction(async (tx) => {
    // Check if role with same name, entity_type, and entity_id already exists
    const existingRole = await tx.role.findFirst({
      where: {
        name,
        entity_type: entityType,
        entity_id: entityId,
      },
    });

    if (existingRole) {
      throw new Error('Role with this name already exists for this entity');
    }

    // Create role
    const role = await tx.role.create({
      data: {
        name,
        description,
        entity_type: entityType,
        entity_id: entityId,
        created_by: createdBy,
      },
      include: ROLE_INCLUDE,
    });

    return role;
  });
};

/**
 * Update a role
 */
export const updateRole = async (id, data) => {
  return prisma.$transaction(async (tx) => {
    // Check if role exists
    const existingRole = await tx.role.findUnique({ where: { id } });
    if (!existingRole) {
      throw new Error('Role not found');
    }

    // If name is being updated, check for duplicates
    if (data.name) {
      const duplicateRole = await tx.role.findFirst({
        where: {
          name: data.name,
          entity_type: data.entity_type !== undefined ? data.entity_type : existingRole.entity_type,
          entity_id: data.entity_id !== undefined ? data.entity_id : existingRole.entity_id,
          NOT: { id },
        },
      });

      if (duplicateRole) {
        throw new Error('Role with this name already exists for this entity');
      }
    }

    // Update role
    const updatedRole = await tx.role.update({
      where: { id },
      data: {
        ...data,
        updated_at: new Date(),
      },
      include: ROLE_INCLUDE,
    });

    return updatedRole;
  });
};

/**
 * Update role permissions for modules
 */
export const updateRolePermissions = async (roleId, permissions) => {
  return prisma.$transaction(async (tx) => {
    // Check if role exists
    const role = await tx.role.findUnique({ where: { id: roleId } });
    if (!role) {
      throw new Error('Role not found');
    }

    // Validate modules exist
    const moduleIds = permissions.map((p) => p.module_id);
    if (moduleIds.length > 0) {
      const modules = await tx.module.findMany({
        where: { id: { in: moduleIds } },
      });

      if (modules.length !== moduleIds.length) {
        throw new Error('One or more modules not found');
      }
    }

    // Delete existing role permissions
    await tx.rolePermission.deleteMany({
      where: { role_id: roleId },
    });

    // Create new role permissions
    if (permissions.length > 0) {
      await tx.rolePermission.createMany({
        data: permissions.map((perm) => ({
          role_id: roleId,
          module_id: perm.module_id,
          can_view: perm.can_view || false,
          can_create: perm.can_create || false,
          can_edit: perm.can_edit || false,
          can_delete: perm.can_delete || false,
        })),
      });
    }

    // Return updated role with permissions
    return await tx.role.findUnique({
      where: { id: roleId },
      include: {
        permissions: {
          include: {
            module: true,
          },
        },
      },
    });
  });
};

/**
 * Delete a role
 */
export const deleteRole = async (id) => {
  return prisma.$transaction(async (tx) => {
    // Check if role exists
    const role = await tx.role.findUnique({ where: { id } });
    if (!role) {
      throw new Error('Role not found');
    }

    // Note: Dependent records in RolePermission will be deleted automatically if using a foreign key with cascade delete.
    // If not, they should be deleted manually here.
    await tx.rolePermission.deleteMany({
      where: { role_id: id },
    });

    await tx.role.delete({
      where: { id },
    });
  });
};