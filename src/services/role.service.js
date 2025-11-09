import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Get all roles with their permissions
 */
export const getAllRoles = async (entityType = null, entityId = null, currentUser = null, currentUserRole = null) => {
  const where = {};
  
  if (entityType !== null) {
    where.entity_type = entityType;
  }
  
  if (entityId !== null) {
    where.entity_id = entityId;
  }
  // Only show all if super_admin/app_manager; else only roles created by currentUser
  if (currentUserRole !== 'super_admin' && currentUserRole !== 'app_manager') {
    where.created_by = currentUser;
  }

  return await prisma.role.findMany({
    where,
    include: {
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
    },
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
      permissions: includePermissions
        ? {
            include: {
              module: true,
            },
          }
        : false,
      createdBy: {
        select: {
          id: true,
          email: true,
          phone: true,
        },
      },
    },
  });

  if (!role) {
    throw new Error('Role not found');
  }

  return role;
};

/**
 * Create a new role
 */
export const createRole = async (name, description = null, entityType = 'none', entityId = null, createdBy = null) => {
  // Check if role with same name, entity_type, and entity_id already exists
  const existingRole = await prisma.role.findFirst({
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
  const role = await prisma.role.create({
    data: {
      name,
      description,
      entity_type: entityType,
      entity_id: entityId,
      created_by: createdBy,
    },
    include: {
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
    },
  });

  return role;
};

/**
 * Update a role
 */
export const updateRole = async (id, data) => {
  // Check if role exists
  const existingRole = await getRoleById(id, false);

  // If name is being updated, check for duplicates
  if (data.name) {
    const duplicateRole = await prisma.role.findFirst({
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
  const updatedRole = await prisma.role.update({
    where: { id },
    data: {
      ...data,
      updated_at: new Date(),
    },
    include: {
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
    },
  });

  return updatedRole;
};

/**
 * Update role permissions for modules
 */
export const updateRolePermissions = async (roleId, permissions) => {
  // Check if role exists
  await getRoleById(roleId, false);

  // Validate modules exist
  const moduleIds = permissions.map((p) => p.module_id);
  if (moduleIds.length > 0) {
    const modules = await prisma.module.findMany({
      where: { id: { in: moduleIds } },
    });

    if (modules.length !== moduleIds.length) {
      throw new Error('One or more modules not found');
    }
  }

  // Delete existing role permissions
  await prisma.rolePermission.deleteMany({
    where: { role_id: roleId },
  });

  // Create new role permissions
  if (permissions.length > 0) {
    await prisma.rolePermission.createMany({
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
  return await getRoleById(roleId, true);
};

/**
 * Delete a role
 */
export const deleteRole = async (id) => {
  // Check if role exists
  await getRoleById(id, false);

  await prisma.role.delete({
    where: { id },
  });
};
