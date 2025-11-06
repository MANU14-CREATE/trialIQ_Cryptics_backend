import { PrismaClient, EntityType } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Get all custom roles (filtered by entity type and entity ID if provided)
 */
export const getAllCustomRoles = async (entityType = null, entityId = null) => {
  const where = {};
  if (entityType) {
    where.entityType = entityType;
  }
  if (entityId) {
    where.entityId = entityId;
  }

  return await prisma.customRole.findMany({
    where,
    orderBy: { createdAt: 'desc' },
  });
};

/**
 * Get custom role by ID
 */
export const getCustomRoleById = async (id) => {
  const customRole = await prisma.customRole.findUnique({
    where: { id },
  });

  if (!customRole) {
    throw new Error('Custom role not found');
  }

  return customRole;
};

/**
 * Create a new custom role
 */
export const createCustomRole = async (
  name,
  description,
  entityType,
  entityId,
  permissions,
  createdBy
) => {
  // Validate entity type
  if (!Object.values(EntityType).includes(entityType)) {
    throw new Error('Invalid entity type');
  }

  // Validate permissions is an array
  if (!Array.isArray(permissions)) {
    throw new Error('Permissions must be an array');
  }

  return await prisma.customRole.create({
    data: {
      name,
      description,
      entityType,
      entityId: entityId || null,
      permissions: permissions,
      createdBy,
    },
  });
};

/**
 * Update a custom role
 */
export const updateCustomRole = async (id, data) => {
  // Check if custom role exists
  await getCustomRoleById(id);

  // Validate entity type if provided
  if (data.entityType && !Object.values(EntityType).includes(data.entityType)) {
    throw new Error('Invalid entity type');
  }

  // Validate permissions if provided
  if (data.permissions && !Array.isArray(data.permissions)) {
    throw new Error('Permissions must be an array');
  }

  return await prisma.customRole.update({
    where: { id },
    data: {
      ...data,
      updatedAt: new Date(),
    },
  });
};

/**
 * Delete a custom role
 */
export const deleteCustomRole = async (id) => {
  // Check if custom role exists
  await getCustomRoleById(id);

  return await prisma.customRole.delete({
    where: { id },
  });
};

/**
 * Get custom roles for a specific entity
 */
export const getCustomRolesByEntity = async (entityType, entityId) => {
  return await prisma.customRole.findMany({
    where: {
      entityType,
      entityId,
    },
    orderBy: { name: 'asc' },
  });
};

