import { AppEntityType, PrismaClient } from '@prisma/client';
import { ROLE_ORGANIZATION_ADMIN, SYSTEM_ROLES } from '../constants/roles.js';
import { getCurrentUserRole } from '../services/user.service.js';

const prisma = new PrismaClient();

class SitePolicy {
  /**
   * Check if a user can perform a given action on a site.
   * @param {object} user - The user object from the request.
   * @param {'index' | 'create' | 'show' | 'update' | 'delete'} action - The action to perform.
   * @param {object} site - The site object (for show, update, delete).
   * @returns {Promise<boolean>}
   */
  async can(user, action, site = null) {
    const userRole = await getCurrentUserRole(user.userId);
    
    // System admins can do anything.
    if (SYSTEM_ROLES.includes(userRole.name)) {
      return true;
    }

    switch (action) {
      case 'create': return true;
      case 'show':
      case 'update':
      case 'delete': return this.isAllowed(user, site);
      default: return false;
    }
  }

  /**
   * Determines if a user is allowed to access a specific site.
   * @param {object} user - The user object.
   * @param {object} site - The site to check against.
   * @returns {Promise<boolean>}
   */
  async isAllowed(user, site) {
    if (!site) {
      return false; // Should not happen if called correctly
    }

    // Organization admins can manage sites in their organization.
    if (user.role.name === ROLE_ORGANIZATION_ADMIN) {
      const userOrg = await prisma.organization.findUnique({
        where: { user_id: user.id },
      });
      return userOrg?.id === site.organization_id;
    }

    // Handle custom roles scoped to an organization.
    if (user.role.entity_type === AppEntityType.organization && user.role.entity_id) {
      return user.role.entity_id === site.organization_id;
    }

    // Site managers can only see their own site record, but this is not a standard use case.
    // The primary logic for site managers is creating other entities within their site, not managing the site entity itself.
    // A site manager cannot view/update/delete their own site record through the API.

    return false;
  }

  /**
   * Filters a list of sites based on user permissions.
   * @param {object} user - The user object.
   * @param {Array<object>} sites - The list of sites to filter.
   * @returns {Promise<Array<object>>}
   */
  async scope(user, sites) {
    if (SYSTEM_ROLES.includes(user.role.name)) {
      return sites;
    }
    return sites.filter(site => this.isAllowed(user, site));
  }
}

export default new SitePolicy();