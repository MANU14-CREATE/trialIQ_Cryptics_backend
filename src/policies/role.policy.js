import { SYSTEM_ROLES } from '../constants/roles.js';
import { getCurrentUserRole } from '../services/user.service.js';

class RolePolicy {
  /**
   * Check if a user can perform a given action on a role.
   * @param {object} user - The user object from the request.
   * @param {'index' | 'create' | 'show' | 'update' | 'updatePermissions' | 'delete'} action - The action to perform.
   * @param {object} role - The role object (for show, update, delete).
   * @returns {Promise<boolean>}
   */
  async can(user, action, role = null) {
    const userRole = await getCurrentUserRole(user.userId);
    
    // System admins can do anything.
    if (SYSTEM_ROLES.includes(userRole.name)) {
      return true;
    }

    // For non-system admins, permissions are more granular.
    switch (action) {
      case 'create':
        // Any authenticated user can attempt to list or create roles.
        // The service layer will scope the results and validate creation data.
        return true;
      case 'show':
      case 'update':
      case 'updatePermissions':
      case 'delete': return this.isOwner(user, role);
      default: return false;
    }
  }

  /**
   * Determines if a user is the owner (creator) of a role.
   * @param {object} user - The user object.
   * @param {object} role - The role to check against.
   * @returns {boolean}
   */
  isOwner(user, role) {
    if (!user || !role) {
      return false;
    }
    // Non-system-admins can only manage roles they have created.
    return role.entity_id === user.userId;
  }
}

export default new RolePolicy();