import argon2 from 'argon2';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// System roles that can be assigned globally
const SYSTEM_ROLES = ['super_admin', 'app_manager'];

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
  if (role.created_by !== creatorId) {
    throw new Error('You can only assign roles that you created');
  }

  return true;
}

/**
 * Validate permissions assignment
 * - Creator can only assign permissions for modules they have access to
 * - Creator cannot assign higher permissions than they hold
 */
async function validatePermissionsAssignment(permissions, creatorId) {
  const creatorRole = await getCurrentUserRole(creatorId);

  if (!creatorRole) {
    throw new Error('Creator role not found');
  }

  // System roles can assign any permissions
  if (SYSTEM_ROLES.includes(creatorRole.name.toLowerCase())) {
    return true;
  }

  // Create a map of creator's permissions by module name
  const creatorPermissionsMap = new Map();
  creatorRole.permissions.forEach((perm) => {
    creatorPermissionsMap.set(perm.module.name.toLowerCase(), {
      can_view: perm.can_view,
      can_create: perm.can_create,
      can_edit: perm.can_edit,
      can_delete: perm.can_delete,
    });
  });

  // Validate each permission being assigned
  for (const perm of permissions) {
    const moduleName = perm.module_name.toLowerCase();
    const creatorPerm = creatorPermissionsMap.get(moduleName);

    // Check if creator has access to this module
    if (!creatorPerm) {
      throw new Error(`You do not have access to module: ${perm.module_name}`);
    }

    // Check if creator is trying to assign higher permissions than they have
    // Map can_update to can_edit for validation
    const requestedUpdate = perm.can_update !== undefined ? perm.can_update : perm.can_edit;

    if (perm.can_view && !creatorPerm.can_view) {
      throw new Error(`You cannot assign view permission for module: ${perm.module_name} (you don't have it)`);
    }

    if (perm.can_create && !creatorPerm.can_create) {
      throw new Error(`You cannot assign create permission for module: ${perm.module_name} (you don't have it)`);
    }

    if (requestedUpdate && !creatorPerm.can_edit) {
      throw new Error(`You cannot assign update/edit permission for module: ${perm.module_name} (you don't have it)`);
    }

    if (perm.can_delete && !creatorPerm.can_delete) {
      throw new Error(`You cannot assign delete permission for module: ${perm.module_name} (you don't have it)`);
    }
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

  return role?.created_by === currentUserId;
}

/**
 * Create a new user with role and permissions
 */
export const createUser = async (userData, creatorId) => {
  const { email, password, phone, role_id, permissions } = userData;

  // Validate role assignment
  await validateRoleAssignment(role_id, creatorId);

  // Validate permissions assignment
  if (permissions && permissions.length > 0) {
    await validatePermissionsAssignment(permissions, creatorId);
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

  // Get the role to create role permissions
  const role = await prisma.role.findUnique({
    where: { id: role_id },
  });

  if (!role) {
    throw new Error('Role not found');
  }

  // Create user
  const user = await prisma.user.create({
    data: {
      email,
      password: hashedPassword,
      phone,
      role_id,
      created_by: creatorId,
    },
    select: {
      id: true,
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

  // If permissions are provided, update role permissions
  if (permissions && permissions.length > 0) {
    // Get module IDs from module names
    const moduleNames = permissions.map((p) => p.module_name);
    const modules = await prisma.module.findMany({
      where: { name: { in: moduleNames } },
    });

    if (modules.length !== moduleNames.length) {
      throw new Error('One or more modules not found');
    }

    // Create a map of module name to module ID
    const moduleMap = new Map();
    modules.forEach((module) => {
      moduleMap.set(module.name.toLowerCase(), module.id);
    });

    // Delete existing role permissions for these modules
    const moduleIds = modules.map((m) => m.id);
    await prisma.rolePermission.deleteMany({
      where: {
        role_id: role_id,
        module_id: { in: moduleIds },
      },
    });

    // Create new role permissions
    const rolePermissions = permissions.map((perm) => {
      const moduleId = moduleMap.get(perm.module_name.toLowerCase());
      // Map can_update to can_edit
      const canEdit = perm.can_update !== undefined ? perm.can_update : perm.can_edit;

      return {
        role_id: role_id,
        module_id: moduleId,
        can_view: perm.can_view || false,
        can_create: perm.can_create || false,
        can_edit: canEdit || false,
        can_delete: perm.can_delete || false,
      };
    });

    await prisma.rolePermission.createMany({
      data: rolePermissions,
    });
  }

  // Return user with updated permissions
  return await prisma.user.findUnique({
    where: { id: user.id },
    select: {
      id: true,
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
};

/**
 * Get all users (filtered by role creator)
 */
export const getAllUsers = async (currentUserId) => {
  const currentUserRole = await getCurrentUserRoleName(currentUserId);

  // System roles can see all users
  if (SYSTEM_ROLES.includes(currentUserRole?.toLowerCase())) {
    return await prisma.user.findMany({
      select: {
        id: true,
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
  }

  // Get all roles created by current user
  const userRoles = await prisma.role.findMany({
    where: { created_by: currentUserId },
    select: { id: true },
  });

  const roleIds = userRoles.map((r) => r.id);

  if (roleIds.length === 0) {
    return [];
  }

  // Get users with roles created by current user
  return await prisma.user.findMany({
    where: {
      role_id: { in: roleIds },
    },
    select: {
      id: true,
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

  return user;
};

/**
 * Update user (with permission checks)
 */
export const updateUser = async (userId, updateData, currentUserId) => {
  const { email, phone, role_id, permissions } = updateData;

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
  }

  // If permissions are being updated, validate permissions assignment
  if (permissions && permissions.length > 0) {
    await validatePermissionsAssignment(permissions, currentUserId);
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
      ...(email !== undefined && { email }),
      ...(phone !== undefined && { phone }),
      ...(role_id !== undefined && { role_id }),
      updated_at: new Date(),
    },
    select: {
      id: true,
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

  // If permissions are provided, update role permissions
  if (permissions && permissions.length > 0) {
    const finalRoleId = role_id || existingUser.role_id;

    // Get module IDs from module names
    const moduleNames = permissions.map((p) => p.module_name);
    const modules = await prisma.module.findMany({
      where: { name: { in: moduleNames } },
    });

    if (modules.length !== moduleNames.length) {
      throw new Error('One or more modules not found');
    }

    // Create a map of module name to module ID
    const moduleMap = new Map();
    modules.forEach((module) => {
      moduleMap.set(module.name.toLowerCase(), module.id);
    });

    // Delete existing role permissions for these modules
    const moduleIds = modules.map((m) => m.id);
    await prisma.rolePermission.deleteMany({
      where: {
        role_id: finalRoleId,
        module_id: { in: moduleIds },
      },
    });

    // Create new role permissions
    const rolePermissions = permissions.map((perm) => {
      const moduleId = moduleMap.get(perm.module_name.toLowerCase());
      // Map can_update to can_edit
      const canEdit = perm.can_update !== undefined ? perm.can_update : perm.can_edit;

      return {
        role_id: finalRoleId,
        module_id: moduleId,
        can_view: perm.can_view || false,
        can_create: perm.can_create || false,
        can_edit: canEdit || false,
        can_delete: perm.can_delete || false,
      };
    });

    await prisma.rolePermission.createMany({
      data: rolePermissions,
    });

    // Return updated user with new permissions
    return await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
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
  }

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

