import argon2 from 'argon2';
import { PrismaClient } from '@prisma/client';
import { SYSTEM_ROLES, EXCLUDED_ROLES } from '../constants/roles.js';

const prisma = new PrismaClient();

const USER_SELECT = {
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
};

const USER_SELECT_WITH_CREATED_BY = {
    ...USER_SELECT,
    created_by: true,
    role: {
        include: {
            ...USER_SELECT.role.include,
            createdBy: {
                select: {
                    id: true,
                    email: true,
                    phone: true,
                },
            },
        },
    },
};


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
export async function getCurrentUserRole(userId) {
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

export const validateUserUniqueness = async (tx, { email, phone, userIdToIgnore = null }) => {
  // Check if user already exists (by email if provided)  
    if (email) {
        const existingUser = await tx.user.findUnique({
            where: { email },
        });

        if (existingUser && existingUser.id !== userIdToIgnore) {
            throw new Error('User with this email already exists');
        }
    }

  // Check if user exists by phone if provided
    if (phone) {
        const existingUserByPhone = await tx.user.findFirst({
            where: { phone },
        });

        if (existingUserByPhone && existingUserByPhone.id !== userIdToIgnore) {
            throw new Error('User with this phone already exists');
        }
    }
}

/**
 * Create a new user with role
 */
export const createUser = async (userData, creatorId) => {
  return prisma.$transaction(async (tx) => {
    const { name, email, password, phone, role_id } = userData;

    // Validate role assignment
    await validateRoleAssignment(role_id, creatorId);

    // Get the role to validate it's in allowed roles
    const roleToAssign = await tx.role.findUnique({
      where: { id: role_id },
    });

    if (!roleToAssign) {
      throw new Error('Role not found');
    }

    if (EXCLUDED_ROLES.includes(roleToAssign.name)) {
      throw new Error('Cannot create user with this role');
    }

    await validateUserUniqueness(tx, { email, phone });

    // Hash password
    const hashedPassword = await argon2.hash(password);

    // Create user
    const user = await tx.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        phone,
        role_id,
        created_by: creatorId
      },
      select: USER_SELECT,
    });

    return user;
  });
};

/**
 * Get all users (filtered by role creator and allowed roles)
 */
export const getAllUsers = async (currentUserId) => {
  const currentUserRole = await getCurrentUserRoleName(currentUserId);

  // System roles can see all users with allowed roles
  if (SYSTEM_ROLES.includes(currentUserRole?.toLowerCase())) {
    const users = await prisma.user.findMany({
      select: USER_SELECT_WITH_CREATED_BY,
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
    select: USER_SELECT_WITH_CREATED_BY,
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
    select: USER_SELECT_WITH_CREATED_BY,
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
  return prisma.$transaction(async (tx) => {
    const { name, email, phone, role_id, password } = updateData;

    // Check if current user can access this user
    const canAccess = await canAccessUser(userId, currentUserId);

    if (!canAccess) {
      throw new Error('User not found or you do not have permission to update this user');
    }

    // Check if user exists
    const existingUser = await tx.user.findUnique({
      where: { id: userId },
    });

    if (!existingUser) {
      throw new Error('User not found');
    }

    // If role is being updated, validate role assignment
    if (role_id && role_id !== existingUser.role_id) {
      await validateRoleAssignment(role_id, currentUserId);
      
      // Validate new role is not in excluded roles
      const newRole = await tx.role.findUnique({
        where: { id: role_id },
      });

      if (!newRole || EXCLUDED_ROLES.includes(newRole.name)) {
        throw new Error('Cannot update user to this role');
      }
    }

    await validateUserUniqueness(tx, { email, phone, userIdToIgnore: userId });

    const dataToUpdate = {
        ...(name !== undefined && { name }),
        ...(email !== undefined && { email }),
        ...(phone !== undefined && { phone }),
        ...(role_id !== undefined && { role_id }),
        updated_at: new Date(),
    };

    if (password) {
        dataToUpdate.password = await argon2.hash(password);
    }

    // Update user
    const updatedUser = await tx.user.update({
      where: { id: userId },
      data: dataToUpdate,
      select: USER_SELECT,
    });

    return updatedUser;
  });
};

/**
 * Delete user (with permission check)
 */
export const deleteUser = async (userId, currentUserId) => {
  return prisma.$transaction(async (tx) => {
    // Check if current user can access this user
    const canAccess = await canAccessUser(userId, currentUserId);

    if (!canAccess) {
      throw new Error('User not found or you do not have permission to delete this user');
    }

    // Check if user exists
    const user = await tx.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new Error('User not found');
    }

    await tx.user.delete({
      where: { id: userId },
    });
  });
};

export const updateUserFromSite = async (tx, userId, data) => {
    const { name, email, phone, password } = data;

    await validateUserUniqueness(tx, { email, phone, userIdToIgnore: userId });

    const userUpdateData = {};
    if (email) {
        userUpdateData.email = email;
    }
    if (phone !== undefined) {
        userUpdateData.phone = phone;
    }
    if (name) {
        userUpdateData.name = name;
    }
    if (password) {
        userUpdateData.password = await argon2.hash(password);
    }

    if (Object.keys(userUpdateData).length > 0) {
        await tx.user.update({
            where: { id: userId },
            data: userUpdateData,
        });
    }
}