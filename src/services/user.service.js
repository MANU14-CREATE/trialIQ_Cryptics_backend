import argon2 from 'argon2';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// System roles that can be assigned globally
const SYSTEM_ROLES = ['super_admin', 'app_manager'];

// Excluded roles for user filtering (users with these roles will not be returned)
const EXCLUDED_ROLES = ['super_admin', 'user', 'organization_admin', 'sponsor_admin', 'site_manager', 'provider'];

/**
 * Get current user's role name
 */
async function getCurrentUserRoleName(userId) {
  if (!userId) return null;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { role: true },
  });
  return user?.role?.name || null;
}

/**
 * Get current user's role with permissions
 */
async function getCurrentUserRole(userId) {
  if (!userId) return null;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      role: {
        include: {
          permissions: {
            include: {
              module: true,
            },
          },
        },
      },
    },
  });
  return user?.role || null;
}

/**
 * Validate if creator can assign the given role
 * - If creator is super_admin or app_manager, they can assign any role
 * - Otherwise, creator can only assign roles they created
 */
async function validateRoleAssignment(roleId, creatorId) {
  const role = await prisma.role.findUnique({
    where: { id: roleId },
    include: { createdBy: true },
  });

  if (!role) {
    throw new Error('Role not found');
  }

  // Get creator's role name
  const creatorRoleName = await getCurrentUserRoleName(creatorId);

  // If creator is super_admin or app_manager, they can assign any role
  if (SYSTEM_ROLES.includes(creatorRoleName?.toLowerCase())) {
    return true;
  }

  // For other users, check if creator created this role
  if (role.entity_id !== creatorId) {
    throw new Error('You can only assign roles that you created');
  }

  return true;
}

/**
 * Check if user can access another user (user's role must be created by current user)
 */
async function canAccessUser(targetUserId, currentUserId) {
  const currentUserRole = await getCurrentUserRoleName(currentUserId);

  // System roles can access all users
  if (SYSTEM_ROLES.includes(currentUserRole?.toLowerCase())) {
    return true;
  }

  const targetUser = await prisma.user.findUnique({
    where: { id: targetUserId },
    include: { role: true },
  });

  if (!targetUser || !targetUser.role) {
    return false;
  }

  // Check if target user's role was created by current user
  const role = await prisma.role.findUnique({
    where: { id: targetUser.role_id },
  });

  return role?.entity_id === currentUserId;
}

/**
 * Create a new user with role
 */
export const createUser = async (userData, creatorId) => {
  const { name, email, password, phone, role_id } = userData;

  // Validate role assignment
  await validateRoleAssignment(role_id, creatorId);

  // Get the role to validate it's in allowed roles
  const roleToAssign = await prisma.role.findUnique({
    where: { id: role_id },
  });

  if (!roleToAssign) {
    throw new Error('Role not found');
  }

  if (EXCLUDED_ROLES.includes(roleToAssign.name)) {
    throw new Error('Cannot create user with this role');
  }

  // Check if user already exists (by email if provided)
  if (email) {
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new Error('User with this email already exists');
    }
  }

  // Check if user exists by phone if provided
  if (phone) {
    const existingUserByPhone = await prisma.user.findFirst({
      where: { phone },
    });

    if (existingUserByPhone) {
      throw new Error('User with this phone already exists');
    }
  }

  // Hash password
  const hashedPassword = await argon2.hash(password);

  // Create user
  const user = await prisma.user.create({
    data: {
      name,
      email,
      password: hashedPassword,
      phone,
      role_id,
      created_by: creatorId
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role_id: true,
      created_at: true,
      updated_at: true,
      role: {
        include: {
          permissions: {
            include: {
              module: true,
            },
          },
        },
      },
    },
  });

  return user;
};

/**
 * Get all users (filtered by role creator and allowed roles)
 */
