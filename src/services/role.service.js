import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Get all roles with their permissions
 */
export const getAllRoles = async (includePermissions = true) => {
  return await prisma.role.findMany({
    include: {
      rolePermissions: includePermissions
        ? {
            include: {
              permission: true,
            },
          }
        : false,
    },
    orderBy: { name: 'asc' },
  });
};

/**
 * Get role by ID with permissions
 */
export const getRoleById = async (id, includePermissions = true) => {
  const role = await prisma.role.findUnique({
    where: { id },
    include: {
      rolePermissions: includePermissions
        ? {
            include: {
              permission: true,
            },
          }
        : false,
    },
  });

  if (!role) {
    throw new Error('Role not found');
  }

  return role;
};

/**
 * Get role by name
 */
export const getRoleByName = async (name) => {
  return await prisma.role.findUnique({
    where: { name },
    include: {
      rolePermissions: {
        include: {
          permission: true,
        },
      },
    },
  });
};

/**
 * Create a new role
 */
export const createRole = async (name, description = null, permissionIds = []) => {
  // Check if role already exists
  const existingRole = await prisma.role.findUnique({
    where: { name },
  });

  if (existingRole) {
    throw new Error('Role with this name already exists');
  }

  // Validate permissions exist
  if (permissionIds.length > 0) {
    const permissions = await prisma.permission.findMany({
      where: { id: { in: permissionIds } },
    });

    if (permissions.length !== permissionIds.length) {
      throw new Error('One or more permissions not found');
    }
  }

  // Create role with permissions
  return await prisma.role.create({
    data: {
      name,
      description,
      rolePermissions: {
        create: permissionIds.map((permissionId) => ({
          permissionId,
        })),
      },
    },
    include: {
      rolePermissions: {
        include: {
          permission: true,
        },
      },
    },
  });
};

/**
 * Update a role
 */
export const updateRole = async (id, data) => {
  // Check if role exists
  await getRoleById(id, false);

  // If name is being updated, check for duplicates
  if (data.name) {
    const existingRole = await prisma.role.findUnique({
      where: { name: data.name },
    });
    if (existingRole && existingRole.id !== id) {
      throw new Error('Role with this name already exists');
    }
  }

  // Update role basic info
  const updateData = {
    ...(data.name && { name: data.name }),
    ...(data.description !== undefined && { description: data.description }),
    updatedAt: new Date(),
  };

  return await prisma.role.update({
    where: { id },
    data: updateData,
    include: {
      rolePermissions: {
        include: {
          permission: true,
        },
      },
    },
  });
};

/**
 * Update role permissions
 */
export const updateRolePermissions = async (roleId, permissionIds) => {
  // Check if role exists
  await getRoleById(roleId, false);

  // Validate permissions exist
  if (permissionIds.length > 0) {
    const permissions = await prisma.permission.findMany({
      where: { id: { in: permissionIds } },
    });

    if (permissions.length !== permissionIds.length) {
      throw new Error('One or more permissions not found');
    }
  }

  // Delete existing role permissions
  await prisma.rolePermission.deleteMany({
    where: { roleId },
  });

  // Create new role permissions
  if (permissionIds.length > 0) {
    await prisma.rolePermission.createMany({
      data: permissionIds.map((permissionId) => ({
        roleId,
        permissionId,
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

  return await prisma.role.delete({
    where: { id },
  });
};

/**
 * Create role with permissions mapping
 */
export const createRoleWithPermissions = async (name, description, permissionNames) => {
  // Get permission IDs by names
  const permissions = await prisma.permission.findMany({
    where: { name: { in: permissionNames } },
  });

  if (permissions.length !== permissionNames.length) {
    const foundNames = permissions.map((p) => p.name);
    const missing = permissionNames.filter((name) => !foundNames.includes(name));
    throw new Error(`Permissions not found: ${missing.join(', ')}`);
  }

  const permissionIds = permissions.map((p) => p.id);

  return await createRole(name, description, permissionIds);
};

/**
 * Create or update role with permissions by name
 */
export const upsertRoleWithPermissions = async (name, description, permissionNames) => {
  // Get permission IDs by names
  const permissions = await prisma.permission.findMany({
    where: { name: { in: permissionNames } },
  });

  if (permissions.length !== permissionNames.length) {
    const foundNames = permissions.map((p) => p.name);
    const missing = permissionNames.filter((name) => !foundNames.includes(name));
    throw new Error(`Permissions not found: ${missing.join(', ')}`);
  }

  const permissionIds = permissions.map((p) => p.id);

  const existingRole = await prisma.role.findUnique({
    where: { name },
  });

  if (existingRole) {
    // Update existing role
    await updateRole(existingRole.id, { description });
    return await updateRolePermissions(existingRole.id, permissionIds);
  } else {
    // Create new role
    return await createRole(name, description, permissionIds);
  }
};

