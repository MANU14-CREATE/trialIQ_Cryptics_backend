import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Get user's role
 */
async function getUserRole(userId) {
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
 * Check if user has a specific role by name
 * This checks if the user's role name matches the provided role name
 */
async function hasRole(userId, roleName) {
  const role = await getUserRole(userId);
  if (!role) return false;

  // Check if role name matches (case-insensitive)
  return role.name.toLowerCase() === roleName.toLowerCase();
}

/**
 * Check if user has permission for a module with specific action
 * Permission format: "module_name:action" or just "module_name" (defaults to view)
 * Actions: view, create, edit, delete
 */
async function hasModulePermission(userId, requiredPermission) {
  const role = await getUserRole(userId);
  if (!role) return false;

  // super_admin has all permissions
  if (role.name.toLowerCase() === 'super_admin') {
    return true;
  }

  // Parse permission string
  const [moduleName, action = 'view'] = requiredPermission.split(':').map((s) => s.trim());

  // Find permission for the module
  const permission = role.permissions.find((p) => p.module.name.toLowerCase() === moduleName.toLowerCase());

  if (!permission) return false;

  // Check the specific action
  switch (action.toLowerCase()) {
    case 'view':
      return permission.can_view;
    case 'create':
      return permission.can_create;
    case 'edit':
      return permission.can_edit;
    case 'delete':
      return permission.can_delete;
    default:
      return false;
  }
}

/**
 * Check if user has required permission
 * Can be:
 * - Role name string (e.g., 'super_admin', 'app_manager') - checks if user has that role
 * - Module permission string (e.g., 'users:create', 'modules:view') - checks module permissions
 * - Simple module name (e.g., 'users') - defaults to 'view' permission
 */
async function hasPermission(userId, required) {
  if (typeof required !== 'string') {
    return false;
  }

  // If it contains a colon, it's definitely a module permission (e.g., 'users:create')
  if (required.includes(':')) {
    return await hasModulePermission(userId, required);
  }

  // First, try to check if it's a role name
  // We check role first because role names are more specific
  const hasRoleMatch = await hasRole(userId, required);
  if (hasRoleMatch) {
    return true;
  }

  // If not a role match, treat it as a module name (defaults to view permission)
  return await hasModulePermission(userId, required);
}

/**
 * Authorization middleware factory.
 * Usage:
 *   - authorize('super_admin') - checks for role name
 *   - authorize('users:create') - checks for module permission
 *   - authorize(['users:create', 'users:edit']) - checks for any of the permissions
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
        if (await hasPermission(userId, item)) {
          return next();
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
 * Authorization middleware that requires ALL of the given permissions/roles.
 */
export function authorizeAll(required) {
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

      // Check if all required items are satisfied
      for (const item of requiredItems) {
        if (!(await hasPermission(userId, item))) {
          return res.status(403).json({
            success: false,
            error: { message: 'Forbidden: insufficient permissions' },
          });
        }
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
}