export const getAllUsers = async (currentUserId) => {
  const currentUserRole = await getCurrentUserRoleName(currentUserId);

  // System roles can see all users with allowed roles
  if (SYSTEM_ROLES.includes(currentUserRole?.toLowerCase())) {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role_id: true,
        created_at: true,
        updated_at: true,
        created_by: true,
        role: {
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
        },
      },
      orderBy: { created_at: 'desc' },
    });
    // Filter to only return users that don't have excluded roles
    return users.filter(user => !EXCLUDED_ROLES.includes(user.role?.name));
  }

  // Get all roles created by current user
  const userRoles = await prisma.role.findMany({
    where: { entity_id: currentUserId },
    select: { id: true },
  });

  const roleIds = userRoles.map((r) => r.id);

  if (roleIds.length === 0) {
    return [];
  }

  // Get users with roles created by current user
  const users = await prisma.user.findMany({
    where: {
      role_id: { in: roleIds },
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role_id: true,
      created_at: true,
      updated_at: true,
      created_by: true,
      role: {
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
      },
    },
    orderBy: { created_at: 'desc' },
  });
  // Filter to only return users that don't have excluded roles
  return users.filter(user => !EXCLUDED_ROLES.includes(user.role?.name));
};

/**
 * Get user by ID (with access check)
 */
export const getUserById = async (userId, currentUserId) => {
  // Check if current user can access this user
  const canAccess = await canAccessUser(userId, currentUserId);

  if (!canAccess) {
    throw new Error('User not found or you do not have permission to access this user');
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role_id: true,
      created_at: true,
      updated_at: true,
      created_by: true,
      role: {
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
      },
    },
  });

  if (!user) {
    throw new Error('User not found');
  }

  // Check if user's role is in excluded roles
  if (EXCLUDED_ROLES.includes(user.role?.name)) {
    throw new Error('User not found');
  }

  return user;
};

/**
 * Update user (with permission checks)
 */
export const updateUser = async (userId, updateData, currentUserId) => {
  const { name, email, phone, role_id } = updateData;

  // Check if current user can access this user
  const canAccess = await canAccessUser(userId, currentUserId);

  if (!canAccess) {
    throw new Error('User not found or you do not have permission to update this user');
  }

  // Check if user exists
  const existingUser = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!existingUser) {
    throw new Error('User not found');
  }

  // If role is being updated, validate role assignment
  if (role_id && role_id !== existingUser.role_id) {
    await validateRoleAssignment(role_id, currentUserId);
    
    // Validate new role is not in excluded roles
    const newRole = await prisma.role.findUnique({
      where: { id: role_id },
    });

    if (!newRole || EXCLUDED_ROLES.includes(newRole.name)) {
      throw new Error('Cannot update user to this role');
    }
  }

  // If email is being updated, check for duplicates
  if (email && email !== existingUser.email) {
    const emailUser = await prisma.user.findUnique({
      where: { email },
    });

    if (emailUser && emailUser.id !== userId) {
      throw new Error('User with this email already exists');
    }
  }

  // If phone is being updated, check for duplicates
  if (phone && phone !== existingUser.phone) {
    const phoneUser = await prisma.user.findFirst({
      where: { phone },
    });

    if (phoneUser && phoneUser.id !== userId) {
      throw new Error('User with this phone already exists');
    }
  }

  // Update user
  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(name !== undefined && { name }),
      ...(email !== undefined && { email }),
      ...(phone !== undefined && { phone }),
      ...(role_id !== undefined && { role_id }),
      updated_at: new Date(),
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role_id: true,
      created_at: true,
      updated_at: true,
      role: {
        include: {
          permissions: {
            include: {
              module: true,
            },
          },
        },
      },
    },
  });

  return updatedUser;
};

/**
 * Delete user (with permission check)
 */
export const deleteUser = async (userId, currentUserId) => {
  // Check if current user can access this user
  const canAccess = await canAccessUser(userId, currentUserId);

  if (!canAccess) {
    throw new Error('User not found or you do not have permission to delete this user');
  }

  // Check if user exists
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new Error('User not found');
  }

  await prisma.user.delete({
    where: { id: userId },
  });
};

