import { PrismaClient, AppRole } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Check if user has a specific app role
 */
async function hasAppRole(userId, role) {
  const userAppRole = await prisma.userAppRole.findUnique({
    where: {
      userId_role: {
        userId,
        role,
      },
    },
  });
  return !!userAppRole;
}

/**
 * Get user's app roles
 */
async function getUserAppRoles(userId) {
  const userAppRoles = await prisma.userAppRole.findMany({
    where: { userId },
  });
  return userAppRoles.map((uar) => uar.role);
}

/**
 * Check if user has permission via app role module permissions
 * For now, we'll use a simple check - if SUPER_ADMIN, allow all
 * For other roles, we can check module permissions later
 */
async function hasPermissionViaAppRole(userId, requiredPermission) {
  // SUPER_ADMIN has all permissions
  if (await hasAppRole(userId, AppRole.SUPER_ADMIN)) {
    return true;
  }

  // For APP_MANAGER and future roles, check module permissions
  // This can be extended based on module-based permission checks
  // For now, only SUPER_ADMIN has full access
  return false;
}

/**
 * Get user's custom roles with their permissions
 */
async function getUserCustomRolePermissions(userId) {
  const userCustomRoles = await prisma.userCustomRole.findMany({
    where: { userId },
    include: {
      customRole: true,
    },
  });

  const permissions = new Set();
  for (const ucr of userCustomRoles) {
    const permArray = Array.isArray(ucr.customRole.permissions)
      ? ucr.customRole.permissions
      : [];
    permArray.forEach((perm) => permissions.add(perm));
  }

  return permissions;
}

/**
 * Check if user has required permission
 */
async function hasPermission(userId, requiredPermission) {
  // Check via app role first (SUPER_ADMIN has all)
  if (await hasPermissionViaAppRole(userId, requiredPermission)) {
    return true;
  }

  // Check via custom roles
  const customPermissions = await getUserCustomRolePermissions(userId);
  return customPermissions.has(requiredPermission);
}

/**
 * Authorization middleware factory.
 * Can check for app role (SUPER_ADMIN, APP_MANAGER) or permission string
 * Usage: 
 *   - authorize('SUPER_ADMIN') - checks for app role
 *   - authorize('manage_users') - checks for permission in custom roles
 */
export function authorize(required) {
  const requiredItems = Array.isArray(required) ? required : [required];

  return async (req, res, next) => {
    try {
      if (!req.user || !req.user.userId) {
        return res.status(401).json({
          success: false,
          error: { message: 'Unauthorized' },
        });
      }

      const userId = req.user.userId;

      // Check if any required item is satisfied
      for (const item of requiredItems) {
        // Check if it's an app role
        if (Object.values(AppRole).includes(item)) {
          if (await hasAppRole(userId, item)) {
            return next();
          }
        } else {
          // Check if it's a permission
          if (await hasPermission(userId, item)) {
            return next();
          }
        }
      }

      // None of the required items were satisfied
      return res.status(403).json({
        success: false,
        error: { message: 'Forbidden: insufficient permissions' },
      });
    } catch (err) {
      return next(err);
    }
  };
}

/**
 * Authorization middleware that requires ANY of the given permissions/roles.
 */
export function authorizeAny(required) {
  const requiredItems = Array.isArray(required) ? required : [required];

  return async (req, res, next) => {
    try {
      if (!req.user || !req.user.userId) {
        return res.status(401).json({
          success: false,
          error: { message: 'Unauthorized' },
        });
      }

      const userId = req.user.userId;

      // Check if any required item is satisfied
      for (const item of requiredItems) {
        // Check if it's an app role
        if (Object.values(AppRole).includes(item)) {
          if (await hasAppRole(userId, item)) {
            return next();
          }
        } else {
          // Check if it's a permission
          if (await hasPermission(userId, item)) {
            return next();
          }
        }
      }

      // None of the required items were satisfied
      return res.status(403).json({
        success: false,
        error: { message: 'Forbidden: insufficient permissions' },
      });
    } catch (err) {
      return next(err);
    }
  };
}
