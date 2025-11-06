import { PrismaClient, AppRole } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Get all app roles with their module permissions
 */
export const getAllAppRoles = async () => {
  const roles = Object.values(AppRole);
  const result = [];

  for (const role of roles) {
    const rolePermissions = await prisma.rolePermission.findMany({
      where: { role },
      include: {
        module: true,
      },
    });

    result.push({
      role,
      permissions: rolePermissions,
    });
  }

  return result;
};

/**
 * Get app role permissions by role
 */
export const getAppRolePermissions = async (role) => {
  if (!Object.values(AppRole).includes(role)) {
    throw new Error('Invalid app role');
  }

  return await prisma.rolePermission.findMany({
    where: { role },
    include: {
      module: true,
    },
  });
};

/**
 * Update app role permissions for a module
 */
export const updateAppRoleModulePermissions = async (
  role,
  moduleId,
  permissions
) => {
  if (!Object.values(AppRole).includes(role)) {
    throw new Error('Invalid app role');
  }

  // Check if module exists
  const module = await prisma.module.findUnique({
    where: { id: moduleId },
  });

  if (!module) {
    throw new Error('Module not found');
  }

  // Upsert role permission
  return await prisma.rolePermission.upsert({
    where: {
      role_moduleId: {
        role,
        moduleId,
      },
    },
    update: {
      canView: permissions.canView ?? false,
      canCreate: permissions.canCreate ?? false,
      canEdit: permissions.canEdit ?? false,
      canDelete: permissions.canDelete ?? false,
    },
    create: {
      role,
      moduleId,
      canView: permissions.canView ?? false,
      canCreate: permissions.canCreate ?? false,
      canEdit: permissions.canEdit ?? false,
      canDelete: permissions.canDelete ?? false,
    },
  });
};

/**
 * Get users with a specific app role
 */
export const getUsersByAppRole = async (role) => {
  if (!Object.values(AppRole).includes(role)) {
    throw new Error('Invalid app role');
  }

  return await prisma.userAppRole.findMany({
    where: { role },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          createdAt: true,
        },
      },
    },
  });
};

