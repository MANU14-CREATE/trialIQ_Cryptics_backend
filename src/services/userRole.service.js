import { PrismaClient, AppRole } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Assign app role to user
 */
export const assignAppRoleToUser = async (userId, role) => {
  if (!Object.values(AppRole).includes(role)) {
    throw new Error('Invalid app role');
  }

  // Check if user exists
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new Error('User not found');
  }

  // Check if role already assigned
  const existing = await prisma.userAppRole.findUnique({
    where: {
      userId_role: {
        userId,
        role,
      },
    },
  });

  if (existing) {
    throw new Error('App role already assigned to user');
  }

  return await prisma.userAppRole.create({
    data: {
      userId,
      role,
    },
    include: {
      user: {
        select: {
          id: true,
          email: true,
        },
      },
    },
  });
};

/**
 * Remove app role from user
 */
export const removeAppRoleFromUser = async (userId, role) => {
  if (!Object.values(AppRole).includes(role)) {
    throw new Error('Invalid app role');
  }

  const userAppRole = await prisma.userAppRole.findUnique({
    where: {
      userId_role: {
        userId,
        role,
      },
    },
  });

  if (!userAppRole) {
    throw new Error('App role not assigned to user');
  }

  return await prisma.userAppRole.delete({
    where: {
      userId_role: {
        userId,
        role,
      },
    },
  });
};

/**
 * Get user's app roles
 */
export const getUserAppRoles = async (userId) => {
  return await prisma.userAppRole.findMany({
    where: { userId },
    include: {
      user: {
        select: {
          id: true,
          email: true,
        },
      },
    },
  });
};

/**
 * Assign custom role to user
 */
export const assignCustomRoleToUser = async (userId, customRoleId, assignedBy) => {
  // Check if user exists
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new Error('User not found');
  }

  // Check if custom role exists
  const customRole = await prisma.customRole.findUnique({
    where: { id: customRoleId },
  });

  if (!customRole) {
    throw new Error('Custom role not found');
  }

  // Check if already assigned
  const existing = await prisma.userCustomRole.findUnique({
    where: {
      userId_customRoleId: {
        userId,
        customRoleId,
      },
    },
  });

  if (existing) {
    throw new Error('Custom role already assigned to user');
  }

  return await prisma.userCustomRole.create({
    data: {
      userId,
      customRoleId,
      assignedBy,
    },
    include: {
      user: {
        select: {
          id: true,
          email: true,
        },
      },
      customRole: true,
    },
  });
};

/**
 * Remove custom role from user
 */
export const removeCustomRoleFromUser = async (userId, customRoleId) => {
  const userCustomRole = await prisma.userCustomRole.findUnique({
    where: {
      userId_customRoleId: {
        userId,
        customRoleId,
      },
    },
  });

  if (!userCustomRole) {
    throw new Error('Custom role not assigned to user');
  }

  return await prisma.userCustomRole.delete({
    where: {
      userId_customRoleId: {
        userId,
        customRoleId,
      },
    },
  });
};

/**
 * Get user's custom roles
 */
export const getUserCustomRoles = async (userId) => {
  return await prisma.userCustomRole.findMany({
    where: { userId },
    include: {
      customRole: true,
      user: {
        select: {
          id: true,
          email: true,
        },
      },
    },
  });
};

/**
 * Get all roles (app + custom) for a user
 */
export const getAllUserRoles = async (userId) => {
  const [appRoles, customRoles] = await Promise.all([
    getUserAppRoles(userId),
    getUserCustomRoles(userId),
  ]);

  return {
    appRoles,
    customRoles,
  };
};

