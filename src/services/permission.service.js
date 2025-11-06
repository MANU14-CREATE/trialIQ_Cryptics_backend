import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Get all permissions
 */
export const getAllPermissions = async () => {
  return await prisma.permission.findMany({
    orderBy: { name: 'asc' },
  });
};

/**
 * Get permission by ID
 */
export const getPermissionById = async (id) => {
  const permission = await prisma.permission.findUnique({
    where: { id },
  });

  if (!permission) {
    throw new Error('Permission not found');
  }

  return permission;
};

/**
 * Get permission by name
 */
export const getPermissionByName = async (name) => {
  return await prisma.permission.findUnique({
    where: { name },
  });
};

/**
 * Create a new permission
 */
export const createPermission = async (name, description = null) => {
  // Check if permission already exists
  const existingPermission = await getPermissionByName(name);
  if (existingPermission) {
    throw new Error('Permission with this name already exists');
  }

  return await prisma.permission.create({
    data: {
      name,
      description,
    },
  });
};

/**
 * Update a permission
 */
export const updatePermission = async (id, data) => {
  // Check if permission exists
  await getPermissionById(id);

  // If name is being updated, check for duplicates
  if (data.name) {
    const existingPermission = await getPermissionByName(data.name);
    if (existingPermission && existingPermission.id !== id) {
      throw new Error('Permission with this name already exists');
    }
  }

  return await prisma.permission.update({
    where: { id },
    data: {
      ...data,
      updatedAt: new Date(),
    },
  });
};

/**
 * Delete a permission
 */
export const deletePermission = async (id) => {
  // Check if permission exists
  await getPermissionById(id);

  return await prisma.permission.delete({
    where: { id },
  });
};

/**
 * Create multiple permissions if they don't exist
 */
export const createPermissionsIfNotExist = async (permissions) => {
  const results = [];

  for (const perm of permissions) {
    const existing = await getPermissionByName(perm.name);
    if (!existing) {
      const created = await prisma.permission.create({
        data: {
          name: perm.name,
          description: perm.description || null,
        },
      });
      results.push({ created: true, permission: created });
    } else {
      results.push({ created: false, permission: existing });
    }
  }

  return results;
};

